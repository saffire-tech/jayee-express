CREATE OR REPLACE FUNCTION public.assign_order_rider(_order_id uuid, _rider_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _o public.orders; _km double precision; _fee numeric; _store_name text;
BEGIN
  SELECT o.* INTO _o FROM public.orders o JOIN public.stores s ON s.id = o.store_id
  WHERE o.id = _order_id AND s.user_id = auth.uid() FOR UPDATE OF o;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF _o.delivery_type <> 'delivery' THEN RAISE EXCEPTION 'This is a pickup order'; END IF;
  IF _o.status IN ('completed','cancelled') THEN RAISE EXCEPTION 'This order is closed'; END IF;
  IF _o.delivery_status IN ('picked_up','in_transit','delivered','confirmed') THEN RAISE EXCEPTION 'Delivery already under way'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.store_riders sr JOIN public.profiles p ON p.user_id=sr.rider_user_id WHERE sr.store_id = _o.store_id AND sr.rider_user_id = _rider_id AND sr.status = 'active' AND p.country=_o.country) THEN
    RAISE EXCEPTION 'This rider is not signed on to your shop'; END IF;
  IF NOT public.has_active_rider_subscription(_rider_id) THEN
    RAISE EXCEPTION 'This rider''s weekly subscription is not active'; END IF;
  _km := public.order_delivery_km(_order_id);
  _fee := public.delivery_fee_for(_km, _o.country);
  UPDATE public.orders SET delivery_person_id = _rider_id, delivery_status = 'assigned',
    suggested_delivery_fee = _fee, final_delivery_fee = NULL, delivery_billed_at = NULL,
    status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END
  WHERE id = _order_id;
  SELECT name INTO _store_name FROM public.stores WHERE id = _o.store_id;
  INSERT INTO public.notifications (user_id, type, channel, title, body, data)
  VALUES (_rider_id, 'delivery_assigned', 'in_app', 'New delivery assigned',
    coalesce(_store_name,'A shop') || ' assigned you a delivery. Check the destination and send your bill.', jsonb_build_object('order_id', _order_id));
  RETURN jsonb_build_object('ok', true, 'suggested_fee', _fee, 'distance_km', _km);
END $function$;

CREATE OR REPLACE FUNCTION public.enforce_cart_city()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE store_city text; store_country text; user_city text; user_country text;
BEGIN
  SELECT s.city, s.country INTO store_city, store_country FROM public.products p JOIN public.stores s ON s.id=p.store_id WHERE p.id=NEW.product_id;
  SELECT city, country INTO user_city, user_country FROM public.profiles WHERE user_id=NEW.user_id;
  IF user_country IS NULL THEN RAISE EXCEPTION 'Choose your country before adding to cart'; END IF;
  IF store_country IS DISTINCT FROM user_country THEN RAISE EXCEPTION 'This product is not available in your country'; END IF;
  IF store_country='GH' AND user_city IS NOT NULL AND store_city <> user_city THEN RAISE EXCEPTION 'Cannot add product from % to a % cart',store_city,user_city; END IF;
  RETURN NEW;
END $fn$;
CREATE OR REPLACE FUNCTION public.stamp_order_country()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $fn$
DECLARE _sc text; _city text; _bc text;
BEGIN
  IF TG_OP='UPDATE' THEN NEW.country:=OLD.country; RETURN NEW; END IF;
  SELECT country,city INTO _sc,_city FROM public.stores WHERE id=NEW.store_id;
  NEW.country:=coalesce(_sc,'GH');
  IF NEW.country='KE' THEN NEW.city:=coalesce(_city,'Kenya'); END IF;
  SELECT country INTO _bc FROM public.profiles WHERE user_id=NEW.buyer_id;
  IF _bc IS NULL THEN RAISE EXCEPTION 'Choose your country before placing an order'; END IF;
  IF _bc <> NEW.country THEN RAISE EXCEPTION 'This shop is not available in your country'; END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.stamp_order_country() FROM PUBLIC,anon,authenticated;

ALTER TABLE public.community_locations ADD COLUMN country text NOT NULL DEFAULT 'GH' CHECK (country IN ('GH','KE'));
CREATE INDEX community_locations_country_idx ON public.community_locations(country);
CREATE OR REPLACE FUNCTION public.pin_country_matches(_country text)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO 'public'
AS $fn$
 SELECT _country = COALESCE((SELECT country FROM public.profiles WHERE user_id=auth.uid()),
   CASE WHEN auth.uid() IS NULL AND (NULLIF(current_setting('request.headers',true),'')::json->>'x-shodel-country')='KE' THEN 'KE' ELSE 'GH' END);
$fn$;
CREATE OR REPLACE FUNCTION public.stamp_pin_country()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $fn$
BEGIN
 IF public.is_end_user_caller() THEN
  IF TG_OP='UPDATE' THEN NEW.country:=OLD.country;
  ELSE SELECT country INTO NEW.country FROM public.profiles WHERE user_id=auth.uid();
    IF NEW.country IS NULL THEN RAISE EXCEPTION 'Choose your country before adding a map location'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END $fn$;
CREATE TRIGGER trg_stamp_pin_country BEFORE INSERT OR UPDATE ON public.community_locations FOR EACH ROW EXECUTE FUNCTION public.stamp_pin_country();
DROP POLICY "Anyone can view non-flagged locations" ON public.community_locations;
CREATE POLICY "Anyone can view non-flagged locations" ON public.community_locations FOR SELECT TO anon,authenticated USING (public.has_role(auth.uid(),'admin') OR (NOT is_flagged AND public.pin_country_matches(country)));
DROP POLICY "Contributors and admins can update" ON public.community_locations;
CREATE POLICY "Contributors and admins can update" ON public.community_locations FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin') OR (auth.uid()=contributed_by AND public.pin_country_matches(country))) WITH CHECK (public.has_role(auth.uid(),'admin') OR (auth.uid()=contributed_by AND public.pin_country_matches(country)));

CREATE OR REPLACE FUNCTION public.validate_menu_date()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE _days smallint[]; _name text; _country text; _today date;
BEGIN
 SELECT p.menu_days,p.name,s.country INTO _days,_name,_country FROM public.products p JOIN public.stores s ON s.id=p.store_id WHERE p.id=NEW.product_id;
 IF _days IS NULL OR array_length(_days,1) IS NULL THEN NEW.menu_date:=NULL; RETURN NEW; END IF;
 _today := (now() AT TIME ZONE CASE WHEN _country='KE' THEN 'Africa/Nairobi' ELSE 'Africa/Accra' END)::date;
 IF NEW.menu_date IS NULL THEN RAISE EXCEPTION 'Choose which day you want "%"',_name; END IF;
 IF current_setting('app.scs_rpc',true) IS DISTINCT FROM 'on' AND (NEW.menu_date<_today OR NEW.menu_date>_today+6) THEN RAISE EXCEPTION '"%" can only be ordered for today or the next 6 days',_name; END IF;
 IF NOT(extract(isodow FROM NEW.menu_date)::smallint=ANY(_days)) AND current_setting('app.scs_rpc',true) IS DISTINCT FROM 'on' THEN RAISE EXCEPTION '"%" is not on the menu that day',_name; END IF;
 RETURN NEW;
END $function$;