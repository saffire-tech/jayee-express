CREATE OR REPLACE FUNCTION public.reserve_online_inventory()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE _p public.products%ROWTYPE; _v public.product_variants%ROWTYPE; _o public.orders%ROWTYPE; _untracked boolean;
BEGIN
  SELECT * INTO _o FROM public.orders WHERE id=NEW.order_id;
  IF _o.payment_status IS NULL OR _o.payment_status NOT IN ('paid','awaiting_direct') THEN RETURN NEW; END IF;
  SELECT * INTO _p FROM public.products WHERE id=NEW.product_id FOR UPDATE;
  IF NOT FOUND OR _p.store_id IS DISTINCT FROM _o.store_id OR NEW.quantity < 1 THEN RAISE EXCEPTION 'Invalid order product'; END IF;
  SELECT s.store_type = 'restaurant' INTO _untracked FROM public.stores s WHERE s.id=_p.store_id;
  IF NOT _untracked AND _p.stock IS NOT NULL AND _p.stock < NEW.quantity THEN RAISE EXCEPTION 'Not enough stock for %',_p.name; END IF;
  IF NEW.variant_id IS NOT NULL THEN
    SELECT * INTO _v FROM public.product_variants WHERE id=NEW.variant_id AND product_id=NEW.product_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Selected variant unavailable'; END IF;
    IF NOT _untracked AND _v.stock < NEW.quantity THEN RAISE EXCEPTION 'Selected variant unavailable'; END IF;
    IF NOT _untracked THEN UPDATE public.product_variants SET stock=stock-NEW.quantity WHERE id=_v.id; END IF;
  ELSIF EXISTS(SELECT 1 FROM public.product_variants WHERE product_id=NEW.product_id) THEN
    RAISE EXCEPTION 'A product variant is required';
  END IF;
  IF NOT _untracked AND _p.stock IS NOT NULL THEN UPDATE public.products SET stock=stock-NEW.quantity WHERE id=_p.id; END IF;
  NEW.inventory_deducted := NOT _untracked;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.create_pos_sale(_store_id uuid, _items jsonb, _discount numeric, _payment_method text, _amount_received numeric, _customer_name text, _customer_phone text, _request_id uuid, _discount_mode text DEFAULT 'amount'::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  _item jsonb; _p public.products%ROWTYPE; _v public.product_variants%ROWTYPE;
  _qty int; _price numeric; _subtotal numeric := 0; _total numeric; _disc numeric;
  _change numeric := 0; _sale public.pos_sales%ROWTYPE; _receipt int; _untracked boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.stores WHERE id=_store_id AND user_id=auth.uid()) THEN
    RAISE EXCEPTION 'Only the store owner can use the POS';
  END IF;
  IF _request_id IS NULL THEN RAISE EXCEPTION 'A sale request identifier is required'; END IF;
  SELECT s.store_type = 'restaurant' INTO _untracked FROM public.stores s WHERE s.id=_store_id;
  PERFORM pg_advisory_xact_lock(hashtext('pos:'||_store_id::text));
  SELECT * INTO _sale FROM public.pos_sales WHERE store_id=_store_id AND request_id=_request_id;
  IF FOUND THEN
    RETURN jsonb_build_object('sale',to_jsonb(_sale),'items',(SELECT COALESCE(jsonb_agg(to_jsonb(i)),'[]'::jsonb) FROM public.pos_sale_items i WHERE sale_id=_sale.id),'already',true);
  END IF;
  IF jsonb_typeof(_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid cart'; END IF;
  IF jsonb_array_length(_items) < 1 OR jsonb_array_length(_items) > 200 THEN RAISE EXCEPTION 'Cart must contain between 1 and 200 items'; END IF;
  IF _payment_method IS NULL OR _payment_method NOT IN ('cash','momo','card') THEN RAISE EXCEPTION 'Invalid payment method'; END IF;
  IF _discount_mode IS NULL OR _discount_mode NOT IN ('amount','percent') THEN RAISE EXCEPTION 'Invalid discount mode'; END IF;
  IF _discount IS NULL OR _discount::text IN ('NaN','Infinity','-Infinity') OR _discount < 0 THEN RAISE EXCEPTION 'Invalid discount'; END IF;
  IF _discount_mode='percent' AND _discount > 100 THEN RAISE EXCEPTION 'Discount cannot exceed 100 percent'; END IF;
  IF length(COALESCE(_customer_name,'')) > 100 OR length(COALESCE(_customer_phone,'')) > 30 THEN RAISE EXCEPTION 'Customer details are too long'; END IF;
  IF COALESCE(_customer_phone,'') !~ '^[+0-9 ()-]*$' THEN RAISE EXCEPTION 'Invalid customer phone'; END IF;
  SELECT COALESCE(MAX(receipt_number),0)+1 INTO _receipt FROM public.pos_sales WHERE store_id=_store_id;
  INSERT INTO public.pos_sales(store_id,seller_id,receipt_number,payment_method,customer_name,customer_phone,request_id)
  VALUES(_store_id,auth.uid(),_receipt,_payment_method,NULLIF(btrim(_customer_name),''),NULLIF(btrim(_customer_phone),''),_request_id) RETURNING * INTO _sale;

  FOR _item IN SELECT value FROM jsonb_array_elements(_items) ORDER BY value->>'product_id',value->>'variant_id' LOOP
    IF jsonb_typeof(_item) IS DISTINCT FROM 'object' OR jsonb_typeof(_item->'quantity') IS DISTINCT FROM 'number' OR (_item->>'quantity') !~ '^[0-9]+$' THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
    _qty := (_item->>'quantity')::int;
    IF _qty < 1 OR _qty > 100000 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
    SELECT * INTO _p FROM public.products WHERE id=(_item->>'product_id')::uuid AND store_id=_store_id FOR UPDATE;
    IF NOT FOUND OR _p.is_active IS NOT TRUE THEN RAISE EXCEPTION 'Product unavailable in this store'; END IF;
    IF NOT _untracked AND _p.stock IS NOT NULL AND _p.stock < _qty THEN RAISE EXCEPTION 'Not enough stock for % (only % left)',_p.name,_p.stock; END IF;
    _v := NULL;
    IF NULLIF(_item->>'variant_id','') IS NOT NULL THEN
      SELECT * INTO _v FROM public.product_variants WHERE id=(_item->>'variant_id')::uuid AND product_id=_p.id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Variant not found for %',_p.name; END IF;
      IF NOT _untracked AND _v.stock < _qty THEN RAISE EXCEPTION 'Not enough stock for selected variant of %',_p.name; END IF;
      IF NOT _untracked THEN UPDATE public.product_variants SET stock=stock-_qty WHERE id=_v.id; END IF;
    ELSIF EXISTS(SELECT 1 FROM public.product_variants WHERE product_id=_p.id) THEN
      RAISE EXCEPTION 'Choose a variant for %',_p.name;
    END IF;
    _price := round(COALESCE(_v.price,_p.price),2);
    IF _price IS NULL OR _price < 0 OR _price::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid product price'; END IF;
    IF NOT _untracked AND _p.stock IS NOT NULL THEN UPDATE public.products SET stock=stock-_qty WHERE id=_p.id; END IF;
    INSERT INTO public.pos_sale_items(sale_id,product_id,variant_id,name,color,size,material,unit_price,quantity,line_total)
    VALUES(_sale.id,_p.id,_v.id,_p.name,_v.color,_v.size,_v.material,_price,_qty,round(_price*_qty,2));
    _subtotal := _subtotal + round(_price*_qty,2);
  END LOOP;
  _disc := round(LEAST(CASE WHEN _discount_mode='percent' THEN _subtotal*_discount/100 ELSE _discount END,_subtotal),2);
  _total := _subtotal-_disc;
  IF _payment_method='cash' THEN
    IF _amount_received IS NULL OR _amount_received::text IN ('NaN','Infinity','-Infinity') OR _amount_received < _total THEN RAISE EXCEPTION 'Cash received must cover the total'; END IF;
    _change := round(_amount_received-_total,2);
  END IF;
  UPDATE public.pos_sales SET subtotal=_subtotal,discount=_disc,total=_total,
    amount_received=CASE WHEN _payment_method='cash' THEN round(_amount_received,2) ELSE _total END,change_due=_change
    WHERE id=_sale.id RETURNING * INTO _sale;
  UPDATE public.stores SET total_sales=COALESCE(total_sales,0)+1 WHERE id=_store_id;
  RETURN jsonb_build_object('sale',to_jsonb(_sale),'items',(SELECT COALESCE(jsonb_agg(to_jsonb(i)),'[]'::jsonb) FROM public.pos_sale_items i WHERE sale_id=_sale.id),'already',false);
END $$;

CREATE OR REPLACE FUNCTION public.restore_cancelled_inventory()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE _i record; _untracked boolean;
BEGIN
  IF OLD.status IS DISTINCT FROM 'cancelled' AND NEW.status='cancelled' THEN
    FOR _i IN SELECT * FROM public.order_items WHERE order_id=NEW.id AND inventory_deducted ORDER BY product_id,variant_id FOR UPDATE LOOP
      SELECT s.store_type = 'restaurant' INTO _untracked
        FROM public.products p JOIN public.stores s ON s.id=p.store_id
        WHERE p.id=_i.product_id;
      IF NOT _untracked THEN
        UPDATE public.products SET stock=stock+_i.quantity WHERE id=_i.product_id AND stock IS NOT NULL;
        IF _i.variant_id IS NOT NULL THEN UPDATE public.product_variants SET stock=stock+_i.quantity WHERE id=_i.variant_id; END IF;
      END IF;
      UPDATE public.order_items SET inventory_deducted=false WHERE id=_i.id;
    END LOOP;
  END IF;
  RETURN NEW;
END $$;