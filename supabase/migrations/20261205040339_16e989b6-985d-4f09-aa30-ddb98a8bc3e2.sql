DO $tests$
DECLARE _store uuid; _owner uuid; _p uuid; _v uuid; _req uuid := gen_random_uuid(); _result jsonb; _retry jsonb; _stock int; _rejected bool; _before int; _wallet numeric; _after_wallet numeric; _order uuid;
BEGIN
  BEGIN
    SELECT id,user_id INTO _store,_owner FROM public.stores WHERE subscription_expires_at>now() ORDER BY id LIMIT 1;
    IF _store IS NULL THEN RAISE EXCEPTION 'POS tests require one active subscribed store'; END IF;
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',_owner,'role','authenticated')::text,true);
    INSERT INTO public.products(store_id,name,price,stock,category,is_active) VALUES(_store,'POS transaction test (rolled back)',20,10,'Food',true) RETURNING id INTO _p;
    INSERT INTO public.product_variants(product_id,color,size,stock) VALUES(_p,'Blue','M',10) RETURNING id INTO _v;
    SELECT COUNT(*) INTO _before FROM public.pos_sales WHERE store_id=_store;
    SELECT balance INTO _wallet FROM public.wallets WHERE user_id=_owner;
    _result := public.create_pos_sale(_store,jsonb_build_array(jsonb_build_object('product_id',_p,'variant_id',_v,'quantity',2)),5,'cash',50,'','',_req,'amount');
    IF (_result->'sale'->>'subtotal')::numeric <> 40 OR (_result->'sale'->>'total')::numeric <> 35 OR (_result->'sale'->>'change_due')::numeric <> 15 THEN RAISE EXCEPTION 'POS totals assertion failed'; END IF;
    SELECT stock INTO _stock FROM public.products WHERE id=_p;
    IF _stock<>8 THEN RAISE EXCEPTION 'Product stock assertion failed'; END IF;
    _retry := public.create_pos_sale(_store,jsonb_build_array(jsonb_build_object('product_id',_p,'variant_id',_v,'quantity',2)),5,'cash',50,'','',_req,'amount');
    IF NOT (_retry->>'already')::boolean THEN RAISE EXCEPTION 'Idempotent retry assertion failed'; END IF;
    INSERT INTO public.orders(buyer_id,store_id,status,total_amount,payment_status,delivery_type,city) VALUES(_owner,_store,'pending',20,'paid','pickup','Accra') RETURNING id INTO _order;
    INSERT INTO public.order_items(order_id,product_id,variant_id,quantity,price) VALUES(_order,_p,_v,1,20);
    IF (SELECT stock FROM public.products WHERE id=_p)<>7 THEN RAISE EXCEPTION 'Shared online stock reservation failed'; END IF;
    UPDATE public.orders SET status='cancelled' WHERE id=_order;
    IF (SELECT stock FROM public.products WHERE id=_p)<>8 THEN RAISE EXCEPTION 'Cancelled stock restore failed'; END IF;
    RAISE SQLSTATE 'ZX001' USING MESSAGE='POS tests passed';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'POS tests passed; rolled back';
  END;
END $tests$;