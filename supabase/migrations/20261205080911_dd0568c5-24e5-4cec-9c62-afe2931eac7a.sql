
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS store_type text NOT NULL DEFAULT 'retail';
ALTER TABLE public.stores ADD CONSTRAINT stores_store_type_chk CHECK (store_type IN ('retail','restaurant','service'));
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS menu_days smallint[];
ALTER TABLE public.cart_items ADD COLUMN IF NOT EXISTS menu_date date;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS menu_date date;

CREATE OR REPLACE FUNCTION public.validate_menu_date() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _days smallint[]; _name text;
BEGIN
  SELECT menu_days, name INTO _days, _name FROM public.products WHERE id = NEW.product_id;
  IF _days IS NULL OR array_length(_days,1) IS NULL THEN
    NEW.menu_date := NULL; RETURN NEW;
  END IF;
  IF NEW.menu_date IS NULL THEN RAISE EXCEPTION 'Choose which day you want "%"', _name; END IF;
  IF NEW.menu_date < current_date OR NEW.menu_date > current_date + 6 THEN
    RAISE EXCEPTION '"%" can only be ordered for today or the next 6 days', _name;
  END IF;
  IF NOT (extract(isodow from NEW.menu_date)::smallint = ANY(_days)) THEN
    RAISE EXCEPTION '"%" is not on the menu that day', _name;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_cart_menu_date BEFORE INSERT OR UPDATE ON public.cart_items FOR EACH ROW EXECUTE FUNCTION public.validate_menu_date();
CREATE TRIGGER trg_order_item_menu_date BEFORE INSERT ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.validate_menu_date();

DO $do$
DECLARE d text; n text;
BEGIN
  d := pg_get_functiondef('public.create_direct_orders(jsonb,jsonb)'::regprocedure);
  n := replace(d, 'INSERT INTO public.order_items (order_id, product_id, quantity, price, variant_id, color, size, material)',
                  'INSERT INTO public.order_items (order_id, product_id, quantity, price, variant_id, color, size, material, menu_date)');
  n := replace(n, '_v.id, _v.color, _v.size, _v.material);', '_v.id, _v.color, _v.size, _v.material, NULLIF(_item->>''menu_date'','''')::date);');
  IF n = d OR position('menu_date''' in n) = 0 THEN RAISE EXCEPTION 'create_direct_orders patch failed'; END IF;
  EXECUTE n;
  d := pg_get_functiondef('public.finalize_order_payment(text,numeric)'::regprocedure);
  n := replace(d, 'INSERT INTO public.order_items (order_id, product_id, quantity, price, variant_id, color, size, material)',
                  'INSERT INTO public.order_items (order_id, product_id, quantity, price, variant_id, color, size, material, menu_date)');
  n := replace(n, '_variant_id, _variant_color, _variant_size, _variant_material);', '_variant_id, _variant_color, _variant_size, _variant_material, NULLIF(_item->>''menu_date'','''')::date);');
  IF n = d OR position('menu_date''' in n) = 0 THEN RAISE EXCEPTION 'finalize_order_payment patch failed'; END IF;
  EXECUTE n;
END $do$;

-- Services
CREATE TABLE public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  image_url text,
  price numeric NOT NULL DEFAULT 0 CHECK (price >= 0),
  duration_min integer NOT NULL DEFAULT 30 CHECK (duration_min BETWEEN 5 AND 600),
  deposit numeric NOT NULL DEFAULT 0 CHECK (deposit >= 0),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX services_store_id_idx ON public.services(store_id);
GRANT SELECT ON public.services TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT ALL ON public.services TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View services of visible shops" ON public.services FOR SELECT TO anon, authenticated
  USING (is_active AND public.store_visible_to_caller(store_id));
CREATE POLICY "Owners view own services" ON public.services FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.user_id = auth.uid()));
CREATE POLICY "Owners manage own services" ON public.services FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.user_id = auth.uid()));
CREATE TRIGGER trg_services_updated BEFORE UPDATE ON public.services FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.service_settings (
  store_id uuid PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
  queue_enabled boolean NOT NULL DEFAULT true,
  slots_enabled boolean NOT NULL DEFAULT false,
  open_time time NOT NULL DEFAULT '08:00',
  close_time time NOT NULL DEFAULT '20:00',
  open_days smallint[] NOT NULL DEFAULT '{1,2,3,4,5,6}',
  slot_capacity integer NOT NULL DEFAULT 1 CHECK (slot_capacity BETWEEN 1 AND 20),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.service_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_settings TO authenticated;
GRANT ALL ON public.service_settings TO service_role;
ALTER TABLE public.service_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View settings of visible shops" ON public.service_settings FOR SELECT TO anon, authenticated
  USING (public.store_visible_to_caller(store_id));
CREATE POLICY "Owners manage own settings" ON public.service_settings FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.user_id = auth.uid()));
CREATE TRIGGER trg_service_settings_updated BEFORE UPDATE ON public.service_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id),
  customer_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('queue','slot')),
  booking_date date NOT NULL,
  slot_start time,
  queue_number integer,
  sort_at timestamptz,
  status text NOT NULL DEFAULT 'pending_deposit' CHECK (status IN ('pending_deposit','waiting','called','served','no_show','cancelled')),
  price numeric NOT NULL DEFAULT 0,
  deposit_amount numeric NOT NULL DEFAULT 0,
  payment_reference text,
  confirmed_at timestamptz,
  called_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bookings_store_date_idx ON public.bookings(store_id, booking_date, status);
CREATE INDEX bookings_customer_idx ON public.bookings(customer_id, created_at DESC);
CREATE INDEX bookings_service_idx ON public.bookings(service_id);
CREATE UNIQUE INDEX bookings_payment_ref_uq ON public.bookings(payment_reference) WHERE payment_reference IS NOT NULL;
GRANT SELECT ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customers view own bookings" ON public.bookings FOR SELECT TO authenticated USING (customer_id = auth.uid());
CREATE POLICY "Owners view shop bookings" ON public.bookings FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.user_id = auth.uid()));
CREATE TRIGGER trg_bookings_updated BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;

-- Book (creates a place waiting for its deposit)
CREATE OR REPLACE FUNCTION public.create_booking(_service_id uuid, _kind text, _date date, _slot_start time DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _svc public.services%ROWTYPE; _st public.service_settings%ROWTYPE;
  _store record; _taken int; _id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Please sign in to book'; END IF;
  SELECT * INTO _svc FROM public.services WHERE id = _service_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'This service is not available'; END IF;
  SELECT id, user_id, store_type INTO _store FROM public.stores WHERE id = _svc.store_id;
  IF _store.store_type <> 'service' OR NOT public.store_visible_to_caller(_store.id) THEN RAISE EXCEPTION 'This shop is not taking bookings'; END IF;
  IF _store.user_id = _uid THEN RAISE EXCEPTION 'You cannot book your own shop'; END IF;
  SELECT * INTO _st FROM public.service_settings WHERE store_id = _store.id;
  IF NOT FOUND THEN RAISE EXCEPTION 'This shop has not opened bookings yet'; END IF;
  IF _date IS NULL OR _date < current_date OR _date > current_date + 6 THEN RAISE EXCEPTION 'Pick a day within the next week'; END IF;
  IF NOT (extract(isodow from _date)::smallint = ANY(_st.open_days)) THEN RAISE EXCEPTION 'The shop is closed that day'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(_store.id::text || _date::text));

  -- forget unpaid places older than 15 minutes
  UPDATE public.bookings SET status = 'cancelled', finished_at = now()
   WHERE store_id = _store.id AND status = 'pending_deposit' AND created_at < now() - interval '15 minutes';

  IF EXISTS (SELECT 1 FROM public.bookings WHERE customer_id = _uid AND store_id = _store.id AND booking_date = _date
             AND status IN ('waiting','called')) THEN
    RAISE EXCEPTION 'You already have a booking at this shop that day';
  END IF;

  IF _kind = 'queue' THEN
    IF NOT _st.queue_enabled THEN RAISE EXCEPTION 'This shop does not run a live queue'; END IF;
    IF _date <> current_date THEN RAISE EXCEPTION 'You can only join today''s queue'; END IF;
    IF (now() AT TIME ZONE 'Africa/Accra')::time >= _st.close_time THEN RAISE EXCEPTION 'The shop has closed for today'; END IF;
    _slot_start := NULL;
  ELSIF _kind = 'slot' THEN
    IF NOT _st.slots_enabled THEN RAISE EXCEPTION 'This shop does not take time bookings'; END IF;
    IF _slot_start IS NULL OR _slot_start < _st.open_time OR _slot_start + make_interval(mins => _svc.duration_min) > _st.close_time THEN
      RAISE EXCEPTION 'Pick a time within opening hours';
    END IF;
    IF _date = current_date AND _slot_start <= (now() AT TIME ZONE 'Africa/Accra')::time THEN RAISE EXCEPTION 'That time has passed'; END IF;
    SELECT count(*) INTO _taken FROM public.bookings
     WHERE store_id = _store.id AND booking_date = _date AND kind = 'slot' AND slot_start = _slot_start
       AND status IN ('pending_deposit','waiting','called','served');
    IF _taken >= _st.slot_capacity THEN RAISE EXCEPTION 'That time was just taken. Please pick another'; END IF;
  ELSE
    RAISE EXCEPTION 'Invalid booking type';
  END IF;

  INSERT INTO public.bookings (store_id, service_id, customer_id, kind, booking_date, slot_start, price, deposit_amount)
  VALUES (_store.id, _svc.id, _uid, _kind, _date, _slot_start, _svc.price, _svc.deposit)
  RETURNING id INTO _id;

  IF _svc.deposit <= 0 THEN
    PERFORM public.confirm_booking(_id, NULL, 0);
  END IF;
  RETURN jsonb_build_object('booking_id', _id, 'deposit', _svc.deposit);
END $$;

-- Confirm once the deposit is paid (service role / internal only)
CREATE OR REPLACE FUNCTION public.confirm_booking(_booking_id uuid, _reference text, _amount numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _b public.bookings%ROWTYPE; _owner uuid; _num int; _svc text;
BEGIN
  SELECT * INTO _b FROM public.bookings WHERE id = _booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF _b.status <> 'pending_deposit' THEN RETURN jsonb_build_object('already', true); END IF;
  IF COALESCE(_amount,0) + 0.001 < _b.deposit_amount THEN RAISE EXCEPTION 'Deposit amount mismatch'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(_b.store_id::text || _b.booking_date::text));
  SELECT COALESCE(max(queue_number),0) + 1 INTO _num FROM public.bookings
   WHERE store_id = _b.store_id AND booking_date = _b.booking_date AND queue_number IS NOT NULL;
  UPDATE public.bookings SET status = 'waiting', confirmed_at = now(), queue_number = _num,
    payment_reference = _reference,
    sort_at = CASE WHEN kind = 'slot' THEN (booking_date + slot_start) AT TIME ZONE 'Africa/Accra' ELSE now() END
   WHERE id = _b.id;
  SELECT s.user_id INTO _owner FROM public.stores s WHERE s.id = _b.store_id;
  SELECT name INTO _svc FROM public.services WHERE id = _b.service_id;
  IF _b.deposit_amount > 0 THEN
    PERFORM public.update_wallet_balance(_owner, _b.deposit_amount, 'credit', 'Booking deposit — ' || _svc, _b.id);
  END IF;
  INSERT INTO public.notifications (user_id, type, channel, title, body, data) VALUES
   (_owner, 'booking', 'in_app', 'New booking', 'Booking #' || _num || ' for ' || _svc ||
      CASE WHEN _b.kind = 'slot' THEN ' at ' || to_char(_b.slot_start,'HH24:MI') || ' on ' || to_char(_b.booking_date,'Dy DD Mon') ELSE ' joined today''s queue' END,
      jsonb_build_object('booking_id', _b.id, 'url', '/seller/bookings')),
   (_b.customer_id, 'booking', 'in_app', 'Booking confirmed', 'Your number is ' || _num || '. We''ll tell you when it''s time to leave.',
      jsonb_build_object('booking_id', _b.id, 'url', '/bookings'));
  RETURN jsonb_build_object('ok', true, 'queue_number', _num);
END $$;
REVOKE EXECUTE ON FUNCTION public.confirm_booking(uuid, text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_booking(uuid, text, numeric) TO service_role;

-- Position in the line
CREATE OR REPLACE FUNCTION public.booking_position(_booking_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _b public.bookings%ROWTYPE; _ahead int; _serving int;
BEGIN
  SELECT * INTO _b FROM public.bookings WHERE id = _booking_id;
  IF NOT FOUND OR (_b.customer_id <> auth.uid() AND NOT EXISTS (SELECT 1 FROM public.stores s WHERE s.id = _b.store_id AND s.user_id = auth.uid())) THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;
  SELECT count(*) INTO _ahead FROM public.bookings
   WHERE store_id = _b.store_id AND booking_date = _b.booking_date AND status = 'waiting' AND sort_at < _b.sort_at;
  SELECT queue_number INTO _serving FROM public.bookings
   WHERE store_id = _b.store_id AND booking_date = _b.booking_date AND status IN ('called','served')
   ORDER BY called_at DESC NULLS LAST LIMIT 1;
  RETURN jsonb_build_object('status', _b.status, 'queue_number', _b.queue_number,
    'ahead', CASE WHEN _b.status = 'waiting' THEN _ahead ELSE 0 END, 'now_serving', _serving);
END $$;
REVOKE EXECUTE ON FUNCTION public.booking_position(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.booking_position(uuid) TO authenticated, service_role;

-- Owner: call next; returns who to notify
CREATE OR REPLACE FUNCTION public.call_next_booking(_store_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _next public.bookings%ROWTYPE; _notify jsonb := '[]'::jsonb; _r record; _i int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.stores WHERE id = _store_id AND user_id = auth.uid()) THEN RAISE EXCEPTION 'Not your shop'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(_store_id::text || current_date::text));
  SELECT * INTO _next FROM public.bookings WHERE store_id = _store_id AND booking_date = current_date AND status = 'waiting'
   ORDER BY sort_at LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('called', NULL, 'notify', _notify); END IF;
  UPDATE public.bookings SET status = 'called', called_at = now() WHERE id = _next.id;
  INSERT INTO public.notifications (user_id, type, channel, title, body, data)
  VALUES (_next.customer_id, 'booking', 'in_app', 'It''s your turn', 'Number ' || _next.queue_number || ', please come in now.',
          jsonb_build_object('booking_id', _next.id, 'url', '/bookings'));
  _notify := _notify || jsonb_build_object('booking_id', _next.id, 'customer_id', _next.customer_id);
  FOR _r IN SELECT * FROM public.bookings WHERE store_id = _store_id AND booking_date = current_date AND status = 'waiting'
            ORDER BY sort_at LIMIT 2 LOOP
    _i := _i + 1;
    INSERT INTO public.notifications (user_id, type, channel, title, body, data)
    VALUES (_r.customer_id, 'booking', 'in_app', 'Time to leave',
      CASE WHEN _i = 1 THEN 'You''re next! Head to the shop now.' ELSE 'Only 1 person is ahead of you. Time to leave.' END,
      jsonb_build_object('booking_id', _r.id, 'url', '/bookings'));
    _notify := _notify || jsonb_build_object('booking_id', _r.id, 'customer_id', _r.customer_id);
  END LOOP;
  RETURN jsonb_build_object('called', _next.id, 'notify', _notify);
END $$;
REVOKE EXECUTE ON FUNCTION public.call_next_booking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.call_next_booking(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_booking(_booking_id uuid, _status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _b public.bookings%ROWTYPE;
BEGIN
  IF _status NOT IN ('served','no_show') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  SELECT * INTO _b FROM public.bookings WHERE id = _booking_id FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.stores WHERE id = _b.store_id AND user_id = auth.uid()) THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF _b.status NOT IN ('waiting','called') THEN RAISE EXCEPTION 'This booking is already closed'; END IF;
  UPDATE public.bookings SET status = _status, finished_at = now(), called_at = COALESCE(called_at, now()) WHERE id = _b.id;
END $$;
REVOKE EXECUTE ON FUNCTION public.mark_booking(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_booking(uuid, text) TO authenticated;

-- Customer cancel: deposit is never refunded
CREATE OR REPLACE FUNCTION public.cancel_my_booking(_booking_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.bookings SET status = 'cancelled', finished_at = now()
   WHERE id = _booking_id AND customer_id = auth.uid() AND status IN ('pending_deposit','waiting','called');
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found or already closed'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.cancel_my_booking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_my_booking(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.create_booking(uuid, text, date, time) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking(uuid, text, date, time) TO authenticated;

-- Slots already taken (no customer details)
CREATE OR REPLACE FUNCTION public.taken_slots(_store_id uuid, _date date)
RETURNS TABLE(slot_start time, taken int) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.slot_start, count(*)::int FROM public.bookings b
   WHERE b.store_id = _store_id AND b.booking_date = _date AND b.kind = 'slot'
     AND (b.status IN ('waiting','called','served') OR (b.status = 'pending_deposit' AND b.created_at > now() - interval '15 minutes'))
     AND public.store_visible_to_caller(_store_id)
   GROUP BY b.slot_start
$$;
GRANT EXECUTE ON FUNCTION public.taken_slots(uuid, date) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.queue_length(_store_id uuid)
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN public.store_visible_to_caller(_store_id) THEN
    (SELECT count(*)::int FROM public.bookings WHERE store_id = _store_id AND booking_date = current_date AND status = 'waiting') END
$$;
GRANT EXECUTE ON FUNCTION public.queue_length(uuid) TO anon, authenticated;
