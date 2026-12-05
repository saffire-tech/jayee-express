ALTER TABLE public.delivery_subscriptions DROP CONSTRAINT delivery_subscriptions_months_check;
CREATE OR REPLACE FUNCTION public.validate_rider_subscription_duration() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (NEW.weeks IS NOT NULL AND (NEW.weeks < 1 OR NEW.months <> 0)) OR (NEW.weeks IS NULL AND NEW.months < 1) THEN
    RAISE EXCEPTION 'A rider subscription must have positive weeks or positive months';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER validate_rider_subscription_duration BEFORE INSERT OR UPDATE ON public.delivery_subscriptions FOR EACH ROW EXECUTE FUNCTION public.validate_rider_subscription_duration();

CREATE OR REPLACE FUNCTION public.finalize_rider_subscription(_reference text, _amount numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a public.payment_attempts%ROWTYPE;
  existing public.delivery_subscriptions%ROWTYPE;
  w integer;
  m integer;
  fee numeric;
  base_at timestamptz;
  expiry timestamptz;
BEGIN
  SELECT * INTO a FROM public.payment_attempts WHERE reference = _reference FOR UPDATE;
  IF NOT FOUND OR a.kind <> 'rider_subscription' THEN RAISE EXCEPTION 'Rider payment not found'; END IF;
  IF _amount IS NULL OR _amount <= 0 OR round(_amount * 100) <> round(a.amount * 100) OR a.currency <> 'GHS' THEN
    RAISE EXCEPTION 'Rider payment amount or currency does not match';
  END IF;
  -- Serialise different payments for the same rider as well as repeats of one payment.
  PERFORM pg_advisory_xact_lock(hashtextextended(a.buyer_id::text, 0));
  SELECT * INTO existing FROM public.delivery_subscriptions WHERE payment_reference = _reference LIMIT 1;
  IF FOUND THEN
    UPDATE public.payment_attempts SET status='success', provider_status='success', verified_at=now(), orders_created_at=now(), last_error=NULL WHERE id=a.id;
    RETURN jsonb_build_object('already', true, 'expires_at', existing.expires_at);
  END IF;
  IF a.payload->>'weeks' IS NOT NULL THEN
    w := (a.payload->>'weeks')::integer; m := 0;
    IF w < 1 OR w > 12 THEN RAISE EXCEPTION 'Invalid rider subscription weeks'; END IF;
    fee := a.amount / w;
  ELSE
    w := NULL; m := COALESCE((a.payload->>'months')::integer, 1);
    IF m < 1 OR m > 12 THEN RAISE EXCEPTION 'Invalid rider subscription months'; END IF;
    fee := a.amount / m;
  END IF;
  SELECT greatest(now(), COALESCE(max(expires_at), now())) INTO base_at FROM public.delivery_subscriptions WHERE user_id=a.buyer_id AND status='active';
  expiry := base_at + CASE WHEN w IS NOT NULL THEN make_interval(weeks => w) ELSE make_interval(months => m) END;
  INSERT INTO public.delivery_subscriptions(user_id, monthly_fee, months, weeks, amount_paid, starts_at, expires_at, status, payment_reference)
  VALUES(a.buyer_id, fee, m, w, a.amount, base_at, expiry, 'active', _reference);
  INSERT INTO public.notifications(user_id, type, title, body)
  VALUES(a.buyer_id, 'rider_subscription', 'Rider Subscription Active', 'Your delivery subscription is active until ' || to_char(expiry, 'Mon DD, YYYY') || '.');
  UPDATE public.payment_attempts SET status='success', provider_status='success', verified_at=now(), orders_created_at=now(), last_error=NULL WHERE id=a.id;
  RETURN jsonb_build_object('already', false, 'expires_at', expiry);
END;
$$;
REVOKE ALL ON FUNCTION public.finalize_rider_subscription(text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_rider_subscription(text, numeric) TO service_role;