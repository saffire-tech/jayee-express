import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native";
import { useCart } from "@/lib/cart";
import { accent, accentTint, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  const platform = usePlatformTabsOptions();
  const { count } = useCart();
  return (
    <NativeTabs {...platform} tintColor={accent} indicatorColor={accentTint} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
          {tab.cartBadge && count > 0 ? <NativeTabs.Trigger.Badge>{String(count)}</NativeTabs.Trigger.Badge> : undefined}
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
