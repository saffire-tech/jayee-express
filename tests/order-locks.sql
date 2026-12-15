BEGIN;
DO $$ DECLARE o uuid; ok boolean;
BEGIN
  SELECT id INTO o FROM public.orders WHERE status='pending' LIMIT 1;
  IF o IS NULL THEN RAISE NOTICE 'no pending order, skipped'; RETURN; END IF;
  UPDATE public.orders SET status='confirmed' WHERE id=o;
  ok := false; BEGIN UPDATE public.orders SET status='cancelled' WHERE id=o; EXCEPTION WHEN others THEN ok := true; END;
  IF NOT ok THEN RAISE EXCEPTION 'confirmed order was cancelled'; END IF;
  UPDATE public.orders SET status='pending' WHERE id=o AND false;
END $$;
DO $$ DECLARE o uuid; ok boolean;
BEGIN
  SELECT id INTO o FROM public.orders WHERE status='cancelled' LIMIT 1;
  IF o IS NULL THEN RETURN; END IF;
  ok := false; BEGIN UPDATE public.orders SET notes='x' WHERE id=o; EXCEPTION WHEN others THEN ok := true; END;
  IF NOT ok THEN RAISE EXCEPTION 'cancelled order was edited'; END IF;
END $$;
ROLLBACK;
