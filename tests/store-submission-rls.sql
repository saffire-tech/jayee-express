-- Run through the Supabase migration tool. Fixture writes are rolled back.
DO $tests$
DECLARE _owner uuid; _other uuid; _store uuid; _rejected bool := false;
BEGIN
  BEGIN
    SELECT u.id INTO _owner
    FROM auth.users u
    WHERE NOT EXISTS (SELECT 1 FROM public.stores s WHERE s.user_id = u.id)
      AND NOT public.has_role(u.id, 'admin')
    ORDER BY u.created_at
    LIMIT 1;
    SELECT u.id INTO _other
    FROM auth.users u
    WHERE u.id <> _owner
      AND NOT EXISTS (SELECT 1 FROM public.stores s WHERE s.user_id = u.id)
      AND NOT public.has_role(u.id, 'admin')
    ORDER BY u.created_at
    LIMIT 1;
    IF _owner IS NULL OR _other IS NULL THEN
      RAISE EXCEPTION 'Store submission test needs two non-admin users without stores';
    END IF;

    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', _owner, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.stores(user_id, name, city)
    VALUES (_owner, 'Store submission RLS test (rolled back)', 'Tamale')
    RETURNING id INTO _store;
    RESET ROLE;

    SET LOCAL ROLE authenticated;
    BEGIN
      INSERT INTO public.stores(user_id, name, city)
      VALUES (_other, 'Forged store submission test (rolled back)', 'Tamale');
    EXCEPTION WHEN insufficient_privilege THEN
      _rejected := true;
    END;
    RESET ROLE;
    IF NOT _rejected THEN RAISE EXCEPTION 'A user submitted a store for another user'; END IF;
    RAISE SQLSTATE 'ZX001' USING MESSAGE = 'store submission RLS tests passed';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN
    RAISE NOTICE 'Store submission RLS tests passed; fixture changes rolled back';
  END;
END $tests$;
