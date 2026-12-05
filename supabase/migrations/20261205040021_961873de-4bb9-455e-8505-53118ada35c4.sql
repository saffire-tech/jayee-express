
CREATE OR REPLACE FUNCTION public.protect_store_columns()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_end_user_caller() OR public.has_role(auth.uid(),'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.is_verified := false; NEW.is_featured := false; NEW.is_suspended := false;
    NEW.subscription_expires_at := NULL; NEW.current_plan_id := NULL; NEW.monthly_fee := NULL;
    NEW.total_views := 0; NEW.total_sales := 0; NEW.product_limit := 0;
  ELSE
    NEW.user_id := OLD.user_id; NEW.is_verified := OLD.is_verified; NEW.is_featured := OLD.is_featured;
    NEW.is_suspended := OLD.is_suspended; NEW.subscription_expires_at := OLD.subscription_expires_at;
    NEW.current_plan_id := OLD.current_plan_id; NEW.monthly_fee := OLD.monthly_fee;
    NEW.product_limit := OLD.product_limit; NEW.total_views := OLD.total_views; NEW.total_sales := OLD.total_sales;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.protect_store_columns() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_protect_store_columns ON public.stores;
CREATE TRIGGER trg_protect_store_columns BEFORE INSERT OR UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.protect_store_columns();

CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_end_user_caller() OR public.has_role(auth.uid(),'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.is_suspended := false;
  ELSE NEW.is_suspended := OLD.is_suspended; NEW.user_id := OLD.user_id; END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.protect_profile_columns() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_protect_profile_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_columns BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();

CREATE OR REPLACE FUNCTION public.protect_location_usage()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_end_user_caller() OR public.has_role(auth.uid(),'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.usage_count := 1;
  ELSE NEW.usage_count := OLD.usage_count; NEW.is_flagged := OLD.is_flagged; END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.protect_location_usage() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_protect_location_usage ON public.community_locations;
CREATE TRIGGER trg_protect_location_usage BEFORE INSERT OR UPDATE ON public.community_locations
  FOR EACH ROW EXECUTE FUNCTION public.protect_location_usage();

CREATE TABLE IF NOT EXISTS public.location_usage_bumps (
  user_id uuid NOT NULL,
  location_id uuid NOT NULL REFERENCES public.community_locations(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, location_id)
);
GRANT ALL ON public.location_usage_bumps TO service_role;
ALTER TABLE public.location_usage_bumps ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.bump_location_usage(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  INSERT INTO public.location_usage_bumps(user_id, location_id) VALUES (auth.uid(), _id) ON CONFLICT DO NOTHING;
  IF FOUND THEN
    UPDATE public.community_locations SET usage_count = usage_count + 1 WHERE id = _id AND is_flagged = false;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.bump_location_usage(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bump_location_usage(uuid) TO authenticated;

-- Product limit
CREATE OR REPLACE FUNCTION public.enforce_store_product_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE s RECORD; _count int;
BEGIN
  SELECT subscription_expires_at, product_limit INTO s FROM stores WHERE id = NEW.store_id;
  IF s.subscription_expires_at IS NULL OR s.subscription_expires_at < now() THEN
    RAISE EXCEPTION 'No active subscription. Please subscribe to a plan to add products.';
  END IF;
  IF TG_OP = 'INSERT' AND COALESCE(s.product_limit,0) > 0 THEN
    SELECT count(*) INTO _count FROM products WHERE store_id = NEW.store_id AND COALESCE(is_active,true);
    IF _count >= s.product_limit THEN
      RAISE EXCEPTION 'Your plan allows % products. Upgrade your plan to add more.', s.product_limit;
    END IF;
  END IF;
  RETURN NEW;
END $function$;

-- Store visibility helper (same rule as the stores read policy)
CREATE OR REPLACE FUNCTION public.store_visible_to_caller(_store_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.stores s WHERE s.id = _store_id AND (
    public.has_role(auth.uid(),'admin') OR s.user_id = auth.uid() OR
    (s.is_verified = true AND COALESCE(s.is_suspended,false) = false AND s.subscription_expires_at > now()
      AND (public.current_user_city() IS NULL OR s.city = public.current_user_city()))))
$$;
REVOKE EXECUTE ON FUNCTION public.store_visible_to_caller(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.store_visible_to_caller(uuid) TO service_role;

-- compute_delivery_fee: ignore invisible stores
DO $do$
DECLARE _src text;
BEGIN
  SELECT pg_get_functiondef('public.compute_delivery_fee(uuid[],double precision,double precision,text)'::regprocedure) INTO _src;
  _src := replace(_src, 'SELECT id, latitude, longitude FROM public.stores WHERE id = ANY(_store_ids)',
    'SELECT id, latitude, longitude FROM public.stores WHERE id = ANY(_store_ids) AND public.store_visible_to_caller(id)');
  IF position('store_visible_to_caller' in _src) = 0 THEN RAISE EXCEPTION 'compute_delivery_fee patch failed'; END IF;
  EXECUTE _src;
  SELECT pg_get_functiondef('public.create_direct_orders(jsonb,jsonb)'::regprocedure) INTO _src;
  _src := replace(_src, 'IF _store.is_suspended THEN', 'IF _store.is_suspended OR NOT public.store_visible_to_caller(_store.id) THEN');
  IF position('store_visible_to_caller' in _src) = 0 THEN RAISE EXCEPTION 'create_direct_orders patch failed'; END IF;
  EXECUTE _src;
END $do$;

-- purchase checks only about the caller
CREATE OR REPLACE FUNCTION public.has_purchased_from_store(_user_id uuid, _store_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (_user_id = auth.uid() OR auth.role() = 'service_role') AND EXISTS (SELECT 1 FROM public.orders o
    WHERE o.buyer_id = _user_id AND o.store_id = _store_id AND o.status = 'completed')
$$;
CREATE OR REPLACE FUNCTION public.has_purchased_product(_user_id uuid, _product_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (_user_id = auth.uid() OR auth.role() = 'service_role') AND EXISTS (SELECT 1 FROM public.orders o
    JOIN public.order_items oi ON oi.order_id = o.id
    WHERE o.buyer_id = _user_id AND oi.product_id = _product_id AND o.status = 'completed')
$$;

-- rider subscription: internal only, plus self-check
REVOKE EXECUTE ON FUNCTION public.has_active_rider_subscription(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_active_rider_subscription(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.my_rider_subscription_active()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND public.has_active_rider_subscription(auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.my_rider_subscription_active() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_rider_subscription_active() TO authenticated;

-- is_active_store_rider used only by policies/functions
REVOKE EXECUTE ON FUNCTION public.is_active_store_rider(uuid, uuid) FROM PUBLIC, anon;

-- Maintenance assets: admins only list/read via API (visitors use signed links)
DROP POLICY IF EXISTS maintenance_assets_public_read ON storage.objects;
CREATE POLICY maintenance_assets_admin_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'maintenance-assets' AND public.has_role(auth.uid(), 'admin'::app_role));
