-- Run through the Supabase migration tool. All fixture writes are rolled back.
DO $tests$
DECLARE _store uuid; _owner uuid; _cust uuid; _p uuid; _svc uuid; _rejected bool; _c text; _dep numeric; _s record;
BEGIN
  BEGIN
    SELECT s.id, s.user_id INTO _store, _owner FROM public.stores s
     WHERE s.country = 'GH' AND s.is_verified AND NOT COALESCE(s.is_suspended,false) AND s.subscription_expires_at > now()
       AND NOT s.is_scs_corner ORDER BY s.id LIMIT 1;
    SELECT p.user_id INTO _cust FROM public.profiles p, public.stores s
     WHERE s.id = _store AND p.city = s.city AND p.country = 'GH' AND p.user_id <> _owner AND NOT public.has_role(p.user_id,'admin') LIMIT 1;
    IF _store IS NULL OR _cust IS NULL THEN RAISE EXCEPTION 'Tests need a visible Ghanaian store and a Ghanaian customer in its city'; END IF;
    INSERT INTO public.products(store_id,name,price,stock,category,is_active) VALUES(_store,'Country test (rolled back)',30,10,'Other',true) RETURNING id INTO _p;
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',_cust,'role','authenticated')::text,true);

    -- 1. A person cannot change their country once it is set
    SET LOCAL ROLE authenticated;
    UPDATE public.profiles SET country = 'KE' WHERE user_id = _cust;
    RESET ROLE;
    IF (SELECT country FROM public.profiles WHERE user_id = _cust) <> 'GH' THEN RAISE EXCEPTION 'A locked country was changed by its owner'; END IF;

    -- 2. A person without a country can choose it once, and only once
    UPDATE public.profiles SET country = NULL WHERE user_id = _cust;
    SET LOCAL ROLE authenticated;
    UPDATE public.profiles SET country = 'KE' WHERE user_id = _cust;
    UPDATE public.profiles SET country = 'GH' WHERE user_id = _cust;
    RESET ROLE;
    SELECT country INTO _c FROM public.profiles WHERE user_id = _cust;
    IF _c IS DISTINCT FROM 'KE' THEN RAISE EXCEPTION 'First country choice was not kept (got %)', _c; END IF;
    IF (SELECT city FROM public.profiles WHERE user_id = _cust) IS NOT NULL THEN RAISE EXCEPTION 'A Kenyan account kept a Ghanaian city'; END IF;

    -- 3. A Kenyan account cannot see, cart or order from a Ghanaian shop
    IF public.store_visible_to_caller(_store) THEN RAISE EXCEPTION 'A Kenyan account can see a Ghanaian shop'; END IF;
    _rejected := false;
    BEGIN INSERT INTO public.cart_items(user_id,product_id,quantity) VALUES(_cust,_p,1);
    EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE '%not available in your country%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'A Kenyan account added a Ghanaian product to the cart'; END IF;
    _rejected := false;
    BEGIN INSERT INTO public.orders(buyer_id,store_id,total_amount,status,payment_status,payment_method,delivery_type)
      VALUES(_cust,_store,30,'pending','awaiting_direct','direct_momo','pickup');
    EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE '%not available in your country%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'A Kenyan account ordered from a Ghanaian shop'; END IF;

    -- 4. A shop owner cannot move their shop to another country
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',_owner,'role','authenticated')::text,true);
    SET LOCAL ROLE authenticated;
    UPDATE public.stores SET country = 'KE' WHERE id = _store;
    RESET ROLE;
    IF (SELECT country FROM public.stores WHERE id = _store) <> 'GH' THEN RAISE EXCEPTION 'An owner changed their shop''s country'; END IF;

    -- 5. Kenyan shops: always direct payment, any town, no SCS, no deposits, visible to Kenyans only
    UPDATE public.stores SET country = 'KE', online_payment_enabled = true, campus = 'Nairobi CBD' WHERE id = _store;
    SELECT country, online_payment_enabled, city, is_scs_corner INTO _s FROM public.stores WHERE id = _store;
    IF _s.online_payment_enabled OR _s.is_scs_corner THEN RAISE EXCEPTION 'A Kenyan shop kept in-app payment or SCS'; END IF;
    IF _s.city <> 'Nairobi CBD' THEN RAISE EXCEPTION 'A Kenyan shop kept a Ghanaian city (%)', _s.city; END IF;
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',_cust,'role','authenticated')::text,true);
    IF NOT public.store_visible_to_caller(_store) THEN RAISE EXCEPTION 'A Kenyan account cannot see a Kenyan shop'; END IF;
    INSERT INTO public.services(store_id,name,price,duration_min,deposit) VALUES(_store,'Deposit test',50,30,10) RETURNING id, deposit INTO _svc, _dep;
    IF _dep <> 0 THEN RAISE EXCEPTION 'A Kenyan service kept a deposit'; END IF;
    INSERT INTO public.orders(buyer_id,store_id,total_amount,status,payment_status,payment_method,delivery_type)
      VALUES(_cust,_store,30,'pending','awaiting_direct','direct_momo','pickup') RETURNING country INTO _c;
    IF _c <> 'KE' THEN RAISE EXCEPTION 'An order did not take its shop''s country'; END IF;

    -- 6. Rider fees follow the country
    IF public.delivery_fee_for(3.2,'GH') <> 18 OR public.delivery_adjust_limit('GH') <> 3 THEN RAISE EXCEPTION 'Ghana delivery fee changed'; END IF;
    UPDATE public.platform_settings SET value = '100' WHERE key = 'delivery_base_fee_ke';
    UPDATE public.platform_settings SET value = '20' WHERE key = 'delivery_per_km_ke';
    UPDATE public.platform_settings SET value = '30' WHERE key = 'delivery_adjust_ke';
    IF public.delivery_fee_for(3.2,'KE') <> 160 OR public.delivery_adjust_limit('KE') <> 30 THEN RAISE EXCEPTION 'Kenya delivery fee wrong'; END IF;

    -- 7. The helpers are not callable directly
    IF has_function_privilege('anon','public.current_user_country()','EXECUTE') OR has_function_privilege('authenticated','public.country_setting(text,numeric)','EXECUTE') THEN
      RAISE EXCEPTION 'Country helpers are callable by end users'; END IF;

    RAISE SQLSTATE 'ZX001' USING MESSAGE='Country tests passed; discard all fixture changes';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'Country split tests passed; fixture changes rolled back';
  END;
END $tests$;
