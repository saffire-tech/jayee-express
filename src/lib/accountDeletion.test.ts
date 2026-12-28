import { describe, expect, it } from "vitest";

import { deletionBlocker } from "./accountDeletion";

const clear = { openPurchases: 0, openSales: 0, walletBalance: 0, openWithdrawals: 0 };

describe("account deletion", () => {
  it("goes ahead when nothing is outstanding", () => {
    expect(deletionBlocker(clear)).toBeNull();
  });
  it("is refused while the person's own orders are in progress", () => {
    expect(deletionBlocker({ ...clear, openPurchases: 1 })).toMatch(/orders still in progress/);
  });
  it("is refused while their shop has orders in progress", () => {
    expect(deletionBlocker({ ...clear, openSales: 2 })).toMatch(/shop has orders/);
  });
  it("is refused while money is in the wallet or a withdrawal is open", () => {
    expect(deletionBlocker({ ...clear, walletBalance: 0.5 })).toMatch(/wallet/);
    expect(deletionBlocker({ ...clear, openWithdrawals: 1 })).toMatch(/withdrawal/);
  });
});
