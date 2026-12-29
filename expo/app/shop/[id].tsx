import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Problem } from "@/components/Problem";
import { ProductTile, ProductTileSkeleton, type ProductItem } from "@/components/ProductTile";
import { Text } from "@/components/ui/Text";
import { getShop } from "@/lib/api.gen";
import { useAccount } from "@/lib/account";
import { useProductGrid } from "@/lib/grid";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function ShopScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { columns, gap, tile } = useProductGrid();
  const { country } = useAccount();
  const { data, problem, loading, reload } = useLoad(() => getShop({ id: id ?? "", ...(country ? { country } : {}) }), `${country ?? "GH"}-${id ?? ""}`, "This shop");
  const shop = data?.shop;
  const place = shop ? shop.area ?? shop.location?.trim() ?? "" : "";

  const header = shop ? (
    <View style={{ paddingBottom: space.inset }}>
      <View className="flex-row items-center gap-item">
        <View className="h-[72px] w-[72px] overflow-hidden rounded-card border-hairline border-foreground/10 bg-muted">
          {shop.logoUrl ? (
            <Image source={{ uri: shop.logoUrl }} style={{ width: 72, height: 72 }} contentFit="cover" transition={200} />
          ) : undefined}
        </View>
        <View className="flex-1">
          <Text accessibilityRole="header" className="text-[28px] font-extrabold italic leading-[34px] text-foreground">
            {shop.name}
          </Text>
          {place ? <Text className="text-[15px] text-muted-foreground">{place}</Text> : undefined}
        </View>
      </View>
      {shop.description?.trim() ? (
        <Text className="mt-item text-[17px] leading-[22px] text-foreground">{shop.description.trim()}</Text>
      ) : undefined}
    </View>
  ) : undefined;

  const empty =
    loading && !data ? (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
        {Array.from({ length: columns * 2 }, (_, i) => (
          <ProductTileSkeleton key={i} width={tile} />
        ))}
      </View>
    ) : !shop ? (
      <Problem message={problem ?? "This shop is no longer available."} onRetry={reload} />
    ) : (
      <View className="items-center py-pause">
        <Text className="text-center text-[17px] text-muted-foreground">This shop has nothing listed today.</Text>
      </View>
    );

  return (
    <FlatList<ProductItem>
      key={columns}
      className="bg-background"
      data={data?.products ?? []}
      keyExtractor={(item) => item.id}
      numColumns={columns}
      columnWrapperStyle={{ gap }}
      renderItem={({ item }) => <ProductTile product={item} width={tile} showShop={false} />}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentContainerStyle={{
        ...readable,
        padding: space.inset,
        paddingBottom: insets.bottom + space.inset,
        rowGap: space.margin,
      }}
    />
  );
}
