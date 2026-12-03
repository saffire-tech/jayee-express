CREATE TABLE public.pos_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL,
  receipt_number integer NOT NULL,
  subtotal numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT 'cash',
  amount_received numeric,
  change_due numeric NOT NULL DEFAULT 0,
  customer_name text,
  customer_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, receipt_number)
);
GRANT SELECT ON public.pos_sales TO authenticated;
GRANT ALL ON public.pos_sales TO service_role;
ALTER TABLE public.pos_sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins view POS sales" ON public.pos_sales FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE TABLE public.pos_sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL REFERENCES public.pos_sales(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  name text NOT NULL,
  color text, size text, material text,
  unit_price numeric NOT NULL,
  quantity integer NOT NULL,
  line_total numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.pos_sale_items(sale_id);
CREATE INDEX ON public.pos_sales(store_id, created_at DESC);
GRANT SELECT ON public.pos_sale_items TO authenticated;
GRANT ALL ON public.pos_sale_items TO service_role;
ALTER TABLE public.pos_sale_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and admins view POS items" ON public.pos_sale_items FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.pos_sales ps JOIN public.stores s ON s.id = ps.store_id WHERE ps.id = sale_id AND (s.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))));

CREATE OR REPLACE FUNCTION public.create_pos_sale(
  _store_id uuid, _items jsonb, _discount numeric, _payment_method text,
  _amount_received numeric, _customer_name text, _customer_phone text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _item jsonb; _p RECORD; _v RECORD; _qty int; _price numeric; _subtotal numeric := 0;
  _total numeric; _disc numeric; _change numeric := 0; _sale_id uuid; _receipt int;
  _units int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM stores WHERE id = _store_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Only the store owner can use the POS';
  END IF;
  IF _items IS NULL OR jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'Cart is empty'; END IF;
  IF _payment_method NOT IN ('cash','momo','card') THEN RAISE EXCEPTION 'Invalid payment method'; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('pos:' || _store_id::text));
  SELECT COALESCE(MAX(receipt_number),0)+1 INTO _receipt FROM pos_sales WHERE store_id = _store_id;

  INSERT INTO pos_sales (store_id, seller_id, receipt_number, payment_method, customer_name, customer_phone)
  VALUES (_store_id, auth.uid(), _receipt, _payment_method, NULLIF(trim(_customer_name),''), NULLIF(trim(_customer_phone),''))
  RETURNING id INTO _sale_id;

  FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _qty := (_item->>'quantity')::int;
    IF _qty IS NULL OR _qty < 1 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
    SELECT id, name, price, stock, is_active INTO _p FROM products
      WHERE id = (_item->>'product_id')::uuid AND store_id = _store_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Product not in this store'; END IF;
    _price := _p.price;
    IF NULLIF(_item->>'variant_id','') IS NOT NULL THEN
      SELECT id, color, size, material, stock, price INTO _v FROM product_variants
        WHERE id = (_item->>'variant_id')::uuid AND product_id = _p.id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Variant not found for %', _p.name; END IF;
      IF COALESCE(_v.stock,0) < _qty THEN RAISE EXCEPTION 'Not enough stock for % (only % left)', _p.name, COALESCE(_v.stock,0); END IF;
      UPDATE product_variants SET stock = stock - _qty WHERE id = _v.id;
      IF _p.stock IS NOT NULL THEN UPDATE products SET stock = GREATEST(stock - _qty, 0) WHERE id = _p.id; END IF;
      _price := COALESCE(_v.price, _p.price);
      INSERT INTO pos_sale_items (sale_id, product_id, variant_id, name, color, size, material, unit_price, quantity, line_total)
      VALUES (_sale_id, _p.id, _v.id, _p.name, _v.color, _v.size, _v.material, _price, _qty, _price*_qty);
    ELSE
      IF _p.stock IS NOT NULL AND _p.stock < _qty THEN RAISE EXCEPTION 'Not enough stock for % (only % left)', _p.name, _p.stock; END IF;
      IF _p.stock IS NOT NULL THEN UPDATE products SET stock = stock - _qty WHERE id = _p.id; END IF;
      INSERT INTO pos_sale_items (sale_id, product_id, name, unit_price, quantity, line_total)
      VALUES (_sale_id, _p.id, _p.name, _price, _qty, _price*_qty);
    END IF;
    _subtotal := _subtotal + _price*_qty;
    _units := _units + _qty;
  END LOOP;

  _disc := LEAST(GREATEST(COALESCE(_discount,0),0), _subtotal);
  _total := _subtotal - _disc;
  IF _payment_method = 'cash' THEN
    IF COALESCE(_amount_received,0) < _total THEN RAISE EXCEPTION 'Amount received is less than the total'; END IF;
    _change := _amount_received - _total;
  END IF;

  UPDATE pos_sales SET subtotal=_subtotal, discount=_disc, total=_total,
    amount_received = CASE WHEN _payment_method='cash' THEN _amount_received ELSE _total END,
    change_due=_change WHERE id=_sale_id;
  UPDATE stores SET total_sales = COALESCE(total_sales,0) + 1 WHERE id = _store_id;

  RETURN jsonb_build_object('sale_id', _sale_id, 'receipt_number', _receipt, 'total', _total);
END $$;
REVOKE EXECUTE ON FUNCTION public.create_pos_sale(uuid, jsonb, numeric, text, numeric, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_pos_sale(uuid, jsonb, numeric, text, numeric, text, text) TO authenticated;