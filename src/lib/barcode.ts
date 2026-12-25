export const normalizeBarcode = (value?: string | null) => value?.trim() || null;
export interface BarcodeVariant { id: string; barcode?: string | null; stock: number; }
export interface BarcodeProduct<V extends BarcodeVariant> { id: string; barcode?: string | null; product_variants: V[]; stock: number | null; }
export function findBarcode<P extends BarcodeProduct<V>, V extends BarcodeVariant>(products: P[], code: string): { product: P; variant?: V } | undefined {
  const value = normalizeBarcode(code);
  if (!value) return;
  for (const product of products) {
    const variant = product.product_variants.find(v => normalizeBarcode(v.barcode) === value);
    if (variant) return { product, variant };
    if (normalizeBarcode(product.barcode) === value) return { product };
  }
}
export function createScanGuard() {
  let last = ''; let at = -Infinity;
  return (code: string, now: number) => {
    if (code === last && now - at < 1500) return false;
    last = code; at = now; return true;
  };
}
export function canAddBarcodeUnit(productStock: number | null, variantStock: number | undefined, productCount: number, lineCount: number) {
  return productCount + 1 <= (productStock ?? Infinity) && lineCount + 1 <= (variantStock ?? Infinity);
}
export function posProductSuggestions<P extends { name: string; barcode?: string | null; product_variants: { barcode?: string | null }[] }>(products: P[], search: string, mobile: boolean): P[] {
  const query = search.trim().toLowerCase();
  if (mobile && !query) return [];
  const matches = products.filter(p => !query || p.name.toLowerCase().includes(query) || p.barcode?.toLowerCase().includes(query) || p.product_variants.some(v => v.barcode?.toLowerCase().includes(query)));
  return mobile ? matches.slice(0, 6) : matches;
}
