import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { apiError } from "@/lib/api-route";

import { deletionBlocker, OPEN_ORDER_STATUSES, OPEN_WITHDRAWAL_STATUSES } from "./accountDeletion";

/**
 * Erases a person's details and sign-in and keeps their order and sales records, as the owner chose.
 * Only ever called with the verified caller's own id.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const [purchases, shops, wallet, withdrawals] = await Promise.all([
    supabaseAdmin.from("orders").select("id", { count: "exact", head: true }).eq("buyer_id", userId).in("status", OPEN_ORDER_STATUSES),
    supabaseAdmin.from("stores").select("id").eq("user_id", userId),
    supabaseAdmin.from("wallets").select("balance").eq("user_id", userId),
    supabaseAdmin.from("withdrawal_requests").select("id", { count: "exact", head: true }).eq("user_id", userId).in("status", OPEN_WITHDRAWAL_STATUSES),
  ]);
  for (const result of [purchases, shops, wallet, withdrawals]) if (result.error) throw result.error;

  const shopIds = (shops.data ?? []).map((shop) => shop.id);
  let openSales = 0;
  if (shopIds.length) {
    const sales = await supabaseAdmin.from("orders").select("id", { count: "exact", head: true }).in("store_id", shopIds).in("status", OPEN_ORDER_STATUSES);
    if (sales.error) throw sales.error;
    openSales = sales.count ?? 0;
  }

  const blocker = deletionBlocker({
    openPurchases: purchases.count ?? 0,
    openSales,
    walletBalance: (wallet.data ?? []).reduce((sum, row) => sum + Number(row.balance ?? 0), 0),
    openWithdrawals: withdrawals.count ?? 0,
  });
  if (blocker) throw apiError(409, blocker);

  // Ordering checks product/service availability, not stores.is_active.
  // Keep shop identities for historical receipts, but stop new sales and erase contact details.
  if (shopIds.length) {
    const closed = await Promise.all([
      supabaseAdmin.from("products").update({ is_active: false }).in("store_id", shopIds),
      supabaseAdmin.from("services").update({ is_active: false }).in("store_id", shopIds),
      supabaseAdmin.from("stores").update({ is_active: false, phone: null, location: null, latitude: null, longitude: null }).eq("user_id", userId),
      supabaseAdmin.from("store_payout_details").delete().in("store_id", shopIds),
    ]);
    for (const result of closed) if (result.error) throw result.error;
  }

  const cleared = await Promise.all([
    supabaseAdmin.from("cart_items").delete().eq("user_id", userId),
    supabaseAdmin.from("push_subscriptions").delete().eq("user_id", userId),
    supabaseAdmin.from("device_tokens").delete().eq("user_id", userId),
    supabaseAdmin.from("user_known_devices").delete().eq("user_id", userId),
    supabaseAdmin.from("user_searches").delete().eq("user_id", userId),
    supabaseAdmin.from("user_payout_details").delete().eq("user_id", userId),
    supabaseAdmin.from("notifications").delete().eq("user_id", userId),
    supabaseAdmin.from("rider_applications").delete().eq("user_id", userId),
  ]);
  for (const result of cleared) if (result.error) throw result.error;

  const profile = await supabaseAdmin
    .from("profiles")
    .update({ full_name: "Deleted user", phone: null, avatar_url: null, campus: null, is_online: false })
    .eq("user_id", userId);
  if (profile.error) throw profile.error;

  // Order records point at this sign-in, so it is emptied and locked for good rather than removed.
  const identity = await supabaseAdmin.auth.admin.getUserById(userId);
  if (identity.error) throw identity.error;
  // Auth merges metadata updates: explicitly clear every existing key.
  const clearedMetadata = Object.fromEntries(Object.keys(identity.data.user.user_metadata).map((key) => [key, null]));
  const locked = await supabaseAdmin.auth.admin.updateUserById(userId, {
    email: `deleted-${userId}@deleted.invalid`,
    email_confirm: true,
    password: `${crypto.randomUUID()}${crypto.randomUUID()}`,
    user_metadata: clearedMetadata,
    ban_duration: "876000h",
  });
  if (locked.error) throw locked.error;
}
