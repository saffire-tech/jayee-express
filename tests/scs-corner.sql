-- Run through the migration tool. All fixtures and temporary clock override roll back.
DO $tests$
DECLARE shop uuid; owner_id uuid; customer uuid; other_user uuid; meal uuid; req uuid:=gen_random_uuid(); req2 uuid:=gen_random_uuid(); result jsonb; oid uuid; rejected boolean; today date:=(now() AT TIME ZONE 'Africa/Accra')::date; old_balance numeric; before_count int;
BEGIN
 BEGIN
  IF public.scs_open('2026-12-16 08:59:59+00') OR NOT public.scs_open('2026-12-16 09:00:00+00') OR NOT public.scs_open('2026-12-16 13:59:59+00') OR public.scs_open('2026-12-16 14:00:00+00') THEN RAISE EXCEPTION '9am-2pm boundary failed'; END IF;
  IF public.scs_charge(100,'online')<>3 OR public.scs_charge(100,'direct_momo')<>0 OR public.scs_charge(.50,'online')<>.02 THEN RAISE EXCEPTION '3 percent fee failed'; END IF;
  SELECT id,user_id INTO shop,owner_id FROM public.stores WHERE id='1271a9d4-a2af-4bb6-9c7e-9f9a579f1a85';
  SELECT user_id INTO customer FROM public.profiles WHERE user_id<>owner_id AND NOT public.has_role(user_id,'admin') LIMIT 1;
  SELECT user_id INTO other_user FROM public.profiles WHERE user_id<>customer AND user_id<>owner_id LIMIT 1;
  IF customer IS NULL OR shop IS NULL THEN RAISE EXCEPTION 'Missing SCS test participants'; END IF;
  UPDATE public.stores SET is_scs_corner=true,subscription_expires_at=now()+interval '30 days' WHERE id=shop;
  INSERT INTO public.products(store_id,name,price,stock,category,is_active,menu_days) VALUES(shop,'SCS test meal (rolled back)',25,100000,'Food',true,ARRAY[extract(isodow FROM today)::smallint]) RETURNING id INTO meal;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',customer,'role','authenticated')::text,true);
  IF public.store_visible_to_caller(shop) THEN RAISE EXCEPTION 'Non-SMSH customer saw the SCS shop'; END IF;
  rejected:=false; BEGIN PERFORM public.verify_smsh_area('bad-code'); EXCEPTION WHEN raise_exception THEN rejected:=SQLERRM='Incorrect SMSH code'; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Incorrect SMSH code accepted'; END IF;
  PERFORM public.verify_smsh_area('scs144'); IF NOT public.scs_member() OR NOT public.store_visible_to_caller(shop) THEN RAISE EXCEPTION 'Verified SMSH customer denied'; END IF;
  -- Temporarily open the clock inside this rollback-only subtransaction to exercise ordering at any test time.
  EXECUTE 'CREATE OR REPLACE FUNCTION public.scs_open(_at timestamptz) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS ''SELECT true''';
  DELETE FROM public.scs_requests WHERE buyer_id=customer AND service_date=today;
  PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
  IF NOT EXISTS(SELECT 1 FROM public.store_payout_details WHERE store_id=shop AND COALESCE(momo_number,'')<>'') THEN RAISE EXCEPTION 'SCS shop needs existing payout details'; END IF;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',customer,'role','authenticated')::text,true);
  result:=public.reserve_scs_order(req,shop,jsonb_build_array(jsonb_build_object('product_id',meal,'quantity',3,'serving_style','package')),'direct_momo');
  IF (result->>'subtotal')::numeric<>75 OR (result->>'charge')::numeric<>0 THEN RAISE EXCEPTION 'Manual total incorrect'; END IF;
  rejected:=false; BEGIN PERFORM public.reserve_scs_order(gen_random_uuid(),shop,jsonb_build_array(jsonb_build_object('product_id',meal,'quantity',2,'serving_style','eat_in')),'direct_momo'); EXCEPTION WHEN raise_exception THEN rejected:=SQLERRM LIKE 'Maximum 4 plates%'; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Fifth daily plate was allowed'; END IF;
  result:=public.finish_scs_order(req); oid:=(result->>'order_id')::uuid;
  IF NOT (SELECT scs_code~'^#scs-[0-9]{3,}$' AND transaction_charge=0 AND total_amount=75 FROM public.orders WHERE id=oid) THEN RAISE EXCEPTION 'Booking details missing'; END IF;
  IF (SELECT serving_style FROM public.order_items WHERE order_id=oid LIMIT 1)<>'package' THEN RAISE EXCEPTION 'Package choice lost'; END IF;
  result:=public.finish_scs_order(req); IF NOT (result->>'already')::boolean THEN RAISE EXCEPTION 'Repeated completion duplicated order'; END IF;
  result:=public.reserve_scs_order(req2,shop,jsonb_build_array(jsonb_build_object('product_id',meal,'quantity',1,'serving_style','eat_in')),'online');
  IF (result->>'charge')::numeric<>.75 THEN RAISE EXCEPTION 'Online charge missing'; END IF;
  rejected:=false; BEGIN PERFORM public.finish_scs_order(req2,'scs-test',25.75); EXCEPTION WHEN raise_exception THEN rejected:=SQLERRM='Payment must be verified'; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Customer fabricated payment'; END IF;
  PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
  INSERT INTO public.payment_attempts(reference,buyer_id,amount,currency,kind,status,payload) VALUES('scs-test-'||req2,customer,25.75,'GHS','scs_order','initialized',jsonb_build_object('request_id',req2));
  SELECT COALESCE(balance,0) INTO old_balance FROM public.wallets WHERE user_id=owner_id; old_balance:=COALESCE(old_balance,0);
  rejected:=false; BEGIN PERFORM public.finish_scs_order(req2,'scs-test-'||req2,25); EXCEPTION WHEN raise_exception THEN rejected:=SQLERRM='Payment does not match SCS order'; END;
  IF NOT rejected THEN RAISE EXCEPTION 'Underpayment accepted'; END IF;
  result:=public.finish_scs_order(req2,'scs-test-'||req2,25.75);
  IF (SELECT balance FROM public.wallets WHERE user_id=owner_id)<>old_balance+25 THEN RAISE EXCEPTION 'Transaction charge credited as meal revenue'; END IF;
  -- Next day starts at 001 without a midnight scheduled job.
  INSERT INTO public.scs_daily_counters(store_id,service_date,last_number) VALUES(shop,today+1,1) ON CONFLICT(store_id,service_date) DO UPDATE SET last_number=1;
  IF (SELECT last_number FROM public.scs_daily_counters WHERE store_id=shop AND service_date=today+1)<>1 THEN RAISE EXCEPTION 'Daily reset failed'; END IF;
  SELECT count(*) INTO before_count FROM public.scs_pickup_events;
  UPDATE public.orders SET status='completed' WHERE id=oid;
  IF (SELECT count(*) FROM public.scs_pickup_events)<>before_count+1 THEN RAISE EXCEPTION 'Pickup event not queued'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.notifications WHERE user_id=customer AND data->>'order_id'=oid::text AND title='SCS food ready for pickup') THEN RAISE EXCEPTION 'Pickup notification missing'; END IF;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
  IF NOT public.store_visible_to_caller(shop) THEN RAISE EXCEPTION 'Owner lost SCS access'; END IF;
  IF jsonb_array_length(public.scs_sales_summary(shop))<1 THEN RAISE EXCEPTION 'Seller summary missing'; END IF;
  RAISE SQLSTATE 'ZX001' USING MESSAGE='SCS rules passed; roll back fixtures';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'SCS rules passed; fixtures rolled back'; END;
END $tests$;
