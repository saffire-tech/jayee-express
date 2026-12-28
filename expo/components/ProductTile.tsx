import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import type { ListProductsOutput } from "@/lib/api.gen";
import { formatCedis } from "@/lib/format";

export type ProductItem = ListProductsOutput["products"][number];

/** One product in a grid: its photo leads, then the price, the name and the shop selling it. */
export function ProductTile({ product, width, showShop = true }: { product: ProductItem; width: number; showShop?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${formatCedis(product.price)}`}
      onPress={() => router.push({ pathname: "/product/[id]", params: { id: product.id } })}
      className="active:opacity-70"
      style={{ width }}
    >
      <View className="overflow-hidden rounded-card border-hairline border-foreground/10 bg-muted" style={{ width, height: width }}>
        {product.imageUrl ? (
          <Image source={{ uri: product.imageUrl }} style={{ width, height: width }} contentFit="cover" transition={200} />
        ) : undefined}
      </View>
      <Text className="mt-stack text-[17px] font-bold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {formatCedis(product.price)}
      </Text>
      <Text className="text-[15px] leading-5 text-foreground" numberOfLines={2}>
        {product.name}
      </Text>
      {showShop && product.shopName ? (
        <Text className="mt-inline text-[13px] text-muted-foreground" numberOfLines={1}>
          {product.shopName}
        </Text>
      ) : undefined}
    </Pressable>
  );
}

/** Holds a tile's place while products load. */
export function ProductTileSkeleton({ width }: { width: number }) {
  return (
    <View style={{ width }}>
      <View className="rounded-card bg-muted" style={{ width, height: width }} />
      <View className="mt-stack h-[18px] w-16 rounded-control bg-muted" />
      <View className="mt-stack h-[14px] rounded-control bg-muted" style={{ width: width * 0.8 }} />
    </View>
  );
}
