BEGIN;
DO $$
DECLARE
  u uuid;
  r text := 'rider-regression-' || gen_random_uuid();
  s public.delivery_subscriptions%ROWTYPE;
  result jsonb;
BEGIN
  SELECT buyer_id INTO u FROM public.payment_attempts WHERE kind='rider_subscription' LIMIT 1;
  IF u IS NULL THEN RAISE EXCEPTION 'Rider fixture required'; END IF;
  INSERT INTO public.payment_attempts(reference, buyer_id, amount, currency, payload, kind, status, provider)
  VALUES(r, u, 0.02, 'GHS', '{"weeks":1,"weekly_fee":0.02}', 'rider_subscription', 'initialized', 'paystack');
  BEGIN
    PERFORM public.finalize_rider_subscription(r, 0.01);
    RAISE EXCEPTION 'Incorrect amount was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Rider payment amount or currency does not match' THEN RAISE; END IF;
  END;
  IF EXISTS(SELECT 1 FROM public.delivery_subscriptions WHERE payment_reference=r) THEN RAISE EXCEPTION 'Incorrect payment granted access'; END IF;
  result := public.finalize_rider_subscription(r, 0.02);
  SELECT * INTO STRICT s FROM public.delivery_subscriptions WHERE payment_reference=r;
  IF s.amount_paid <> 0.02 OR s.weeks <> 1 OR s.months <> 0 OR s.status <> 'active' THEN RAISE EXCEPTION 'Weekly test payment did not activate'; END IF;
  IF s.expires_at - s.starts_at <> interval '7 days' THEN RAISE EXCEPTION 'One week must grant seven days'; END IF;
  IF NOT public.has_active_rider_subscription(u) THEN RAISE EXCEPTION 'Rider access check remains inactive'; END IF;
  result := public.finalize_rider_subscription(r, 0.02);
  IF (result->>'already')::boolean IS DISTINCT FROM true OR (SELECT count(*) FROM public.delivery_subscriptions WHERE payment_reference=r) <> 1 THEN RAISE EXCEPTION 'Repeat payment duplicated access'; END IF;
  IF (SELECT expires_at FROM public.delivery_subscriptions WHERE payment_reference=r) <> s.expires_at THEN RAISE EXCEPTION 'Repeat payment extended access'; END IF;
  IF has_function_privilege('authenticated', 'public.finalize_rider_subscription(text,numeric)', 'EXECUTE') OR has_function_privilege('anon', 'public.finalize_rider_subscription(text,numeric)', 'EXECUTE') THEN RAISE EXCEPTION 'End users can grant paid access'; END IF;
END;
$$;
ROLLBACK;