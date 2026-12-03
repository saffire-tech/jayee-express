CREATE INDEX IF NOT EXISTS pos_sale_items_product_idx ON public.pos_sale_items(product_id);
CREATE INDEX IF NOT EXISTS pos_sale_items_variant_idx ON public.pos_sale_items(variant_id);