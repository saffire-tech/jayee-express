-- 1. Country columns
ALTER TABLE public.profiles ADD COLUMN country text;
ALTER TABLE public.stores ADD COLUMN country text NOT NULL DEFAULT 'GH';
ALTER TABLE public.orders ADD COLUMN country text NOT NULL DEFAULT 'GH';
ALTER TABLE public.locations ADD COLUMN country text NOT NULL DEFAULT 'GH';
UPDATE public.profiles SET country = 'GH' WHERE country IS NULL;

ALTER TABLE public.profiles ADD CONSTRAINT profiles_country_check CHECK (country IS NULL OR country IN ('GH','KE'));
ALTER TABLE public.stores ADD CONSTRAINT stores_country_check CHECK (country IN ('GH','KE'));
ALTER TABLE public.orders ADD CONSTRAINT orders_country_check CHECK (country IN ('GH','KE'));
ALTER TABLE public.locations ADD CONSTRAINT locations_country_check CHECK (country IN ('GH','KE'));

ALTER TABLE public.profiles DROP CONSTRAINT profiles_city_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_city_check
  CHECK (city IS NULL OR country IS NOT DISTINCT FROM 'KE' OR city = ANY (ARRAY['Tamale','Wa','Accra']));
ALTER TABLE public.stores DROP CONSTRAINT stores_city_check;
ALTER TABLE public.stores ADD CONSTRAINT stores_city_check
  CHECK ((country = 'GH' AND city = ANY (ARRAY['Tamale','Wa','Accra'])) OR (country = 'KE' AND btrim(city) <> ''));
ALTER TABLE public.orders DROP CONSTRAINT orders_city_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_city_check
  CHECK ((country = 'GH' AND city = ANY (ARRAY['Tamale','Wa','Accra'])) OR (country = 'KE' AND btrim(city) <> ''));
ALTER TABLE public.locations DROP CONSTRAINT locations_city_check;
ALTER TABLE public.locations ADD CONSTRAINT locations_city_check
  CHECK ((country = 'GH' AND city = ANY (ARRAY['Tamale','Wa','Accra'])) OR (country = 'KE' AND btrim(city) <> ''));

CREATE INDEX IF NOT EXISTS stores_country_idx ON public.stores (country);
CREATE INDEX IF NOT EXISTS orders_country_idx ON public.orders (country);

-- 2. Helpers
CREATE OR REPLACE FUNCTION public.current_user_country()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$ SELECT country FROM public.profiles WHERE user_id = auth.uid(); $fn$;

CREATE OR REPLACE FUNCTION public.country_setting(_key text, _fallback numeric)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$
  SELECT COALESCE((SELECT value::numeric FROM public.platform_settings
                   WHERE key = _key AND value ~ '^[0-9]+(\.[0-9]+)?$' LIMIT 1), _fallback);
$fn$;
REVOKE ALL ON FUNCTION public.country_setting(text, numeric) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.delivery_fee_for(_km double precision, _country text)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$
  SELECT CASE WHEN _country = 'KE'
    THEN round(public.country_setting('delivery_base_fee_ke', 100)
         + public.country_setting('delivery_per_km_ke', 20) * GREATEST(0, CEIL(GREATEST(COALESCE(_km, 0), 0)) - 1)::numeric, 2)
    ELSE public.delivery_fee_for_km(COALESCE(_km, 0)) END;
$fn$;

CREATE OR REPLACE FUNCTION public.delivery_adjust_limit(_country text)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$ SELECT CASE WHEN _country = 'KE' THEN public.country_setting('delivery_adjust_ke', 30) ELSE 3::numeric END; $fn$;

-- 3. Profiles: country is chosen once
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $fn$
BEGIN
  IF public.is_end_user_caller() AND NOT public.has_role(auth.uid(),'admin') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_suspended := false;
    ELSE
      NEW.is_suspended := OLD.is_suspended;
      NEW.user_id := OLD.user_id;
      IF OLD.country IS NOT NULL THEN NEW.country := OLD.country; END IF;
    END IF;
  END IF;
  IF NEW.country = 'KE' AND NEW.city IN ('Accra','Tamale','Wa') THEN NEW.city := NULL; END IF;
  RETURN NEW;
END $fn$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, avatar_url, country)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'), NEW.raw_user_meta_data->>'avatar_url',
    CASE WHEN NEW.raw_user_meta_data->>'country' IN ('GH','KE') THEN NEW.raw_user_meta_data->>'country' END)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END; $fn$;

-- 4. Visibility by country
CREATE OR REPLACE FUNCTION public.store_visible_to_caller(_store_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$ SELECT EXISTS(SELECT 1 FROM public.stores s WHERE s.id=_store_id AND (public.has_role(auth.uid(),'admin') OR s.user_id=auth.uid() OR (s.is_verified AND NOT COALESCE(s.is_suspended,false) AND s.subscription_expires_at>now()
  AND (public.current_user_country() IS NULL OR s.country = public.current_user_country())
  AND (s.country = 'KE' OR public.current_user_city() IS NULL OR s.city=public.current_user_city())
  AND (NOT s.is_scs_corner OR public.scs_member())))) $fn$;

CREATE OR REPLACE FUNCTION public.enforce_cart_city()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE
  store_city text; store_country text; user_city text; user_country text;
BEGIN
  SELECT s.city, s.country INTO store_city, store_country
  FROM public.products p JOIN public.stores s ON s.id = p.store_id
  WHERE p.id = NEW.product_id;
  SELECT city, country INTO user_city, user_country FROM public.profiles WHERE user_id = NEW.user_id;

  IF user_country IS NOT NULL AND store_country IS NOT NULL AND store_country <> user_country THEN
    RAISE EXCEPTION 'This product is not available in your country';
  END IF;
  IF store_country = 'GH' AND user_city IS NOT NULL AND store_city IS NOT NULL AND store_city <> user_city THEN
    RAISE EXCEPTION 'Cannot add product from % to a % cart', store_city, user_city;
  END IF;
  RETURN NEW;
END; $fn$;

-- 5. Shops take their owner's country
CREATE OR REPLACE FUNCTION public.stamp_store_country()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $fn$
DECLARE _c text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF public.is_end_user_caller() THEN NEW.country := OLD.country; END IF;
  ELSE
    IF public.is_end_user_caller() THEN
      _c := public.current_user_country();
      IF _c IS NULL THEN RAISE EXCEPTION 'Choose your country before opening a shop'; END IF;
    ELSE
      SELECT country INTO _c FROM public.profiles WHERE user_id = NEW.user_id;
      _c := COALESCE(_c, NEW.country, 'GH');
    END IF;
    NEW.country := _c;
  END IF;
  IF NEW.country = 'KE' THEN
    NEW.online_payment_enabled := false;
    NEW.is_scs_corner := false;
    IF NEW.city IS NULL OR btrim(NEW.city) = '' OR NEW.city IN ('Accra','Tamale','Wa') THEN
      NEW.city := COALESCE(NULLIF(btrim(COALESCE(NEW.campus, '')), ''), 'Kenya');
    END IF;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_stamp_store_country ON public.stores;
CREATE TRIGGER trg_stamp_store_country BEFORE INSERT OR UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.stamp_store_country();

-- 6. Orders take their shop's country; buyers order only in their own country
CREATE OR REPLACE FUNCTION public.stamp_order_country()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE _sc text; _scity text; _bc text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.country := OLD.country;
    RETURN NEW;
  END IF;
  SELECT country, city INTO _sc, _scity FROM public.stores WHERE id = NEW.store_id;
  NEW.country := COALESCE(_sc, 'GH');
  IF NEW.country = 'KE' THEN NEW.city := COALESCE(_scity, 'Kenya'); END IF;
  SELECT country INTO _bc FROM public.profiles WHERE user_id = NEW.buyer_id;
  IF _bc IS NOT NULL AND _bc <> NEW.country THEN
    RAISE EXCEPTION 'This shop is not available in your country';
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_stamp_order_country ON public.orders;
CREATE TRIGGER trg_stamp_order_country BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.stamp_order_country();

-- 7. Kenyan services carry no deposit (nothing is collected in-app there)
CREATE OR REPLACE FUNCTION public.kenya_no_deposit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
BEGIN
  IF EXISTS (SELECT 1 FROM public.stores WHERE id = NEW.store_id AND country = 'KE') THEN
    NEW.deposit := 0;
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_kenya_no_deposit ON public.services;
CREATE TRIGGER trg_kenya_no_deposit BEFORE INSERT OR UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.kenya_no_deposit();

-- 8. Riders work only for shops in their own country
CREATE OR REPLACE FUNCTION public.invite_rider(_store_id uuid, _contact text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE _rider uuid; _store_name text; _store_country text; _rider_country text; _c text := lower(btrim(coalesce(_contact,'')));
BEGIN
  SELECT name, country INTO _store_name, _store_country FROM public.stores WHERE id = _store_id AND user_id = auth.uid();
  IF _store_name IS NULL THEN RAISE EXCEPTION 'Only the shop owner can invite riders'; END IF;
  IF _c = '' THEN RAISE EXCEPTION 'Enter an email or phone number'; END IF;
  SELECT id INTO _rider FROM auth.users WHERE lower(email) = _c LIMIT 1;
  IF _rider IS NULL THEN
    SELECT user_id INTO _rider FROM public.profiles
    WHERE regexp_replace(coalesce(phone,''), '\D', '', 'g') <> ''
      AND right(regexp_replace(phone, '\D', '', 'g'), 9) = right(regexp_replace(_c, '\D', '', 'g'), 9)
      AND country IS NOT DISTINCT FROM _store_country
    LIMIT 1;
  END IF;
  IF _rider IS NULL THEN RAISE EXCEPTION 'No account found with that email or phone. Ask the rider to sign up first.'; END IF;
  IF _rider = auth.uid() THEN RAISE EXCEPTION 'You cannot invite yourself'; END IF;
  SELECT country INTO _rider_country FROM public.profiles WHERE user_id = _rider;
  IF _rider_country IS DISTINCT FROM _store_country THEN
    RAISE EXCEPTION 'No account found with that email or phone. Ask the rider to sign up first.';
  END IF;
  INSERT INTO public.store_riders (store_id, rider_user_id, status, invited_by)
  VALUES (_store_id, _rider, 'invited', auth.uid())
  ON CONFLICT (store_id, rider_user_id) DO UPDATE SET status = CASE WHEN store_riders.status = 'active' THEN 'active' ELSE 'invited' END;
  INSERT INTO public.notifications (user_id, type, channel, title, body, data)
  VALUES (_rider, 'rider_invite', 'in_app', 'Delivery rider invite', _store_name || ' invited you to deliver for them.', jsonb_build_object('store_id', _store_id));
  RETURN jsonb_build_object('ok', true, 'rider_user_id', _rider);
END $fn$;

-- 9. Rider bills follow the order's country
CREATE OR REPLACE FUNCTION public.bill_delivery(_order_id uuid, _fee numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE _o public.orders; _lim numeric; _cur text;
BEGIN
  SELECT * INTO _o FROM public.orders WHERE id = _order_id AND delivery_person_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF NOT public.is_active_store_rider(auth.uid(), _o.store_id) THEN RAISE EXCEPTION 'You are no longer a rider for this shop'; END IF;
  IF _o.delivery_status <> 'assigned' THEN RAISE EXCEPTION 'This delivery has already been billed'; END IF;
  _lim := public.delivery_adjust_limit(_o.country);
  _cur := CASE WHEN _o.country = 'KE' THEN 'KSh ' ELSE 'GH¢' END;
  IF _fee IS NULL OR _fee < 0 OR abs(_fee - coalesce(_o.suggested_delivery_fee, public.delivery_fee_for(0, _o.country))) > _lim THEN
    RAISE EXCEPTION 'Fee must be within % of the suggested fee', _cur || _lim::text; END IF;
  PERFORM set_config('app.bill_delivery', '1', true);
  UPDATE public.orders SET final_delivery_fee = round(_fee, 2), delivery_billed_at = now(), delivery_status = 'accepted'
  WHERE id = _order_id;
  PERFORM set_config('app.bill_delivery', '', true);
  INSERT INTO public.notifications (user_id, type, channel, title, body, data)
  VALUES (_o.buyer_id, 'delivery_billed', 'in_app', 'Delivery fee set',
    'Your rider''s delivery fee is ' || _cur || to_char(round(_fee,2), 'FM999990.00') || ', payable in cash on delivery.', jsonb_build_object('order_id', _order_id));
  RETURN jsonb_build_object('ok', true);
END $fn$;

DO $do$
DECLARE d text; old_line text := '_fee := CASE WHEN _km IS NULL THEN 12 ELSE public.delivery_fee_for_km(_km) END;';
BEGIN
  SELECT pg_get_functiondef('public.assign_order_rider(uuid, uuid)'::regprocedure) INTO d;
  IF position(old_line in d) = 0 THEN RAISE EXCEPTION 'assign_order_rider fee line not found'; END IF;
  EXECUTE replace(d, old_line, '_fee := public.delivery_fee_for(_km, _o.country);');

  SELECT pg_get_functiondef('public.create_direct_orders(jsonb, jsonb)'::regprocedure) INTO d;
  d := replace(d, 'New order — direct MoMo', 'New order — direct payment');
  d := replace(d, 'so the customer can pay you by MoMo.', 'so the customer can pay you by mobile money.');
  d := replace(d, 'has not set up its MoMo number yet', 'has not set up its mobile money number yet');
  EXECUTE d;
END $do$;

-- 10. Kenyan fee settings are readable by signed-in users
CREATE POLICY "Signed-in users can read Kenya fee settings" ON public.platform_settings
  FOR SELECT TO authenticated
  USING (key IN ('rider_weekly_fee_ke','kes_per_ghs','delivery_base_fee_ke','delivery_per_km_ke','delivery_adjust_ke'));