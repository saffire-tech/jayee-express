CREATE OR REPLACE FUNCTION public.pos_sales_summary(_store_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.stores WHERE id=_store_id AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Only the store owner can view POS totals'; END IF;
  RETURN (SELECT jsonb_build_object('sales',COUNT(*),'revenue',COALESCE(SUM(total),0),
    'today_sales',COUNT(*) FILTER(WHERE created_at >= date_trunc('day',now() AT TIME ZONE 'Africa/Accra') AT TIME ZONE 'Africa/Accra'),
    'today_revenue',COALESCE(SUM(total) FILTER(WHERE created_at >= date_trunc('day',now() AT TIME ZONE 'Africa/Accra') AT TIME ZONE 'Africa/Accra'),0))
    FROM public.pos_sales WHERE store_id=_store_id);
END $$;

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
    SELECT stock INTO _stock FROM public.product_variants WHERE id=_v;
    IF _stock<>8 THEN RAISE EXCEPTION 'Variant stock assertion failed'; END IF;
    IF _result->'items'->0->>'color' IS DISTINCT FROM 'Blue' OR _result->'items'->0->>'size' IS DISTINCT FROM 'M' THEN RAISE EXCEPTION 'Variant snapshot assertion failed'; END IF;
    _retry := public.create_pos_sale(_store,jsonb_build_array(jsonb_build_object('product_id',_p,'variant_id',_v,'quantity',2)),5,'cash',50,'','',_req,'amount');
    IF NOT (_retry->>'already')::boolean OR _retry->'sale'->>'id' IS DISTINCT FROM _result->'sale'->>'id' THEN RAISE EXCEPTION 'Idempotent retry assertion failed'; END IF;
    IF (SELECT COUNT(*) FROM public.pos_sales WHERE store_id=_store) <> _before+1 THEN RAISE EXCEPTION 'Duplicate sale assertion failed'; END IF;
    _rejected := false;
    BEGIN PERFORM public.create_pos_sale(_store,jsonb_build_array(jsonb_build_object('product_id',_p,'quantity',1)),0,'cash',20,'','',gen_random_uuid(),'amount'); EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE 'Choose a variant%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'Required variant assertion failed'; END IF;
    _rejected := false;
    BEGIN PERFORM public.create_pos_sale(_store,jsonb_build_array(jsonb_build_object('product_id',_p,'variant_id',_v,'quantity',9)),0,'cash',180,'','',gen_random_uuid(),'amount'); EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE 'Not enough stock%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'Oversell assertion failed'; END IF;
    _rejected := false;
    BEGIN PERFORM public.create_pos_sale(_store,jsonb_build_array(jsonb_build_object('product_id',_p,'variant_id',_v,'quantity',1)),0,'cash',1,'','',gen_random_uuid(),'amount'); EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE 'Cash received must cover%'; END;
    IF NOT _rejected OR (SELECT stock FROM public.products WHERE id=_p)<>8 THEN RAISE EXCEPTION 'Cash shortfall rollback assertion failed'; END IF;
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated')::text,true);
    _rejected := false;
    BEGIN PERFORM public.create_pos_sale(_store,'[]'::jsonb,0,'cash',0,'','',gen_random_uuid(),'amount'); EXCEPTION WHEN raise_exception THEN _rejected := SQLERRM LIKE 'Only the store owner%'; END;
    IF NOT _rejected THEN RAISE EXCEPTION 'Owner-only assertion failed'; END IF;
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',_owner,'role','authenticated')::text,true);
    SELECT balance INTO _after_wallet FROM public.wallets WHERE user_id=_owner;
    IF _wallet IS DISTINCT FROM _after_wallet THEN RAISE EXCEPTION 'Counter sales must not credit a wallet'; END IF;
    INSERT INTO public.orders(buyer_id,store_id,status,total_amount,payment_status,delivery_type,city) VALUES(_owner,_store,'pending',20,'paid','pickup','Accra') RETURNING id INTO _order;
    INSERT INTO public.order_items(order_id,product_id,variant_id,quantity,price) VALUES(_order,_p,_v,1,20);
    IF (SELECT stock FROM public.products WHERE id=_p)<>7 THEN RAISE EXCEPTION 'Shared online stock reservation failed'; END IF;
    UPDATE public.orders SET status='cancelled' WHERE id=_order;
    IF (SELECT stock FROM public.products WHERE id=_p)<>8 OR (SELECT stock FROM public.product_variants WHERE id=_v)<>8 THEN RAISE EXCEPTION 'Cancelled stock restore failed'; END IF;
    RAISE SQLSTATE 'ZX001' USING MESSAGE='POS tests passed; discard all fixture changes';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'POS transaction tests passed; fixture changes rolled back';
  END;
END $tests$;