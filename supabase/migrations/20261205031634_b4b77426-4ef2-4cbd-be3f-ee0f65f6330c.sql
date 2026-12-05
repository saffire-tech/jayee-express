CREATE OR REPLACE FUNCTION public.create_direct_orders(_items jsonb, _delivery jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _store record; _item jsonb; _p record; _v public.product_variants%ROWTYPE;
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
        SELECT * INTO _v FROM public.product_variants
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