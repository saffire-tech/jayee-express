DO $$
DECLARE a public.payment_attempts%ROWTYPE;
BEGIN
  FOR a IN SELECT * FROM public.payment_attempts WHERE reference IN ('jxr_f1dc3a1752c24962ba86', 'jxr_20dc11bb0fd244eaa4ce') ORDER BY created_at LOOP
    IF a.kind <> 'rider_subscription' OR a.provider <> 'paystack' OR a.status <> 'success' OR a.provider_status <> 'success' OR a.amount <> 0.02 OR a.currency <> 'GHS' THEN
      RAISE EXCEPTION 'Verified rider payment does not match the recovery record';
    END IF;
    PERFORM public.finalize_rider_subscription(a.reference, 0.02);
  END LOOP;
END;
$$;