-- Run through the Supabase migration tool. All fixture writes are rolled back.
DO $tests$
DECLARE _store uuid; _owner uuid; _other uuid; _row record; _bal numeric; _rejected bool; _loc uuid; _cnt int;
BEGIN
  BEGIN
    SELECT id,user_id INTO _store,_owner FROM public.stores s WHERE is_verified AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=s.user_id AND r.role='admin') ORDER BY id LIMIT 1;
    SELECT user_id INTO _other FROM public.profiles WHERE user_id <> _owner LIMIT 1;
    IF _store IS NULL OR _other IS NULL THEN RAISE EXCEPTION 'Security tests need a verified store and a second user'; END IF;
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',_owner,'role','authenticated')::text,true);
    SET LOCAL ROLE authenticated;
    -- Owners cannot change protected store columns
    UPDATE public.stores SET is_verified=false, is_featured=true, subscription_expires_at=now()+interval '10 years', product_limit=99999 WHERE id=_store;
    RESET ROLE;
    SELECT is_verified, product_limit, subscription_expires_at INTO _row FROM public.stores WHERE id=_store;
    IF _row.is_verified IS NOT TRUE OR _row.product_limit = 99999 OR _row.subscription_expires_at > now()+interval '9 years' THEN RAISE EXCEPTION 'Store protected columns were changed by owner'; END IF;
    -- Users cannot lift their own suspension
    UPDATE public.profiles SET is_suspended=true WHERE user_id=_owner;
    SET LOCAL ROLE authenticated;
    UPDATE public.profiles SET is_suspended=false WHERE user_id=_owner;
    RESET ROLE;
    IF (SELECT is_suspended FROM public.profiles WHERE user_id=_owner) IS NOT TRUE THEN RAISE EXCEPTION 'User lifted own suspension'; END IF;
    -- Wallet balance of another user is refused
    _rejected := false;
    SET LOCAL ROLE authenticated;
    BEGIN _bal := public.wallet_cleared_balance(_other); EXCEPTION WHEN raise_exception THEN _rejected := true; END;
    _bal := public.wallet_cleared_balance(_owner);
    -- Purchase checks only answer about the caller
    IF public.has_purchased_from_store(_other,_store) THEN RAISE EXCEPTION 'Purchase check leaked another user'; END IF;
    -- Location popularity counts once per user
    INSERT INTO public.community_locations(name,latitude,longitude,contributed_by,usage_count) VALUES('Security test spot (rolled back)',5.6,-0.2,_owner,500) RETURNING id INTO _loc;
    PERFORM public.bump_location_usage(_loc); PERFORM public.bump_location_usage(_loc);
    UPDATE public.community_locations SET usage_count=9999 WHERE id=_loc;
    RESET ROLE;
    IF NOT _rejected THEN RAISE EXCEPTION 'Read another user wallet'; END IF;
    SELECT usage_count INTO _cnt FROM public.community_locations WHERE id=_loc;
    IF _cnt <> 2 THEN RAISE EXCEPTION 'Location usage count should be 2, got %', _cnt; END IF;
    -- Signed-out callers get no order contacts
    PERFORM set_config('request.jwt.claims','{}',true);
    IF EXISTS (SELECT 1 FROM public.get_order_contact((SELECT id FROM public.orders LIMIT 1))) THEN RAISE EXCEPTION 'Order contacts leaked to signed-out caller'; END IF;
    -- Email queue helpers are server-only
    IF has_function_privilege('anon','public.read_email_batch(text,integer,integer)','EXECUTE')
       OR has_function_privilege('authenticated','public.enqueue_email(text,jsonb)','EXECUTE')
       OR has_function_privilege('authenticated','public.delete_email(text,bigint)','EXECUTE')
       OR has_function_privilege('anon','public.move_to_dlq(text,text,bigint,jsonb)','EXECUTE') THEN
      RAISE EXCEPTION 'Email queue helpers are callable by app users'; END IF;
    RAISE SQLSTATE 'ZX001' USING MESSAGE='security tests passed';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'Security hardening tests passed; fixture changes rolled back';
  END;
END $tests$;
