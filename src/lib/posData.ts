import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { ReceiptData } from "@/lib/posReceipt";

export type PosSale = Database["public"]["Tables"]["pos_sales"]["Row"];
export type PosSaleItem = Database["public"]["Tables"]["pos_sale_items"]["Row"];
export type PosSaleWithItems = PosSale & { pos_sale_items: PosSaleItem[] };
export const posInputSchema = z.object({
  _store_id: z.string().uuid(), _request_id: z.string().uuid(),
  _items: z.array(z.object({ product_id: z.string().uuid(), variant_id: z.string().uuid().nullable(), quantity: z.number().int().min(1).max(100000) })).min(1).max(200),
  _discount: z.number().finite().min(0), _discount_mode: z.enum(["amount", "percent"]),
  _payment_method: z.enum(["cash", "momo", "card"]), _amount_received: z.number().finite().min(0),
  _customer_name: z.string().trim().max(100),
  _customer_phone: z.string().trim().max(30).regex(/^[+0-9 ()-]*$/, "Enter a valid phone number"),
}).refine((v) => v._discount_mode !== "percent" || v._discount <= 100, { message: "Discount cannot exceed 100%", path: ["_discount"] });
export type PosSaleInput = Required<Omit<z.infer<typeof posInputSchema>, "_items">> & {
  _items: Required<z.infer<typeof posInputSchema>["_items"][number]>[];
};
export const posResultSchema = z.object({
  already: z.boolean(),
  sale: z.object({ id: z.string().uuid(), receipt_number: z.number(), created_at: z.string(), subtotal: z.number(), discount: z.number(), total: z.number(), payment_method: z.string(), amount_received: z.number().nullable(), change_due: z.number(), customer_name: z.string().nullable(), customer_phone: z.string().nullable() }),
  items: z.array(z.object({ name: z.string(), color: z.string().nullable(), size: z.string().nullable(), material: z.string().nullable(), unit_price: z.number(), quantity: z.number(), line_total: z.number() })),
});
export type PosResult = {
  already: boolean;
  sale: Required<z.infer<typeof posResultSchema>["sale"]>;
  items: Required<z.infer<typeof posResultSchema>["items"][number]>[];
};
export function buildPosReceipt(store: { name: string; phone: string | null; location: string | null; logo_url: string | null }, sale: PosResult["sale"], items: PosResult["items"]): ReceiptData {
  return { storeName: store.name, storePhone: store.phone, storeLocation: store.location, storeLogo: store.logo_url,
    receiptNumber: sale.receipt_number, createdAt: sale.created_at, items,
    subtotal: sale.subtotal, discount: sale.discount, total: sale.total, paymentMethod: sale.payment_method,
    amountReceived: sale.amount_received, changeDue: sale.change_due, customerName: sale.customer_name, customerPhone: sale.customer_phone };
}
export const posSummarySchema = z.object({ sales: z.number(), revenue: z.number(), today_sales: z.number(), today_revenue: z.number() });
