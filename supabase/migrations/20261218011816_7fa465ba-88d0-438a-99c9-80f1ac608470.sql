REVOKE EXECUTE ON FUNCTION public.queue_scs_pickup(),public.scs_cart_guard(),public.scs_order_guard(),public.protect_scs_fields() FROM PUBLIC,anon,authenticated;
CREATE POLICY "No customer access to SCS counters" ON public.scs_daily_counters FOR ALL TO authenticated USING(false) WITH CHECK(false);
CREATE POLICY "No customer access to pickup delivery records" ON public.scs_pickup_events FOR ALL TO authenticated USING(false) WITH CHECK(false);
CREATE OR REPLACE FUNCTION public.release_scs_selection(_request_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM 1 FROM public.scs_requests WHERE id=_request_id AND buyer_id=auth.uid() AND status='reserved' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Selection unavailable'; END IF;
 IF EXISTS(SELECT 1 FROM public.payment_attempts WHERE payload->>'request_id'=_request_id::text) THEN RAISE EXCEPTION 'Payment started; check or resume it before trying again'; END IF;
 UPDATE public.scs_requests SET status='released' WHERE id=_request_id; END $$;
REVOKE ALL ON FUNCTION public.release_scs_selection(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.release_scs_selection(uuid) TO authenticated;
DO $$ DECLARE d text; BEGIN SELECT pg_get_functiondef('public.finish_scs_order(uuid,text,numeric)'::regprocedure) INTO d; d:=replace(d,'IF r.order_id IS NOT NULL THEN','IF r.status=''released'' THEN RAISE EXCEPTION ''Selection was released''; END IF; IF r.order_id IS NOT NULL THEN'); EXECUTE d; END $$;