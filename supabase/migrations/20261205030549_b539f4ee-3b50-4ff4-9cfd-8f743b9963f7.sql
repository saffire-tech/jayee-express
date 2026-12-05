ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS online_payment_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'online';
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_method_check CHECK (payment_method IN ('online','direct_momo'));

UPDATE public.category_commissions SET commission_pct = 0, updated_at = now();

CREATE OR REPLACE FUNCTION public.reserve_online_inventory()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _p public.products%ROWTYPE; _v public.product_variants%ROWTYPE; _o public.orders%ROWTYPE;
BEGIN
  SELECT * INTO _o FROM public.orders WHERE id=NEW.order_id;
  IF _o.payment_status IS NULL OR _o.payment_status NOT IN ('paid','awaiting_direct') THEN RETURN NEW; END IF;
  SELECT * INTO _p FROM public.products WHERE id=NEW.product_id FOR UPDATE;
  IF NOT FOUND OR _p.store_id IS DISTINCT FROM _o.store_id OR NEW.quantity < 1 THEN RAISE EXCEPTION 'Invalid order product'; END IF;
  IF _p.stock IS NOT NULL AND _p.stock < NEW.quantity THEN RAISE EXCEPTION 'Not enough stock for %',_p.name; END IF;
  IF NEW.variant_id IS NOT NULL THEN
    SELECT * INTO _v FROM public.product_variants WHERE id=NEW.variant_id AND product_id=NEW.product_id FOR UPDATE;
    IF NOT FOUND OR _v.stock < NEW.quantity THEN RAISE EXCEPTION 'Selected variant unavailable'; END IF;
    UPDATE public.product_variants SET stock=stock-NEW.quantity WHERE id=_v.id;
  ELSIF EXISTS(SELECT 1 FROM public.product_variants WHERE product_id=NEW.product_id) THEN
    RAISE EXCEPTION 'A product variant is required';
  END IF;
  IF _p.stock IS NOT NULL THEN UPDATE public.products SET stock=stock-NEW.quantity WHERE id=_p.id; END IF;
  NEW.inventory_deducted := true;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.enforce_order_money_immutable()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF COALESCE(auth.role(), '') = 'service_role' OR current_setting('app.order_money_rpc', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF NEW.total_amount IS DISTINCT FROM OLD.total_amount
     OR NEW.delivery_fee IS DISTINCT FROM OLD.delivery_fee
     OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
     OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
     OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference
     OR NEW.delivery_payout_status IS DISTINCT FROM OLD.delivery_payout_status
     OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id
     OR NEW.store_id IS DISTINCT FROM OLD.store_id
  THEN
    RAISE EXCEPTION 'Money/identity columns on orders are read-only from the client';
  END IF;
  RETURN NEW;
END $function$;

-- Create unpaid direct-MoMo orders. _items: [{product_id, variant_id, quantity}]
CREATE OR REPLACE FUNCTION public.create_direct_orders(_items jsonb, _delivery jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _store record; _item jsonb; _p record; _v record;
  _qty int; _total numeric; _order_id uuid; _ids uuid[] := ARRAY[]::uuid[];
  _dtype text := CASE WHEN _delivery->>'deliveryType' = 'delivery' THEN 'delivery' ELSE 'pickup' END;
  _lat double precision := NULLIF(_delivery->>'deliveryLatitude','')::double precision;
  _lng double precision := NULLIF(_delivery->>'deliveryLongitude','')::double precision;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Please sign in'; END IF;
  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 OR jsonb_array_length(_items) > 200 THEN
    RAISE EXCEPTION 'No items provided';
  END IF;
  IF _dtype = 'delivery' AND (_lat IS NULL OR _lng IS NULL) THEN RAISE EXCEPTION 'Please set your delivery location on the map.'; END IF;

  FOR _store IN
    SELECT DISTINCT s.id, s.user_id, s.name, s.online_payment_enabled, s.delivery_enabled, s.latitude, s.longitude, s.is_suspended
      FROM jsonb_array_elements(_items) i JOIN public.products pr ON pr.id = (i->>'product_id')::uuid
      JOIN public.stores s ON s.id = pr.store_id
  LOOP
    IF _store.online_payment_enabled THEN RAISE EXCEPTION '% takes payment in the app', _store.name; END IF;
    IF _store.is_suspended THEN RAISE EXCEPTION '% is not available right now', _store.name; END IF;
    IF _dtype = 'delivery' AND (_store.delivery_enabled IS NOT TRUE OR _store.latitude IS NULL) THEN
      RAISE EXCEPTION '% does not offer delivery', _store.name;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.store_payout_details d WHERE d.store_id = _store.id AND COALESCE(d.momo_number,'') <> '') THEN
      RAISE EXCEPTION '% has not set up its MoMo number yet', _store.name;
    END IF;

    _total := 0;
    FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
      SELECT * INTO _p FROM public.products WHERE id = (_item->>'product_id')::uuid;
      IF _p.store_id <> _store.id THEN CONTINUE; END IF;
      IF _p.is_active IS NOT TRUE THEN RAISE EXCEPTION '"%" is unavailable', _p.name; END IF;
      _qty := (_item->>'quantity')::int;
      IF _qty IS NULL OR _qty < 1 OR _qty > 100000 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
      _total := _total + _p.price * _qty;
    END LOOP;

    INSERT INTO public.orders (buyer_id, store_id, total_amount, status, payment_status, payment_method,
      delivery_type, delivery_fee, delivery_latitude, delivery_longitude, delivery_address, delivery_landmark,
      delivery_payout_status)
    VALUES (_uid, _store.id, _total, 'pending', 'awaiting_direct', 'direct_momo',
      _dtype, 0, CASE WHEN _dtype='delivery' THEN _lat END, CASE WHEN _dtype='delivery' THEN _lng END,
      _delivery->>'deliveryAddress', _delivery->>'deliveryLandmark',
      CASE WHEN _dtype = 'delivery' THEN 'pending' END)
    RETURNING id INTO _order_id;
    _ids := _ids || _order_id;

    FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
      SELECT * INTO _p FROM public.products WHERE id = (_item->>'product_id')::uuid;
      IF _p.store_id <> _store.id THEN CONTINUE; END IF;
      _v := NULL;
      IF NULLIF(_item->>'variant_id','') IS NOT NULL THEN
        SELECT id, color, size, material INTO _v FROM public.product_variants
         WHERE id = (_item->>'variant_id')::uuid AND product_id = _p.id;
        IF NOT FOUND THEN RAISE EXCEPTION 'The selected variant for "%" is no longer available', _p.name; END IF;
      END IF;
      INSERT INTO public.order_items (order_id, product_id, quantity, price, variant_id, color, size, material)
      VALUES (_order_id, _p.id, (_item->>'quantity')::int, _p.price, _v.id, _v.color, _v.size, _v.material);
    END LOOP;

    INSERT INTO public.notifications (user_id, type, channel, title, body, data)
    VALUES (_store.user_id, 'order', 'in_app', 'New order — direct MoMo',
      'Confirm order #' || substr(_order_id::text,1,8) || ' so the customer can pay you by MoMo.',
      jsonb_build_object('order_id', _order_id));
  END LOOP;

  IF array_length(_ids,1) IS NULL THEN RAISE EXCEPTION 'No valid items'; END IF;

  DELETE FROM public.cart_items c USING public.products pr, public.stores s
   WHERE c.user_id = _uid AND pr.id = c.product_id AND s.id = pr.store_id AND s.online_payment_enabled = false;

  RETURN jsonb_build_object('order_ids', to_jsonb(_ids));
END $function$;

CREATE OR REPLACE FUNCTION public.get_direct_payment_details(_order_id uuid)
 RETURNS TABLE(momo_number text, momo_provider text, account_name text, store_name text, amount numeric)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT d.momo_number, d.momo_provider, COALESCE(d.bank_account_name, s.name), s.name, o.total_amount
    FROM public.orders o
    JOIN public.stores s ON s.id = o.store_id
    JOIN public.store_payout_details d ON d.store_id = o.store_id
   WHERE o.id = _order_id AND o.buyer_id = auth.uid()
     AND o.payment_method = 'direct_momo' AND o.status IN ('confirmed','completed')
$function$;

CREATE OR REPLACE FUNCTION public.mark_direct_payment_received(_order_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _o record;
BEGIN
  SELECT o.*, s.user_id AS owner_id INTO _o FROM public.orders o JOIN public.stores s ON s.id = o.store_id
   WHERE o.id = _order_id FOR UPDATE OF o;
  IF NOT FOUND OR _o.owner_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Only the shop owner can do this'; END IF;
  IF _o.payment_method <> 'direct_momo' THEN RAISE EXCEPTION 'This order was paid in the app'; END IF;
  IF _o.status = 'cancelled' THEN RAISE EXCEPTION 'This order was cancelled'; END IF;
  PERFORM set_config('app.order_money_rpc', 'on', true);
  UPDATE public.orders SET payment_status = 'paid_direct' WHERE id = _order_id;
  PERFORM set_config('app.order_money_rpc', 'off', true);
  INSERT INTO public.notifications (user_id, type, channel, title, body, data)
  VALUES (_o.buyer_id, 'order', 'in_app', 'Payment received',
    'The shop confirmed your MoMo payment for order #' || substr(_order_id::text,1,8) || '.',
    jsonb_build_object('order_id', _order_id));
END $function$;

REVOKE EXECUTE ON FUNCTION public.create_direct_orders(jsonb, jsonb) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.get_direct_payment_details(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.mark_direct_payment_received(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_direct_orders(jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_direct_payment_details(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_direct_payment_received(uuid) TO authenticated;