import { Image } from "expo-image";
import { router } from "expo-router";
import { FlatList, Platform, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Problem } from "@/components/Problem";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { listServices, type ListServicesOutput } from "@/lib/api.gen";
import { formatMoney } from "@/lib/format";
import { readable } from "@/lib/layout";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Service = ListServicesOutput["services"][number];

function ServiceRow({ service }: { service: Service }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${service.name} at ${service.shopName}, ${formatMoney(service.price)}`}
      onPress={() => router.push({ pathname: "/shop/[id]", params: { id: service.shopId } })}
      className="min-h-[72px] flex-row items-center gap-item py-item active:opacity-70"
    >
      <View className="h-[56px] w-[56px] overflow-hidden rounded-control border-hairline border-foreground/10 bg-muted">
        {service.imageUrl ? (
          <Image source={{ uri: service.imageUrl }} style={{ width: 56, height: 56 }} contentFit="cover" transition={200} />
        ) : undefined}
      </View>
      <View className="flex-1 gap-inline">
        <View className="flex-row items-baseline gap-item">
          <Text className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>
            {service.name}
          </Text>
          <Text className="text-[17px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {formatMoney(service.price)}
          </Text>
        </View>
        <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
          {service.shopName} · {service.durationMin} min
        </Text>
      </View>
    </Pressable>
  );
}

export default function ServicesScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const colors = useThemeColors();
  const { country } = useAccount();
  const { data, problem, loading, refreshing, reload, refresh } = useLoad(
    () => listServices(country ? { country } : {}),
    `services-${country ?? ""}`,
    "Services",
  );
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
    <Text className="text-[17px] leading-[22px] text-muted-foreground">
      No services are listed here yet. Barbers, repairers and other service shops appear here once they add what they offer.
    </Text>
  );

  return (
    <FlatList<Service>
      className="bg-background"
      data={data?.services ?? []}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ServiceRow service={item} />}
      ItemSeparatorComponent={() => <View className="ml-[68px] h-hairline bg-foreground/10" />}
      ListHeaderComponent={
        <Text accessibilityRole="header" className="pb-item text-[34px] font-extrabold italic leading-[41px] text-foreground">
          Services
        </Text>
      }
      ListEmptyComponent={empty}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      contentContainerStyle={{
        ...readable,
        paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
        paddingHorizontal: space.inset,
        paddingBottom: clearance + space.inset,
      }}
    />
  );
}
