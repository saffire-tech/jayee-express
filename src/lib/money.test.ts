import { describe, expect, it } from "vitest";
import { cur, curLabel, formatMoney, kesToGhs, mobileMoneyLabel, MOBILE_MONEY, setViewerCountry } from "./money";

describe("money by country", () => {
  it("shows cedis for Ghana and shillings for Kenya", () => {
    expect(formatMoney(1250, "GH")).toBe("₵1,250.00");
    expect(formatMoney(1250, "KE")).toBe("KSh 1,250.00");
    expect(curLabel("KE")).toBe("KSh");
  });
  it("falls back to the viewer's country, Ghana by default", () => {
    expect(cur()).toBe("₵");
    setViewerCountry("KE");
    expect(cur()).toBe("KSh ");
    expect(cur("GH")).toBe("₵");
    setViewerCountry("GH");
  });
  it("offers Kenyan networks to Kenyan shops and Ghanaian ones to Ghanaian shops", () => {
    expect(MOBILE_MONEY.KE.map((n) => n.label)).toEqual(["M-Pesa", "Airtel Money"]);
    expect(MOBILE_MONEY.GH.map((n) => n.label)).toEqual(["MTN Mobile Money", "Telecel Cash", "AirtelTigo Money"]);
    expect(mobileMoneyLabel("M-Pesa")).toBe("M-Pesa");
    expect(mobileMoneyLabel("Airtel Money")).toBe("Airtel Money");
    expect(mobileMoneyLabel("AirtelTigo")).toBe("AirtelTigo Money");
  });
  it("converts a Kenyan fee to the cedi card charge only with a valid rate", () => {
    expect(kesToGhs(1000, 8)).toBe(125);
    expect(kesToGhs(1000, 0)).toBeNull();
  });
});
