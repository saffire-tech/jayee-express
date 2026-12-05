-- Run through the Supabase migration tool. All fixture changes are rolled back.
DO $tests$
DECLARE
  _store uuid;
  _owner uuid;
  _original_type text;
  _next_type text;
  _rejected boolean := false;
BEGIN
  BEGIN
    SELECT s.id, s.user_id, s.store_type
      INTO _store, _owner, _original_type
      FROM public.stores s
     WHERE NOT EXISTS (
       SELECT 1 FROM public.user_roles r
        WHERE r.user_id = s.user_id AND r.role = 'admin'
     )
     ORDER BY s.id
     LIMIT 1;

    IF _store IS NULL THEN
      RAISE EXCEPTION 'Shop-type lock test needs a store owned by a non-admin';
    END IF;

    _next_type := CASE WHEN _original_type = 'retail' THEN 'restaurant' ELSE 'retail' END;
    PERFORM set_config(
      'request.jwt.claims',
      jsonb_build_object('sub', _owner, 'role', 'authenticated')::text,
      true
    );
    SET LOCAL ROLE authenticated;

    -- The owner's final save locks the chosen type, even if the type itself changes.
    UPDATE public.stores
       SET store_type = _next_type, store_type_locked = true
     WHERE id = _store;

    -- A later owner update cannot change the locked type.
    BEGIN
      UPDATE public.stores SET store_type = _original_type WHERE id = _store;
    EXCEPTION WHEN raise_exception THEN
      _rejected := SQLERRM LIKE 'Shop type is locked%';
    END;

    RESET ROLE;

    IF NOT _rejected THEN
      RAISE EXCEPTION 'Owner changed a locked shop type';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.stores
       WHERE id = _store AND store_type = _next_type AND store_type_locked
    ) THEN
      RAISE EXCEPTION 'Final shop-type save did not persist and lock';
    END IF;

    RAISE SQLSTATE 'ZX001' USING MESSAGE = 'Shop-type lock tests passed; discard fixture changes';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN
    RAISE NOTICE 'Shop-type lock tests passed; fixture changes rolled back';
  END;
END
$tests$;
