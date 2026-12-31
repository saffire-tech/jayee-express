import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Problem } from "@/components/Problem";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { listShops, type ListShopsOutput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Shop = ListShopsOutput["shops"][number];

function ShopRow({ shop }: { shop: Shop }) {
  const colors = useThemeColors();
  const place = shop.area ?? shop.location?.trim() ?? "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shop.name}
      onPress={() => router.push({ pathname: "/shop/[id]", params: { id: shop.id } })}
      className="min-h-[72px] flex-row items-center gap-item py-item active:opacity-70"
    >
      <View className="h-[56px] w-[56px] overflow-hidden rounded-control border-hairline border-foreground/10 bg-muted">
        {shop.logoUrl ? (
          <Image source={{ uri: shop.logoUrl }} style={{ width: 56, height: 56 }} contentFit="cover" transition={200} />
        ) : undefined}
      </View>
      <View className="flex-1">
        <Text className="text-[17px] font-semibold text-foreground" numberOfLines={1}>
          {shop.name}
        </Text>
        {place ? (
          <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
            {place}
          </Text>
        ) : undefined}
      </View>
      <SymbolView
        name={{ ios: "chevron.right", android: "chevron_right", web: "chevron_right" }}
        tintColor={colors.mutedForeground}
        size={20}
      />
    </Pressable>
  );
}

export default function ShopsScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { country } = useAccount();
  const { data, problem, loading, refreshing, reload, refresh } = useLoad(() => listShops(country ? { country } : {}), `shops-${country ?? ""}`, "Shops");
  const shops = data?.shops ?? [];
  const waiting = loading && !data;

  const empty = waiting ? (
    <View className="gap-item">
      {Array.from({ length: 6 }, (_, i) => (
        <View key={i} className="flex-row items-center gap-item py-item">
          <View className="h-[56px] w-[56px] rounded-control bg-muted" />
          <View className="flex-1 gap-stack">
            <View className="h-[16px] w-40 rounded-control bg-muted" />
            <View className="h-[14px] w-24 rounded-control bg-muted" />
          </View>
        </View>
      ))}
    </View>
  ) : problem ? (
    <Problem message={problem} onRetry={reload} />
  ) : (
    <View className="items-center py-pause">
      <Text className="text-center text-[17px] text-muted-foreground">No shops are open here yet.</Text>
    </View>
  );

  return (
    <FlatList<Shop>
      className="bg-background"
      data={shops}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ShopRow shop={item} />}
      ItemSeparatorComponent={() => <View className="ml-[68px] h-hairline bg-foreground/10" />}
      ListEmptyComponent={empty}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      contentContainerStyle={{
        ...readable,
        padding: space.inset,
        paddingBottom: insets.bottom + space.inset,
      }}
    />
  );
}
