CREATE TABLE public.store_riders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  rider_user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'invited',
  invited_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, rider_user_id)
);
CREATE INDEX store_riders_rider_idx ON public.store_riders(rider_user_id);
GRANT SELECT ON public.store_riders TO authenticated;
GRANT ALL ON public.store_riders TO service_role;
ALTER TABLE public.store_riders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and riders read store riders" ON public.store_riders FOR SELECT TO authenticated
USING (rider_user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.user_id = auth.uid())
  OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE TRIGGER store_riders_updated BEFORE UPDATE ON public.store_riders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.orders
  ADD COLUMN suggested_delivery_fee numeric,
  ADD COLUMN final_delivery_fee numeric,
  ADD COLUMN delivery_billed_at timestamptz,
  ADD COLUMN delivery_payment_method text NOT NULL DEFAULT 'cash';

ALTER TABLE public.delivery_subscriptions ADD COLUMN weeks integer;

INSERT INTO public.platform_settings (key, value) VALUES ('rider_weekly_fee', '50')
ON CONFLICT (key) DO NOTHING;

-- Fee rule: ₵12 first km, ₵2 per additional km (rounded up)
CREATE OR REPLACE FUNCTION public.delivery_fee_for_km(_km double precision)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT (12 + 2 * GREATEST(0, CEIL(GREATEST(_km, 0)) - 1))::numeric
$$;

CREATE OR REPLACE FUNCTION public.order_delivery_km(_order_id uuid)
RETURNS double precision LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT 2 * 6371 * asin(sqrt(
    power(sin(radians((o.delivery_latitude - s.latitude) / 2)), 2)
    + cos(radians(s.latitude)) * cos(radians(o.delivery_latitude))
      * power(sin(radians((o.delivery_longitude - s.longitude) / 2)), 2)))
  FROM public.orders o JOIN public.stores s ON s.id = o.store_id
  WHERE o.id = _order_id AND o.delivery_latitude IS NOT NULL AND s.latitude IS NOT NULL
$$;

CREATE OR REPLACE FUNCTION public.has_active_rider_subscription(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.delivery_subscriptions
    WHERE user_id = _user_id AND status = 'active' AND expires_at > now());
$$;

CREATE OR REPLACE FUNCTION public.invite_rider(_store_id uuid, _contact text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _rider uuid; _store_name text; _c text := lower(trim(coalesce(_contact,'')));
BEGIN
  SELECT name INTO _store_name FROM public.stores WHERE id = _store_id AND user_id = auth.uid();
  IF _store_name IS NULL THEN RAISE EXCEPTION 'Only the shop owner can invite riders'; END IF;
  IF _c = '' THEN RAISE EXCEPTION 'Enter an email or phone number'; END IF;
  SELECT id INTO _rider FROM auth.users WHERE lower(email) = _c LIMIT 1;
  IF _rider IS NULL THEN
    SELECT user_id INTO _rider FROM public.profiles
    WHERE regexp_replace(coalesce(phone,''), '\D', '', 'g') <> ''
      AND right(regexp_replace(phone, '\D', '', 'g'), 9) = right(regexp_replace(_c, '\D', '', 'g'), 9)
    LIMIT 1;
  END IF;
  IF _rider IS NULL THEN RAISE EXCEPTION 'No account found with that email or phone. Ask the rider to sign up first.'; END IF;
  IF _rider = auth.uid() THEN RAISE EXCEPTION 'You cannot invite yourself'; END IF;
  INSERT INTO public.store_riders (store_id, rider_user_id, status, invited_by)
  VALUES (_store_id, _rider, 'invited', auth.uid())
  ON CONFLICT (store_id, rider_user_id) DO UPDATE SET status = CASE WHEN store_riders.status = 'active' THEN 'active' ELSE 'invited' END;
  INSERT INTO public.notifications (user_id, type, channel, title, body, data)
  VALUES (_rider, 'rider_invite', 'in_app', 'Delivery rider invite', _store_name || ' invited you to deliver for them.', jsonb_build_object('store_id', _store_id));
  RETURN jsonb_build_object('ok', true, 'rider_user_id', _rider);
END $$;

CREATE OR REPLACE FUNCTION public.respond_rider_invite(_id uuid, _accept boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _row public.store_riders;
BEGIN
  SELECT * INTO _row FROM public.store_riders WHERE id = _id AND rider_user_id = auth.uid() AND status = 'invited';
  IF NOT FOUND THEN RAISE EXCEPTION 'Invite not found'; END IF;
  UPDATE public.store_riders SET status = CASE WHEN _accept THEN 'active' ELSE 'declined' END WHERE id = _id;
  IF _accept THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (auth.uid(), 'delivery') ON CONFLICT DO NOTHING;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.remove_store_rider(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.store_riders r SET status = 'removed'
  WHERE r.id = _id AND (r.rider_user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.stores s WHERE s.id = r.store_id AND s.user_id = auth.uid()));
  IF NOT FOUND THEN RAISE EXCEPTION 'Rider not found'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.list_store_riders(_store_id uuid)
RETURNS TABLE(id uuid, rider_user_id uuid, status text, full_name text, phone text, subscription_active boolean, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.stores s WHERE s.id = _store_id AND s.user_id = auth.uid()) THEN RETURN; END IF;
  RETURN QUERY SELECT r.id, r.rider_user_id, r.status, p.full_name, p.phone,
    public.has_active_rider_subscription(r.rider_user_id), r.created_at
  FROM public.store_riders r LEFT JOIN public.profiles p ON p.user_id = r.rider_user_id
  WHERE r.store_id = _store_id AND r.status IN ('invited','active')
  ORDER BY r.status, r.created_at DESC;
END $$;

CREATE OR REPLACE FUNCTION public.assign_order_rider(_order_id uuid, _rider_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _o public.orders; _km double precision; _fee numeric; _store_name text;
BEGIN
  SELECT o.* INTO _o FROM public.orders o JOIN public.stores s ON s.id = o.store_id
  WHERE o.id = _order_id AND s.user_id = auth.uid() FOR UPDATE OF o;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF _o.delivery_type <> 'delivery' THEN RAISE EXCEPTION 'This is a pickup order'; END IF;
  IF _o.status IN ('completed','cancelled') THEN RAISE EXCEPTION 'This order is closed'; END IF;
  IF _o.delivery_status IN ('picked_up','in_transit','delivered','confirmed') THEN RAISE EXCEPTION 'Delivery already under way'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.store_riders WHERE store_id = _o.store_id AND rider_user_id = _rider_id AND status = 'active') THEN
    RAISE EXCEPTION 'This rider is not signed on to your shop'; END IF;
  IF NOT public.has_active_rider_subscription(_rider_id) THEN
    RAISE EXCEPTION 'This rider''s weekly subscription is not active'; END IF;
  _km := public.order_delivery_km(_order_id);
  _fee := CASE WHEN _km IS NULL THEN 12 ELSE public.delivery_fee_for_km(_km) END;
  UPDATE public.orders SET delivery_person_id = _rider_id, delivery_status = 'assigned',
    suggested_delivery_fee = _fee, final_delivery_fee = NULL, delivery_billed_at = NULL,
    status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END
  WHERE id = _order_id;
  SELECT name INTO _store_name FROM public.stores WHERE id = _o.store_id;
  INSERT INTO public.notifications (user_id, type, channel, title, body, data)
  VALUES (_rider_id, 'delivery_assigned', 'in_app', 'New delivery assigned',
    coalesce(_store_name,'A shop') || ' assigned you a delivery. Check the destination and send your bill.', jsonb_build_object('order_id', _order_id));
  RETURN jsonb_build_object('ok', true, 'suggested_fee', _fee, 'distance_km', _km);
END $$;

CREATE OR REPLACE FUNCTION public.bill_delivery(_order_id uuid, _fee numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _o public.orders;
BEGIN
  SELECT * INTO _o FROM public.orders WHERE id = _order_id AND delivery_person_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF _o.delivery_status <> 'assigned' THEN RAISE EXCEPTION 'This delivery has already been billed'; END IF;
  IF _fee IS NULL OR _fee < 0 OR abs(_fee - coalesce(_o.suggested_delivery_fee, 12)) > 3 THEN
    RAISE EXCEPTION 'Fee must be within ₵3 of the suggested fee'; END IF;
  UPDATE public.orders SET final_delivery_fee = round(_fee, 2), delivery_billed_at = now(), delivery_status = 'accepted'
  WHERE id = _order_id;
  INSERT INTO public.notifications (user_id, type, channel, title, body, data)
  VALUES (_o.buyer_id, 'delivery_billed', 'in_app', 'Delivery fee set',
    'Your rider''s delivery fee is GH¢' || to_char(round(_fee,2), 'FM999990.00') || ', payable in cash on delivery.', jsonb_build_object('order_id', _order_id));
  RETURN jsonb_build_object('ok', true);
END $$;

REVOKE EXECUTE ON FUNCTION public.invite_rider(uuid, text), public.respond_rider_invite(uuid, boolean), public.remove_store_rider(uuid),
  public.list_store_riders(uuid), public.assign_order_rider(uuid, uuid), public.bill_delivery(uuid, numeric), public.order_delivery_km(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.invite_rider(uuid, text), public.respond_rider_invite(uuid, boolean), public.remove_store_rider(uuid),
  public.list_store_riders(uuid), public.assign_order_rider(uuid, uuid), public.bill_delivery(uuid, numeric), public.order_delivery_km(uuid) TO authenticated, service_role;

-- Riders only see/act on orders assigned to them
DROP POLICY IF EXISTS "Delivery persons can accept delivery orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery persons can view delivery orders" ON public.orders;
CREATE POLICY "Assigned riders can view their orders" ON public.orders FOR SELECT TO authenticated USING (delivery_person_id = auth.uid());

-- Riders may not change fee fields directly (only via bill_delivery)
CREATE OR REPLACE FUNCTION public.enforce_delivery_update_columns()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
BEGIN
  IF auth.uid() IS NOT NULL
     AND auth.uid() = NEW.delivery_person_id
     AND NOT public.has_role(auth.uid(), 'admin'::app_role)
     AND auth.uid() <> COALESCE(OLD.buyer_id, '00000000-0000-0000-0000-000000000000'::uuid)
     AND NOT EXISTS (SELECT 1 FROM public.stores s WHERE s.id = OLD.store_id AND s.user_id = auth.uid())
     AND current_setting('role', true) IS DISTINCT FROM 'postgres'
     AND pg_trigger_depth() <= 1
     AND NOT (OLD.delivery_status = 'assigned' AND NEW.delivery_status = 'accepted' AND NEW.delivery_billed_at IS NOT NULL AND OLD.delivery_billed_at IS NULL)
  THEN
    IF NEW.buyer_id IS DISTINCT FROM OLD.buyer_id OR NEW.store_id IS DISTINCT FROM OLD.store_id
       OR NEW.total_amount IS DISTINCT FROM OLD.total_amount OR NEW.delivery_fee IS DISTINCT FROM OLD.delivery_fee
       OR NEW.payment_status IS DISTINCT FROM OLD.payment_status OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference
       OR NEW.status IS DISTINCT FROM OLD.status OR NEW.delivery_payout_status IS DISTINCT FROM OLD.delivery_payout_status
       OR NEW.delivery_type IS DISTINCT FROM OLD.delivery_type OR NEW.delivery_address IS DISTINCT FROM OLD.delivery_address
       OR NEW.delivery_landmark IS DISTINCT FROM OLD.delivery_landmark OR NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at
       OR NEW.notes IS DISTINCT FROM OLD.notes
       OR NEW.suggested_delivery_fee IS DISTINCT FROM OLD.suggested_delivery_fee
       OR NEW.final_delivery_fee IS DISTINCT FROM OLD.final_delivery_fee
       OR NEW.delivery_billed_at IS DISTINCT FROM OLD.delivery_billed_at
       OR NEW.delivery_person_id IS DISTINCT FROM OLD.delivery_person_id
       OR (OLD.delivery_status = 'assigned' AND NEW.delivery_status IS DISTINCT FROM OLD.delivery_status)
    THEN
      RAISE EXCEPTION 'Delivery couriers may only update delivery status fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;