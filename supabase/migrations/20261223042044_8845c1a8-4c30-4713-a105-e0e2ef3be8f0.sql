ALTER TABLE public.products ADD COLUMN barcode text;
ALTER TABLE public.product_variants ADD COLUMN barcode text;
ALTER TABLE public.products ADD CONSTRAINT products_barcode_len CHECK (barcode IS NULL OR char_length(barcode) BETWEEN 1 AND 64);
ALTER TABLE public.product_variants ADD CONSTRAINT product_variants_barcode_len CHECK (barcode IS NULL OR char_length(barcode) BETWEEN 1 AND 64);

CREATE INDEX products_store_barcode_idx ON public.products (store_id, barcode) WHERE barcode IS NOT NULL;
CREATE INDEX product_variants_barcode_idx ON public.product_variants (barcode) WHERE barcode IS NOT NULL;

CREATE OR REPLACE FUNCTION public.enforce_barcode_unique()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _store uuid;
  _taken text;
BEGIN
  NEW.barcode := nullif(btrim(NEW.barcode), '');
  IF NEW.barcode IS NULL THEN RETURN NEW; END IF;

  IF TG_TABLE_NAME = 'products' THEN
    _store := NEW.store_id;
  ELSE
    SELECT store_id INTO _store FROM public.products WHERE id = NEW.product_id;
  END IF;
  IF _store IS NULL THEN RETURN NEW; END IF;

  -- One barcode check at a time per shop, so two saves cannot both pass.
  PERFORM pg_advisory_xact_lock(hashtextextended('barcode:' || _store::text, 0));

  SELECT p.name INTO _taken
  FROM public.products p
  WHERE p.store_id = _store AND p.barcode = NEW.barcode
    AND (TG_TABLE_NAME <> 'products' OR p.id <> NEW.id)
  LIMIT 1;

  IF _taken IS NULL THEN
    SELECT p.name || coalesce(' (' || nullif(concat_ws(' / ', nullif(v.color, ''), nullif(v.size, ''), nullif(v.material, '')), '') || ')', '')
    INTO _taken
    FROM public.product_variants v
    JOIN public.products p ON p.id = v.product_id
    WHERE p.store_id = _store AND v.barcode = NEW.barcode
      AND CASE WHEN TG_TABLE_NAME = 'products' THEN v.product_id <> NEW.id ELSE v.id <> NEW.id END
    LIMIT 1;
  END IF;

  IF _taken IS NOT NULL THEN
    RAISE EXCEPTION 'Barcode % is already used by %', NEW.barcode, _taken USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_barcode_unique() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER products_barcode_unique
BEFORE INSERT OR UPDATE OF barcode, store_id ON public.products
FOR EACH ROW EXECUTE FUNCTION public.enforce_barcode_unique();

CREATE TRIGGER product_variants_barcode_unique
BEFORE INSERT OR UPDATE OF barcode, product_id ON public.product_variants
FOR EACH ROW EXECUTE FUNCTION public.enforce_barcode_unique();