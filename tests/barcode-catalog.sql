-- Rollback-only regression check. Fixtures use an existing store; no changes survive.
DO $tests$
DECLARE s uuid; owner_id uuid; p public.products; p2 uuid; vid uuid; payload jsonb; rejected boolean;
BEGIN
BEGIN
SELECT id,user_id INTO s,owner_id FROM public.stores WHERE is_scs_corner=false ORDER BY id LIMIT 1;
IF s IS NULL THEN RAISE EXCEPTION 'Barcode regression requires an existing ordinary shop'; END IF;
PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
payload := jsonb_build_object('name','Barcode rollback fixture','price',10,'category','Fashion','stock',5,'is_service',false,'is_active',true,'images','[]'::jsonb,'barcode','TEST-'||gen_random_uuid()::text);
p := public.save_catalog_product(s,NULL,payload,jsonb_build_array(jsonb_build_object('color','Red','size','M','stock',3,'barcode','VAR-'||gen_random_uuid()::text)));
SELECT id INTO vid FROM public.product_variants WHERE product_id=p.id;
IF p.barcode IS DISTINCT FROM payload->>'barcode' THEN RAISE EXCEPTION 'Product barcode save failed'; END IF;
rejected := false;
BEGIN INSERT INTO public.products(store_id,name,price,stock,category,barcode) VALUES(s,'Duplicate fixture',10,3,'Fashion',p.barcode) RETURNING id INTO p2; EXCEPTION WHEN unique_violation THEN rejected:=true; END;
IF NOT rejected THEN RAISE EXCEPTION 'Duplicate product code accepted'; END IF;
rejected := false;
BEGIN INSERT INTO public.product_variants(product_id,color,size,stock,barcode) VALUES(p.id,'Blue','M',3,p.barcode); EXCEPTION WHEN unique_violation THEN rejected:=true; END;
IF NOT rejected THEN RAISE EXCEPTION 'Cross-table duplicate code accepted'; END IF;
rejected := false;
BEGIN PERFORM public.save_catalog_product(s,p.id,payload||'{"name":"Should roll back"}'::jsonb,jsonb_build_array(jsonb_build_object('color','Red','size','M','stock',4,'barcode',p.barcode))); EXCEPTION WHEN unique_violation THEN rejected:=true; END;
IF NOT rejected OR (SELECT name FROM public.products WHERE id=p.id)<>'Barcode rollback fixture' OR (SELECT stock FROM public.product_variants WHERE id=vid)<>3 THEN RAISE EXCEPTION 'Failed save was not atomic'; END IF;
PERFORM public.save_catalog_product(s,p.id,payload,jsonb_build_array(jsonb_build_object('color','Red','size','M','stock',4,'barcode','NEW-'||gen_random_uuid()::text)));
IF NOT EXISTS(SELECT 1 FROM public.product_variants WHERE id=vid AND stock=4) THEN RAISE EXCEPTION 'Existing variety identifier was not preserved'; END IF;
PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated')::text,true);
rejected := false;
BEGIN PERFORM public.save_catalog_product(s,p.id,payload,'[]'::jsonb); EXCEPTION WHEN raise_exception THEN rejected:=SQLERRM='Only the shop owner can save products'; END;
IF NOT rejected THEN RAISE EXCEPTION 'Non-owner save accepted'; END IF;
RAISE SQLSTATE 'ZX001' USING MESSAGE='Discard barcode fixtures';
EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'Barcode catalog tests passed; fixture changes rolled back';
END;
END $tests$;
