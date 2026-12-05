DO $g$ BEGIN IF NOT has_function_privilege('authenticated','public.store_visible_to_caller(uuid)','EXECUTE') OR NOT has_function_privilege('anon','public.store_visible_to_caller(uuid)','EXECUTE') THEN RAISE EXCEPTION 'store_visible_to_caller must be executable by anon and authenticated (used by RLS on services/service_settings)'; END IF; END $g$;
-- Run through the Supabase migration tool. All fixture writes are rolled back.
DO $tests$
DECLARE _store uuid; _owner uuid; _cust uuid; _p uuid; _svc uuid; _res jsonb; _b uuid; _rejected bool; _w0 numeric; _w1 numeric; _today int := extract(isodow from current_date)::int;
BEGIN
  BEGIN
    SELECT s.id, s.user_id INTO _store, _owner FROM public.stores s
     WHERE s.is_verified AND NOT COALESCE(s.is_suspended,false) AND s.subscription_expires_at > now() ORDER BY s.id LIMIT 1;
    SELECT p.user_id INTO _cust FROM public.profiles p, public.stores s
     WHERE s.id = _store AND p.city = s.city AND p.user_id <> _owner AND NOT public.has_role(p.user_id,'admin') LIMIT 1;
    IF _store IS NULL OR _cust IS NULL THEN RAISE EXCEPTION 'Tests need a visible store and a customer in its city'; END IF;

    -- Daily menu: a dish only on today's weekday
    INSERT INTO public.products(store_id,name,price,stock,category,is_active,menu_days)
      VALUES(_store,'Menu test (rolled back)',30,10,'Food',true,ARRAY[_today]::smallint[]) RETURNING id INTO _p;
    DELETE FROM public.cart_items WHERE user_id = _cust AND product_id = _p;
    INSERT INTO public.cart_items(user_id,product_id,quantity,menu_date) VALUES(_cust,_p,1,current_date);
    _rejected := false;
    BEGIN UPDATE public.cart_items SET menu_date = current_date + 1 WHERE user_id=_cust AND product_id=_p;
    EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE '%not on the menu that day%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'Wrong-day menu order was accepted'; END IF;
    _rejected := false;
    BEGIN UPDATE public.cart_items SET menu_date = current_date + 7 WHERE user_id=_cust AND product_id=_p;
    EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE '%next 6 days%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'Order more than a week ahead was accepted'; END IF;
    _rejected := false;
    BEGIN UPDATE public.cart_items SET menu_date = NULL WHERE user_id=_cust AND product_id=_p;
    EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE 'Choose which day%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'Menu dish without a day was accepted'; END IF;

    -- Bookings
    UPDATE public.stores SET store_type = 'service' WHERE id = _store;
    INSERT INTO public.services(store_id,name,price,duration_min,deposit) VALUES(_store,'Cut test',50,30,10) RETURNING id INTO _svc;
    INSERT INTO public.service_settings(store_id,queue_enabled,slots_enabled,open_time,close_time,open_days,slot_capacity)
      VALUES(_store,true,true,'00:00','23:59','{1,2,3,4,5,6,7}',1)
      ON CONFLICT (store_id) DO UPDATE SET slots_enabled=true, slot_capacity=1, open_time='00:00', close_time='23:59', open_days='{1,2,3,4,5,6,7}';
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',_cust,'role','authenticated')::text,true);
    _res := public.create_booking(_svc,'slot',current_date+1,'10:00');
    _b := (_res->>'booking_id')::uuid;
    IF (_res->>'deposit')::numeric <> 10 THEN RAISE EXCEPTION 'Deposit amount wrong'; END IF;
    _rejected := false;
    BEGIN PERFORM public.create_booking(_svc,'slot',current_date+1,'10:00');
    EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE 'That time was just taken%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'Same slot was booked twice'; END IF;
    _rejected := false;
    BEGIN PERFORM public.create_booking(_svc,'queue',current_date+1,NULL);
    EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE '%only join today%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'Joined a queue for another day'; END IF;

    SELECT COALESCE((SELECT balance FROM public.wallets WHERE user_id=_owner),0) INTO _w0;
    _rejected := false;
    BEGIN PERFORM public.confirm_booking(_b,'test-ref-short',5);
    EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE 'Deposit amount mismatch%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'Underpaid deposit confirmed the booking'; END IF;
    PERFORM public.confirm_booking(_b,'test-ref-'||_b,10);
    IF (SELECT status FROM public.bookings WHERE id=_b) <> 'waiting' OR (SELECT queue_number FROM public.bookings WHERE id=_b) IS NULL THEN
      RAISE EXCEPTION 'Paid booking not confirmed'; END IF;
    SELECT balance INTO _w1 FROM public.wallets WHERE user_id=_owner;
    IF _w1 <> _w0 + 10 THEN RAISE EXCEPTION 'Deposit did not go to the shop'; END IF;

    PERFORM public.cancel_my_booking(_b);
    IF (SELECT status FROM public.bookings WHERE id=_b) <> 'cancelled' THEN RAISE EXCEPTION 'Cancel failed'; END IF;
    IF (SELECT balance FROM public.wallets WHERE user_id=_owner) <> _w1 THEN RAISE EXCEPTION 'Deposit was refunded on cancel'; END IF;

    _rejected := false;
    BEGIN PERFORM public.call_next_booking(_store);
    EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE 'Not your shop%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'A customer could run the shop queue'; END IF;

    RAISE SQLSTATE 'ZX001' USING MESSAGE='Booking/menu tests passed; discard all fixture changes';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'Booking and menu tests passed; fixture changes rolled back';
  END;
END $tests$;
