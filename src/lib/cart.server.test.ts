import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Database } from "@/integrations/supabase/types";
import { loadCart } from "@/lib/cart.server";

function client(menuDate: string | null, menuDays: number[] | null) {
  const select = vi.fn();
  const row = {
    id: "line", product_id: "product", quantity: 1, variant_id: null,
    color: null, size: null, material: null, menu_date: menuDate,
    product: {
      id: "product", name: "Lunch", price: 20, image_url: null, is_active: true, menu_days: menuDays,
      store: {
        id: "shop", name: "Restaurant", delivery_enabled: true, online_payment_enabled: true,
        latitude: 5, longitude: -1, is_scs_corner: false,
      },
    },
  };
  const supabase = {
    from: (table: string) => {
      const result = { data: table === "cart_items" ? [row] : [], error: null };
      const query = {
        select: (columns: string) => { select(table, columns); return query; },
        eq: () => query, order: () => query, in: () => query, gte: () => query, limit: () => query,
        maybeSingle: async () => ({ data: null, error: null }),
        then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
      };
      return query;
    },
  } as unknown as SupabaseClient<Database>;
  return { supabase, select };
}

describe("cart menu-day checkout safety", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-28T10:00:00Z")); // Monday in Accra
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    ["expired", "2026-12-27", [7]],
    ["missing", null, [1]],
    ["beyond six days", "2027-01-04", [1]],
    ["changed weekday", "2026-12-29", [1]],
  ])("blocks a %s meal date before payment can start", async (_reason, date, days) => {
    const { supabase, select } = client(date as string | null, days as number[]);
    const { cart } = await loadCart(supabase, "buyer");
    expect(cart.blocker).toBe('Choose a new day for "Lunch".');
    expect(select).toHaveBeenCalledWith("cart_items", expect.stringContaining("menu_days"));
    // The line remains visible so the buyer can remove it or replace its day.
    expect(cart.lines[0]?.id).toBe("line");
  });

  it.each(["2026-12-28", "2027-01-03"])("allows a valid meal date %s", async (date) => {
    const { supabase } = client(date, [1, 7]);
    const { cart, lines } = await loadCart(supabase, "buyer");
    expect(cart.blocker).toBeNull();
    expect(lines[0]?.menuDate).toBe(date);
  });

  it("does not require a date for ordinary products", async () => {
    const { supabase } = client(null, null);
    expect((await loadCart(supabase, "buyer")).cart.blocker).toBeNull();
  });
});