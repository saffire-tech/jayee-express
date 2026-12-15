CREATE OR REPLACE FUNCTION public.prevent_completed_order_status_change()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF OLD.status = 'cancelled' AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'Cancelled orders are locked and cannot be edited';
  END IF;
  IF OLD.status = 'completed' AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Completed orders are locked and cannot change status';
  END IF;
  IF OLD.status = 'confirmed' AND NEW.status IN ('cancelled','pending') THEN
    RAISE EXCEPTION 'Confirmed orders cannot be cancelled';
  END IF;
  RETURN NEW;
END; $function$;
DROP TRIGGER IF EXISTS prevent_completed_order_status_change ON public.orders;
CREATE TRIGGER prevent_completed_order_status_change BEFORE UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.prevent_completed_order_status_change();