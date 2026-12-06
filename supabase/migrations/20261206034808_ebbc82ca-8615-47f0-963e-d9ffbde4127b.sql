-- Admin save and rider read checks; all price changes roll back.
DO $tests$
DECLARE
  _admin uuid;
  _rider uuid;
  _count integer;
  _value text;
BEGIN
  BEGIN
    SELECT user_id INTO _admin FROM public.user_roles WHERE role = 'admin' LIMIT 1;
    -- Simulate a non-admin authenticated caller without creating an account.
    _rider := gen_random_uuid();
    IF _admin IS NULL OR _rider IS NULL THEN
      RAISE EXCEPTION 'Fee tests need an admin and a non-admin rider';
    END IF;
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', _admin, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    UPDATE public.platform_settings SET value = '0.02' WHERE key = 'rider_weekly_fee';
    GET DIAGNOSTICS _count = ROW_COUNT;
    IF _count <> 1 THEN RAISE EXCEPTION 'Admin could not save GH¢0.02'; END IF;
    SELECT value INTO _value FROM public.platform_settings WHERE key = 'rider_weekly_fee';
    IF _value IS DISTINCT FROM '0.02' THEN RAISE EXCEPTION 'Saved test fee did not read back'; END IF;
    UPDATE public.platform_settings SET value = '50.00' WHERE key = 'rider_weekly_fee';
    RESET ROLE;

    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', _rider, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    SELECT value INTO _value FROM public.platform_settings WHERE key = 'rider_weekly_fee';
    IF _value IS DISTINCT FROM '50.00' THEN RAISE EXCEPTION 'Rider cannot read the updated fee'; END IF;
    UPDATE public.platform_settings SET value = '0.01' WHERE key = 'rider_weekly_fee';
    GET DIAGNOSTICS _count = ROW_COUNT;
    IF _count <> 0 THEN RAISE EXCEPTION 'Rider changed the subscription fee'; END IF;
    RESET ROLE;
    RAISE SQLSTATE 'ZX001' USING MESSAGE = 'Fee tests passed; discard price changes';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN
    RAISE NOTICE 'Rider weekly fee checks passed; price changes rolled back';
  END;
END
$tests$;