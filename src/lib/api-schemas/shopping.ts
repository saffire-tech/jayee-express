import { z } from "zod/v4";

export const CartLine = z.object({
  id: z.string(),
  productId: z.string(),
  name: z.string(),
  price: z.number(),
  lineTotal: z.number(),
  imageUrl: z.string().nullable(),
  quantity: z.number(),
  shopName: z.string(),
  variantId: z.string().nullable(),
  /** The day a menu dish is ordered for (YYYY-MM-DD). */
  menuDate: z.string().nullable(),
  /** The chosen variety, such as "Red · L". */
  choice: z.string().nullable(),
  /** True when the product has varieties and none is chosen yet. */
  needsChoice: z.boolean(),
  /** The day a menu dish is ordered for, as the buyer reads it. */
  menuDay: z.string().nullable(),
  /** False when the product was removed or its shop is no longer open to this buyer. */
  available: z.boolean(),
});

export const Cart = z.object({
  lines: z.array(CartLine),
  itemCount: z.number(),
  subtotal: z.number(),
  /** Paid in the app now. */
  payInApp: z.number(),
  /** Paid straight to shops by MoMo after they confirm. */
  payToShops: z.number(),
  directShopNames: z.array(z.string()),
  deliveryAvailable: z.boolean(),
  /** Why delivery cannot be chosen, when it cannot. */
  deliveryNote: z.string().nullable(),
  /** A payment started in the last few minutes that is still being confirmed. */
  pendingPaymentReference: z.string().nullable(),
  /** Why checkout cannot start yet, in the buyer's words. */
  blocker: z.string().nullable(),
});

export const OrderStatus = z.enum(["pending", "confirmed", "completed", "cancelled"]);

export const OrderCard = z.object({
  id: z.string(),
  reference: z.string(),
  shopName: z.string(),
  shopLogoUrl: z.string().nullable(),
  total: z.number(),
  status: OrderStatus,
  placedAt: z.iso.datetime({ offset: true }),
  itemCount: z.number(),
  firstItem: z.string(),
  imageUrl: z.string().nullable(),
  /** The one thing the buyer should do next, when there is one. */
  nextStep: z.string().nullable(),
});

export const OrderItem = z.object({
  id: z.string(),
  productId: z.string(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  quantity: z.number(),
  price: z.number(),
  choice: z.string().nullable(),
  menuDay: z.string().nullable(),
  canReview: z.boolean(),
  myRating: z.number().nullable(),
});

export const OrderDetail = OrderCard.extend({
  items: z.array(OrderItem),
  /** Until when the buyer may still cancel; null once the 15 minutes are over or the shop confirmed. */
  cancelUntil: z.iso.datetime({ offset: true }).nullable(),
  payment: z.object({
    direct: z.boolean(),
    paid: z.boolean(),
    /** One line saying where the payment stands. */
    note: z.string(),
    /** The shop's MoMo details, shown only after the shop confirms a direct order. */
    momo: z
      .object({
        number: z.string(),
        network: z.string(),
        accountName: z.string().nullable(),
        amount: z.number(),
        reference: z.string(),
      })
      .nullable(),
  }),
  delivery: z.object({
    toBuyer: z.boolean(),
    landmark: z.string().nullable(),
    stage: z.string().nullable(),
    /** The rider's fee, paid to them in cash: final once billed, otherwise the estimate. */
    fee: z.number().nullable(),
    feeIsFinal: z.boolean(),
    riderName: z.string().nullable(),
    riderPhone: z.string().nullable(),
    canConfirmReceived: z.boolean(),
  }),
});
