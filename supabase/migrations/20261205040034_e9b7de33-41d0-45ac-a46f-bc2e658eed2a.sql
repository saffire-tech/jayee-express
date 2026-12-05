ALTER FUNCTION public.protect_store_columns() SECURITY INVOKER;
ALTER FUNCTION public.protect_profile_columns() SECURITY INVOKER;
ALTER FUNCTION public.protect_location_usage() SECURITY INVOKER;
CREATE INDEX IF NOT EXISTS location_usage_bumps_location_idx ON public.location_usage_bumps(location_id);