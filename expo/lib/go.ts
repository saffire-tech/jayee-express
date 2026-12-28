import { router } from "expo-router";

/** Leaves every screen stacked over the tabs and shows one of them. */
export function goToTab(tab: "/" | "/cart" | "/orders") {
  if (router.canDismiss()) router.dismissAll();
  router.navigate(tab);
}
