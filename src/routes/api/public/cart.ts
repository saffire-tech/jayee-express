import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { isUuid } from "@/lib/api-schemas/catalog";
import { Cart } from "@/lib/api-schemas/shopping";
import { loadCart } from "@/lib/cart.server";
import { refuseOnRule } from "@/lib/edgeFunctions.server";
import { defaultFoodOrderDate, foodOrderDates } from "@/lib/menuDays";

type ProductRow = {
  id: string;
  name: string;
  is_service: boolean | null;
  stock: number | null;
  menu_days: number[] | null;
  store: { is_scs_corner: boolean | null } | null;
};

export const Route = createFileRoute("/api/public/cart")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getCart",
        output: Cart,
        handler: async ({ supabase, userId }) => (await loadCart(supabase, userId)).cart,
      }),
      apiPost({
        name: "addToCart",
        input: z.object({
          productId: z.string(),
          quantity: z.number().int().min(1).max(99).optional(),
          /** Required when the product has varieties. */
          variantId: z.string().nullable().optional(),
          /** The day a menu dish is wanted for (YYYY-MM-DD); today when left out and the dish is served today. */
          menuDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
        }),
        output: Cart,
        handler: async ({ input, supabase, userId }) => {
          if (!isUuid(input.productId)) throw apiError(404, "Product not found");
          const found = await supabase
            .from("products")
            .select("id, name, is_service, stock, menu_days, store:stores!inner(is_scs_corner)")
            .eq("id", input.productId)
            .eq("is_active", true)
            .maybeSingle();
          if (found.error) throw found.error;
          const product = found.data as unknown as ProductRow | null;
          if (!product?.store) throw apiError(404, "This product is no longer available.");
          if (product.store.is_scs_corner) throw apiError(400, "Order SCS meals from SCS Corner on the website.");

          const varieties = await supabase
            .from("product_variants")
            .select("id, color, size, material, stock")
            .eq("product_id", product.id);
          if (varieties.error) throw varieties.error;
          const options = varieties.data ?? [];
          let chosen: (typeof options)[number] | null = null;
          if (options.length) {
            // A product with varieties never enters the cart without an explicit choice.
            if (!input.variantId) throw apiError(400, `Choose an option for "${product.name}" first.`);
            chosen = options.find((v) => v.id === input.variantId) ?? null;
            if (!chosen) throw apiError(400, "That option is no longer available. Choose again.");
            if ((chosen.stock ?? 0) <= 0) throw apiError(400, "That option is sold out.");
          } else if (!product.is_service && (product.stock ?? 0) <= 0) {
            throw apiError(400, `"${product.name}" is sold out.`);
          }

          let menuDate: string | null = null;
          if (product.menu_days?.length) {
            menuDate = input.menuDate ?? defaultFoodOrderDate(product.menu_days);
            if (!menuDate || !foodOrderDates(product.menu_days).some((d) => d.date === menuDate)) {
              throw apiError(400, `Choose which day you want "${product.name}".`);
            }
          }

          const quantity = input.quantity ?? 1;
          const existing = await supabase
            .from("cart_items")
            .select("id, quantity, variant_id, menu_date")
            .eq("user_id", userId)
            .eq("product_id", product.id)
            .maybeSingle();
          if (existing.error) throw existing.error;
          const choice = {
            variant_id: chosen?.id ?? null,
            color: chosen?.color ?? null,
            size: chosen?.size ?? null,
            material: chosen?.material ?? null,
            menu_date: menuDate,
          };
          if (existing.data) {
            // One line per product: the same choice adds up, a new choice replaces the old one.
            const same = existing.data.variant_id === choice.variant_id && (existing.data.menu_date ?? null) === menuDate;
            const saved = await supabase
              .from("cart_items")
              .update({ ...choice, quantity: Math.min(99, same ? existing.data.quantity + quantity : quantity) })
              .eq("id", existing.data.id);
            refuseOnRule(saved.error);
          } else {
            const saved = await supabase.from("cart_items").insert({ ...choice, user_id: userId, product_id: product.id, quantity });
            refuseOnRule(saved.error);
          }
          return (await loadCart(supabase, userId)).cart;
        },
      }),
      apiDelete({
        name: "clearCart",
        output: Cart,
        handler: async ({ supabase, userId }) => {
          const { error } = await supabase.from("cart_items").delete().eq("user_id", userId);
          if (error) throw error;
          return (await loadCart(supabase, userId)).cart;
        },
      }),
    ),
  },
});
