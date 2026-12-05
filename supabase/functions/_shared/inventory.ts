interface RequestedItem { product_id: string; variant_id?: string | null; quantity: number }
interface StockProduct { id: string; name: string; stock: number | null }
interface StockVariant { id: string; product_id: string; stock: number | null }

/** Aggregate duplicate cart lines, so they cannot individually pass a stock check. */
export function assertRequestedStock(items: RequestedItem[], products: StockProduct[], variants: StockVariant[]) {
  const productCounts = new Map<string, number>();
  const variantCounts = new Map<string, number>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) throw new Error("Invalid quantity");
    productCounts.set(item.product_id, (productCounts.get(item.product_id) ?? 0) + item.quantity);
    if (item.variant_id) variantCounts.set(item.variant_id, (variantCounts.get(item.variant_id) ?? 0) + item.quantity);
  }
  for (const [id, quantity] of productCounts) {
    const product = products.find((p) => p.id === id);
    if (!product) throw new Error("Product is unavailable");
    if (product.stock !== null && product.stock < quantity) throw new Error(`Not enough stock for "${product.name}". Only ${product.stock} left.`);
  }
  for (const [id, quantity] of variantCounts) {
    const variant = variants.find((v) => v.id === id);
    if (!variant || (variant.stock ?? 0) < quantity) throw new Error("Not enough stock for the selected variant.");
  }
}
