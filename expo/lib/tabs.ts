import type { AndroidSymbol, SFSymbol } from "expo-symbols";

export interface AppTab {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}

/** The one list both tab layouts read, so Quick view and the phones never drift apart. */
export const tabs: AppTab[] = [
  { name: "index", title: "Shop", sf: { default: "bag", selected: "bag.fill" }, md: "shopping_bag", web: "shopping_bag" },
  {
    name: "shops",
    title: "Shops",
    sf: { default: "storefront", selected: "storefront.fill" },
    md: "storefront",
    web: "storefront",
  },
  { name: "account", title: "Account", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
];

export const accent = "#ff5500";
export const accentTint = "#ffe3d1";
