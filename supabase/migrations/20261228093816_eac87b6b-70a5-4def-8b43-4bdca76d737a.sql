CREATE OR REPLACE FUNCTION public.stamp_store_country()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $fn$
DECLARE _c text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF public.is_end_user_caller() THEN NEW.country := OLD.country; END IF;
  ELSE
    IF public.is_end_user_caller() THEN
      SELECT country INTO _c FROM public.profiles WHERE user_id = auth.uid();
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

REVOKE ALL ON FUNCTION public.current_user_country() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delivery_adjust_limit(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delivery_fee_for(double precision, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.kenya_no_deposit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.stamp_order_country() FROM PUBLIC, anon, authenticated;