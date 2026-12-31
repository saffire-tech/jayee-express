import type { AndroidSymbol, SFSymbol } from "expo-symbols";

export interface AppTab {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
  /** Shows how many things are in the cart on this tab. */
  cartBadge?: boolean;
}

/** The one list both tab layouts read, so Quick view and the phones never drift apart. */
export const tabs: AppTab[] = [
  { name: "index", title: "Products", sf: { default: "bag", selected: "bag.fill" }, md: "shopping_bag", web: "shopping_bag" },
  {
    name: "services",
    title: "Services",
    sf: { default: "scissors", selected: "scissors" },
    md: "content_cut",
    web: "content_cut",
  },
  {
    name: "cart",
    title: "Cart",
    sf: { default: "cart", selected: "cart.fill" },
    md: "shopping_cart",
    web: "shopping_cart",
    cartBadge: true,
  },
  {
    name: "orders",
    title: "Orders",
    sf: { default: "shippingbox", selected: "shippingbox.fill" },
    md: "receipt_long",
    web: "receipt_long",
  },
  { name: "account", title: "Menu", sf: { default: "line.3.horizontal", selected: "line.3.horizontal" }, md: "menu", web: "menu" },
];

export const accent = "#ff5500";
export const accentTint = "#ffe3d1";
