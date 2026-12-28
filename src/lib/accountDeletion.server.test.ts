import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), getUserById: vi.fn(), updateUserById: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: mocks.from, auth: { admin: mocks } },
}));
vi.mock("@/lib/api-route", () => ({ apiError: (_status: number, message: string) => new Error(message) }));

import { deleteAccount } from "./accountDeletion.server";

type Call = { table: string; action?: string; values?: unknown; filters: unknown[][] };
const calls: Call[] = [];
let failedTable: string | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
  failedTable = undefined;
  mocks.getUserById.mockResolvedValue({ data: { user: { user_metadata: { full_name: "Test person", phone: "123" } } }, error: null });
  mocks.updateUserById.mockResolvedValue({ error: null });
  mocks.from.mockImplementation((table: string) => {
    const call: Call = { table, filters: [] };
    calls.push(call);
    const query = {
      select: () => { call.action = "select"; return query; },
      update: (values: unknown) => { call.action = "update"; call.values = values; return query; },
      delete: () => { call.action = "delete"; return query; },
      eq: (column: string, value: unknown) => { call.filters.push([column, value]); return query; },
      in: (column: string, value: unknown) => { call.filters.push([column, value]); return query; },
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({
        data: table === "stores" && call.action === "select" ? [{ id: "owned-shop" }] : [],
        count: 0,
        error: table === failedTable ? new Error("Write failed") : null,
      }).then(resolve),
    };
    return query;
  });
});

describe("account deletion cleanup", () => {
  it("stops new product and service sales only at the person's shops, without deleting order history", async () => {
    await deleteAccount("person");
    for (const table of ["products", "services"]) {
      expect(calls).toContainEqual({ table, action: "update", values: { is_active: false }, filters: [["store_id", ["owned-shop"]]] });
    }
    expect(calls.filter((call) => call.table === "orders").every((call) => call.action === "select")).toBe(true);
    expect(calls.some((call) => call.table === "stores" && call.action === "delete")).toBe(false);
  });

  it("erases shop contacts, payout details, rider applications and merged identity metadata", async () => {
    await deleteAccount("person");
    expect(calls).toContainEqual({ table: "stores", action: "update", values: { is_active: false, phone: null, location: null, latitude: null, longitude: null }, filters: [["user_id", "person"]] });
    expect(calls).toContainEqual({ table: "store_payout_details", action: "delete", filters: [["store_id", ["owned-shop"]]] });
    expect(calls).toContainEqual({ table: "rider_applications", action: "delete", filters: [["user_id", "person"]] });
    expect(mocks.updateUserById).toHaveBeenCalledWith("person", expect.objectContaining({ user_metadata: { full_name: null, phone: null } }));
  });

  it("does not report successful deletion or lock sign-in if closing product sales fails", async () => {
    failedTable = "products";
    await expect(deleteAccount("person")).rejects.toThrow("Write failed");
    expect(mocks.updateUserById).not.toHaveBeenCalled();
  });
});