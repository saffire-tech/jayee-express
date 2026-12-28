CREATE OR REPLACE FUNCTION public.current_user_country()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$
  SELECT COALESCE(
    (SELECT country FROM public.profiles WHERE user_id = auth.uid()),
    (SELECT h.c FROM (SELECT upper(COALESCE(NULLIF(current_setting('request.headers', true), '')::json->>'x-shodel-country', '')) AS c) h
      WHERE h.c IN ('GH','KE')));
$fn$;
REVOKE ALL ON FUNCTION public.current_user_country() FROM PUBLIC, anon, authenticated;