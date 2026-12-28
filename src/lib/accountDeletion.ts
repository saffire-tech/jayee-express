/** What must be settled before an account can be deleted. */
export interface DeletionFacts {
  /** Orders this person placed that are still pending or confirmed. */
  openPurchases: number;
  /** Orders placed at this person's shops that are still pending or confirmed. */
  openSales: number;
  walletBalance: number;
  /** Withdrawals waiting for an admin to approve or pay. */
  openWithdrawals: number;
}

export const OPEN_ORDER_STATUSES = ["pending", "confirmed"];
export const OPEN_WITHDRAWAL_STATUSES = ["pending", "approved"];

/** The reason deletion is refused, in the person's words, or null when it may go ahead. */
export function deletionBlocker(facts: DeletionFacts): string | null {
  if (facts.openPurchases > 0) return "You have orders still in progress. Wait until they are completed or cancel them, then try again.";
  if (facts.openSales > 0) return "Your shop has orders still in progress. Complete or cancel them, then try again.";
  if (facts.openWithdrawals > 0) return "You have a withdrawal still being processed. Try again once it has been paid.";
  if (facts.walletBalance > 0) return "You still have money in your wallet. Withdraw it on the website, then try again.";
  return null;
}
