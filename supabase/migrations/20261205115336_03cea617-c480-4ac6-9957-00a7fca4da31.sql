ALTER TABLE public.products ADD COLUMN IF NOT EXISTS slug text;

CREATE OR REPLACE FUNCTION public.products_set_slug()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _base text; _cand text; _n int := 1;
BEGIN
  IF NEW.slug IS NOT NULL AND NEW.slug <> '' THEN RETURN NEW; END IF;
  _base := coalesce(nullif(public.slugify(NEW.name), ''), 'item');
  _cand := _base;
  WHILE EXISTS (SELECT 1 FROM public.products WHERE slug = _cand AND id <> NEW.id) LOOP
    _n := _n + 1; _cand := _base || '-' || _n;
  END LOOP;
  NEW.slug := _cand;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS products_set_slug ON public.products;
CREATE TRIGGER products_set_slug BEFORE INSERT OR UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_set_slug();

DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT id FROM public.products WHERE slug IS NULL ORDER BY created_at LOOP
    UPDATE public.products SET slug = NULL WHERE id = r.id;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS products_slug_key ON public.products(slug);