REVOKE EXECUTE ON FUNCTION public.order_delivery_km(uuid) FROM authenticated;

CREATE OR REPLACE FUNCTION public.bill_delivery(_order_id uuid, _fee numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _o public.orders;
BEGIN
  SELECT * INTO _o FROM public.orders WHERE id = _order_id AND delivery_person_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF _o.delivery_status <> 'assigned' THEN RAISE EXCEPTION 'This delivery has already been billed'; END IF;
  IF _fee IS NULL OR _fee < 0 OR abs(_fee - coalesce(_o.suggested_delivery_fee, 12)) > 3 THEN
    RAISE EXCEPTION 'Fee must be within ₵3 of the suggested fee'; END IF;
  PERFORM set_config('app.bill_delivery', '1', true);
  UPDATE public.orders SET final_delivery_fee = round(_fee, 2), delivery_billed_at = now(), delivery_status = 'accepted'
  WHERE id = _order_id;
  PERFORM set_config('app.bill_delivery', '', true);
  INSERT INTO public.notifications (user_id, type, channel, title, body, data)
  VALUES (_o.buyer_id, 'delivery_billed', 'in_app', 'Delivery fee set',
    'Your rider''s delivery fee is GH¢' || to_char(round(_fee,2), 'FM999990.00') || ', payable in cash on delivery.', jsonb_build_object('order_id', _order_id));
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.enforce_delivery_update_columns()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
BEGIN
  IF auth.uid() IS NOT NULL
     AND auth.uid() = NEW.delivery_person_id
     AND NOT public.has_role(auth.uid(), 'admin'::app_role)
     AND auth.uid() <> COALESCE(OLD.buyer_id, '00000000-0000-0000-0000-000000000000'::uuid)
     AND NOT EXISTS (SELECT 1 FROM public.stores s WHERE s.id = OLD.store_id AND s.user_id = auth.uid())
     AND coalesce(current_setting('app.bill_delivery', true), '') <> '1'
  THEN
    IF NEW.buyer_id IS DISTINCT FROM OLD.buyer_id OR NEW.store_id IS DISTINCT FROM OLD.store_id
       OR NEW.total_amount IS DISTINCT FROM OLD.total_amount OR NEW.delivery_fee IS DISTINCT FROM OLD.delivery_fee
       OR NEW.payment_status IS DISTINCT FROM OLD.payment_status OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference
       OR NEW.status IS DISTINCT FROM OLD.status OR NEW.delivery_payout_status IS DISTINCT FROM OLD.delivery_payout_status
       OR NEW.delivery_type IS DISTINCT FROM OLD.delivery_type OR NEW.delivery_address IS DISTINCT FROM OLD.delivery_address
       OR NEW.delivery_landmark IS DISTINCT FROM OLD.delivery_landmark OR NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at
       OR NEW.notes IS DISTINCT FROM OLD.notes
       OR NEW.suggested_delivery_fee IS DISTINCT FROM OLD.suggested_delivery_fee
       OR NEW.final_delivery_fee IS DISTINCT FROM OLD.final_delivery_fee
       OR NEW.delivery_billed_at IS DISTINCT FROM OLD.delivery_billed_at
       OR NEW.delivery_person_id IS DISTINCT FROM OLD.delivery_person_id
       OR (OLD.delivery_status = 'assigned' AND NEW.delivery_status IS DISTINCT FROM OLD.delivery_status)
    THEN
      RAISE EXCEPTION 'Delivery couriers may only update delivery status fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;