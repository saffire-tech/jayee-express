import { Image } from "expo-image";
import { router } from "expo-router";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Problem } from "@/components/Problem";
import { SignInPrompt } from "@/components/SignInPrompt";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { listPurchases } from "@/lib/api.gen";
import { formatMoney } from "@/lib/format";
import { goToTab } from "@/lib/go";
import { readable } from "@/lib/layout";
import { type OrderCard, placedLabel } from "@/lib/orders";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

function Row({ purchase }: { purchase: OrderCard }) {
  const more = purchase.itemCount > 1 ? ` and ${purchase.itemCount - 1} more` : "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Receipt for ${purchase.firstItem}${more} from ${purchase.shopName}, ${formatMoney(purchase.total)}`}
      onPress={() => router.push({ pathname: "/receipt/[id]", params: { id: purchase.id } })}
      className="min-h-[64px] flex-row items-center gap-item py-item active:opacity-70"
    >
      <View className="h-[56px] w-[56px] overflow-hidden rounded-control border-hairline border-foreground/10 bg-muted">
        {purchase.imageUrl ? <Image source={{ uri: purchase.imageUrl }} style={{ width: 56, height: 56 }} contentFit="cover" /> : undefined}
      </View>
      <View className="flex-1 gap-inline">
        <View className="flex-row items-baseline gap-item">
          <Text className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>
            {purchase.firstItem}
            {more}
          </Text>
          <Text className="text-[17px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {formatMoney(purchase.total)}
          </Text>
        </View>
        <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
          {purchase.shopName} · {placedLabel(purchase.placedAt)}
        </Text>
      </View>
    </Pressable>
  );
}

export default function PurchasesScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { starting, signedIn, profile } = useAccount();
  const ready = signedIn && profile !== undefined;
  const { data, problem, loading, refreshing, reload, refresh } = useLoad(
    () => (ready ? listPurchases() : Promise.resolve({ purchases: [] })),
    `purchases-${ready}`,
    "Your purchases",
  );

  const empty =
    !starting && !signedIn ? (
      <SignInPrompt message="Sign in to see what you have bought and open each receipt." />
    ) : !data && problem ? (
      <Problem message={problem} onRetry={reload} />
    ) : !ready || (loading && !data?.purchases.length) ? (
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
          Orders you have paid for or received appear here, each with its receipt.
        </Text>
        <Button onPress={() => goToTab("/")}>Browse products</Button>
      </View>
    );

  return (
    <FlatList
      className="bg-background"
      data={ready ? (data?.purchases ?? []) : []}
      keyExtractor={(purchase) => purchase.id}
      renderItem={({ item }) => <Row purchase={item} />}
      ItemSeparatorComponent={() => <View className="h-hairline bg-foreground/10" />}
      ListEmptyComponent={empty}
      refreshControl={ready ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} /> : undefined}
      contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: insets.bottom + space.group }}
    />
  );
}
