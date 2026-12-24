CREATE OR REPLACE FUNCTION public.save_catalog_product(_store_id uuid, _product_id uuid, _data jsonb, _variants jsonb DEFAULT NULL)
RETURNS public.products LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE p public.products; v jsonb; vid uuid; kept uuid[] := '{}';
BEGIN
IF NOT EXISTS (SELECT 1 FROM public.stores WHERE id=_store_id AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Only the shop owner can save products'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended('barcode:'||_store_id::text,0));
IF _product_id IS NULL THEN
INSERT INTO public.products(store_id,name,description,price,category,image_url,images,video_url,is_service,is_active,stock,menu_days,barcode)
VALUES(_store_id,_data->>'name',_data->>'description',(_data->>'price')::numeric,_data->>'category',_data->>'image_url',ARRAY(SELECT jsonb_array_elements_text(_data->'images')),_data->>'video_url',(_data->>'is_service')::boolean,(_data->>'is_active')::boolean,(_data->>'stock')::integer,CASE WHEN jsonb_typeof(_data->'menu_days')='array' THEN ARRAY(SELECT jsonb_array_elements_text(_data->'menu_days'))::integer[] ELSE NULL END,_data->>'barcode') RETURNING * INTO p;
ELSE
UPDATE public.products SET name=_data->>'name',description=_data->>'description',price=(_data->>'price')::numeric,category=_data->>'category',image_url=_data->>'image_url',images=ARRAY(SELECT jsonb_array_elements_text(_data->'images')),video_url=_data->>'video_url',is_service=(_data->>'is_service')::boolean,is_active=(_data->>'is_active')::boolean,stock=(_data->>'stock')::integer,barcode=_data->>'barcode',menu_days=CASE WHEN _data ? 'menu_days' THEN CASE WHEN jsonb_typeof(_data->'menu_days')='array' THEN ARRAY(SELECT jsonb_array_elements_text(_data->'menu_days'))::integer[] ELSE NULL END ELSE menu_days END WHERE id=_product_id AND store_id=_store_id RETURNING * INTO p;
IF p.id IS NULL THEN RAISE EXCEPTION 'Product not found'; END IF;
END IF;
IF _variants IS NOT NULL AND jsonb_typeof(_variants)='array' THEN
-- Clear old barcode claims inside this transaction to allow swapping codes.
UPDATE public.product_variants SET barcode=NULL WHERE product_id=p.id;
FOR v IN SELECT value FROM jsonb_array_elements(_variants) LOOP
vid := NULL;
SELECT id INTO vid FROM public.product_variants WHERE product_id=p.id AND coalesce(color,'')=coalesce(v->>'color','') AND coalesce(size,'')=coalesce(v->>'size','') AND coalesce(material,'')=coalesce(v->>'material','') AND NOT(id=ANY(kept)) LIMIT 1;
IF vid IS NULL THEN
INSERT INTO public.product_variants(product_id,color,size,material,stock,image_url,price,description,barcode) VALUES(p.id,nullif(v->>'color',''),nullif(v->>'size',''),nullif(v->>'material',''),coalesce((v->>'stock')::integer,0),v->>'imageUrl',(v->>'price')::numeric,v->>'description',v->>'barcode') RETURNING id INTO vid;
ELSE
UPDATE public.product_variants SET stock=coalesce((v->>'stock')::integer,0),image_url=v->>'imageUrl',price=(v->>'price')::numeric,description=v->>'description',barcode=v->>'barcode' WHERE id=vid;
END IF;
kept := array_append(kept,vid);
END LOOP;
DELETE FROM public.product_variants WHERE product_id=p.id AND NOT(id=ANY(kept));
END IF;
RETURN p;
END $$;
REVOKE ALL ON FUNCTION public.save_catalog_product(uuid,uuid,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_catalog_product(uuid,uuid,jsonb,jsonb) TO authenticated;
-- Also check a product barcode against its own varieties.
CREATE OR REPLACE FUNCTION public.enforce_barcode_unique() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _store uuid; _taken text;
BEGIN
NEW.barcode := nullif(btrim(NEW.barcode),'');
IF NEW.barcode IS NULL THEN RETURN NEW; END IF;
IF TG_TABLE_NAME='products' THEN _store:=NEW.store_id; ELSE SELECT store_id INTO _store FROM public.products WHERE id=NEW.product_id; END IF;
IF _store IS NULL THEN RETURN NEW; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended('barcode:'||_store::text,0));
SELECT p.name INTO _taken FROM public.products p WHERE p.store_id=_store AND p.barcode=NEW.barcode AND (TG_TABLE_NAME<>'products' OR p.id<>NEW.id) LIMIT 1;
IF _taken IS NULL THEN
SELECT p.name || coalesce(' ('||nullif(concat_ws(' / ',nullif(v.color,''),nullif(v.size,''),nullif(v.material,'')),'')||')','') INTO _taken FROM public.product_variants v JOIN public.products p ON p.id=v.product_id WHERE p.store_id=_store AND v.barcode=NEW.barcode AND (TG_TABLE_NAME='products' OR v.id<>NEW.id) LIMIT 1;
END IF;
IF _taken IS NOT NULL THEN RAISE EXCEPTION 'Barcode % is already used by %',NEW.barcode,_taken USING ERRCODE='23505'; END IF;
RETURN NEW;
END $$;