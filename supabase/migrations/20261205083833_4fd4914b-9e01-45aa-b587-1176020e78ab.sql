ALTER TABLE public.stores
  ADD COLUMN store_type_locked boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.stores.store_type_locked IS 'Set on the owner''s final shop-type save; once true, only admins or trusted server code can change the type.';

CREATE OR REPLACE FUNCTION public.protect_store_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_end_user_caller() OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_verified := false;
    NEW.is_featured := false;
    NEW.is_suspended := false;
    NEW.subscription_expires_at := NULL;
    NEW.current_plan_id := NULL;
    NEW.monthly_fee := NULL;
    NEW.total_views := 0;
    NEW.total_sales := 0;
    NEW.product_limit := 0;
    -- The automatic retail default is not an owner's final choice.
    NEW.store_type_locked := false;
  ELSE
    NEW.user_id := OLD.user_id;
    NEW.is_verified := OLD.is_verified;
    NEW.is_featured := OLD.is_featured;
    NEW.is_suspended := OLD.is_suspended;
    NEW.subscription_expires_at := OLD.subscription_expires_at;
    NEW.current_plan_id := OLD.current_plan_id;
    NEW.monthly_fee := OLD.monthly_fee;
    NEW.product_limit := OLD.product_limit;
    NEW.total_views := OLD.total_views;
    NEW.total_sales := OLD.total_sales;

    IF OLD.store_type_locked THEN
      IF NEW.store_type IS DISTINCT FROM OLD.store_type THEN
        RAISE EXCEPTION 'Shop type is locked and cannot be changed';
      END IF;
      NEW.store_type_locked := true;
    ELSIF NEW.store_type IS DISTINCT FROM OLD.store_type OR NEW.store_type_locked THEN
      -- Saving the same current type with store_type_locked=true also locks it.
      NEW.store_type_locked := true;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.protect_store_columns() FROM PUBLIC, anon, authenticated;