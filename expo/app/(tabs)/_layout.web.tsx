import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { useCart } from "@/lib/cart";
import { accent, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  const { count } = useCart();
  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarActiveTintColor: accent }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            ...(tab.cartBadge && count > 0 ? { tabBarBadge: count } : {}),
            tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.web }} tintColor={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
