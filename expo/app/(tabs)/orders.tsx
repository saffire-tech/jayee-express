import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { FlatList, Platform, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Problem } from "@/components/Problem";
import { SignInPrompt } from "@/components/SignInPrompt";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { listOrders } from "@/lib/api.gen";
import { formatMoney } from "@/lib/format";
import { readable } from "@/lib/layout";
import { isOngoing, type OrderCard, placedLabel, statusLabel } from "@/lib/orders";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

function Row({ order }: { order: OrderCard }) {
  const more = order.itemCount > 1 ? ` and ${order.itemCount - 1} more` : "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${order.firstItem}${more} from ${order.shopName}, ${formatMoney(order.total)}, ${order.nextStep ?? statusLabel(order.status)}`}
      onPress={() => router.push({ pathname: "/order/[id]", params: { id: order.id } })}
      className="min-h-[64px] flex-row gap-item py-item active:opacity-70"
    >
      <View className="h-[56px] w-[56px] overflow-hidden rounded-control border-hairline border-foreground/10 bg-muted">
        {order.imageUrl ? <Image source={{ uri: order.imageUrl }} style={{ width: 56, height: 56 }} contentFit="cover" /> : undefined}
      </View>
      <View className="flex-1 gap-inline">
        <View className="flex-row items-baseline gap-item">
          <Text className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>
            {order.firstItem}
            {more}
          </Text>
          <Text className="text-[17px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {formatMoney(order.total)}
          </Text>
        </View>
        <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
          {order.shopName} · {placedLabel(order.placedAt)}
        </Text>
        <Text
          className={cn(
            "text-[15px]",
            order.nextStep ? "font-semibold text-primary" : order.status === "cancelled" ? "text-destructive" : "text-muted-foreground",
          )}
          numberOfLines={1}
        >
          {order.nextStep ?? statusLabel(order.status)}
        </Text>
      </View>
    </Pressable>
  );
}

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const colors = useThemeColors();
  const { starting, signedIn, profile } = useAccount();
  const ready = signedIn && profile !== undefined;
  const { data, problem, loading, refreshing, reload, refresh } = useLoad(
    () => (ready ? listOrders() : Promise.resolve({ orders: [] })),
    `orders-${ready}`,
    "Your orders",
  );

  useFocusEffect(
    useCallback(() => {
      if (ready) reload();
      // Only when the screen comes back into view, not on every render.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready]),
  );

  const ongoing = ready ? (data?.orders ?? []).filter((order) => isOngoing(order.status)) : [];

  const empty =
    !starting && !signedIn ? (
      <SignInPrompt message="Sign in to see what you have ordered and where each order stands." />
    ) : !data && problem ? (
      <Problem message={problem} onRetry={reload} />
    ) : !ready || (loading && !data) ? (
      <View className="gap-item">
        {Array.from({ length: 4 }, (_, i) => (
          <View key={i} className="flex-row gap-item">
            <View className="h-[56px] w-[56px] rounded-control bg-muted" />
            <View className="flex-1 gap-stack">
              <View className="h-[18px] w-52 rounded-control bg-muted" />
              <View className="h-[14px] w-32 rounded-control bg-muted" />
            </View>
          </View>
        ))}
      </View>
    ) : (
      <View className="gap-item">
        <Text className="text-[17px] leading-[22px] text-muted-foreground">
          Orders in progress appear here, with what to pay and when they are on the way.
        </Text>
        <Button onPress={() => router.navigate("/")}>Browse products</Button>
        <Button variant="tinted" onPress={() => router.push("/purchases")}>
          Purchase history
        </Button>
      </View>
    );

  return (
    <FlatList
      className="bg-background"
      data={ongoing}
      keyExtractor={(order) => order.id}
      renderItem={({ item }) => <Row order={item} />}
      ItemSeparatorComponent={() => <View className="h-hairline bg-foreground/10" />}
      ListHeaderComponent={
        <Text accessibilityRole="header" className="pb-item text-[34px] font-extrabold italic leading-[41px] text-foreground">
          Orders
        </Text>
      }
      ListEmptyComponent={empty}
      ListFooterComponent={
        ongoing.length ? (
          <Button variant="tinted" className="mt-group" onPress={() => router.push("/purchases")}>
            Purchase history
          </Button>
        ) : undefined
      }
      refreshControl={ready ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} /> : undefined}
      contentContainerStyle={{
        ...readable,
        paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
        paddingHorizontal: space.inset,
        paddingBottom: clearance + space.inset,
      }}
    />
  );
}
