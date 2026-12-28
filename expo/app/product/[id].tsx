import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Problem } from "@/components/Problem";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getProduct } from "@/lib/api.gen";
import { formatCedis } from "@/lib/format";
import { READABLE_WIDTH } from "@/lib/layout";
import { cn } from "@/lib/utils";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const photo = Math.min(width, READABLE_WIDTH);
  const [page, setPage] = useState(0);
  const { data: product, problem, loading, reload } = useLoad(() => getProduct({ id: id ?? "" }), id ?? "", "This product");

  if (!product) {
    return (
      <View className="flex-1 bg-background">
        {loading ? (
          <View>
            <View className="bg-muted" style={{ width: photo, height: photo, alignSelf: "center" }} />
            <View className="gap-item p-inset">
              <View className="h-[28px] w-28 rounded-control bg-muted" />
              <View className="h-[18px] w-64 rounded-control bg-muted" />
            </View>
          </View>
        ) : (
          <Problem message={problem ?? "This product is no longer available."} onRetry={reload} />
        )}
      </View>
    );
  }

  const status =
    product.availability === "out"
      ? "Sold out"
      : product.availability === "low" && product.stockLeft
        ? `Only ${product.stockLeft} left`
        : "Available";
  const footer = 44 + space.item * 2 + insets.bottom;

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingBottom: footer + space.inset }}>
        <View style={{ width: photo, alignSelf: "center" }}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={(event) => setPage(Math.round(event.nativeEvent.contentOffset.x / photo))}
            scrollEventThrottle={32}
            className="bg-muted"
            style={{ width: photo, height: photo }}
          >
            {product.images.map((uri, index) => (
              <Image
                key={uri}
                source={{ uri }}
                style={{ width: photo, height: photo }}
                contentFit="cover"
                transition={200}
                accessibilityLabel={`${product.name}, photo ${index + 1} of ${product.images.length}`}
              />
            ))}
          </ScrollView>
          {product.images.length > 1 ? (
            <View className="flex-row justify-center gap-stack pt-item">
              {product.images.map((uri, index) => (
                <View key={uri} className={cn("h-[6px] w-[6px] rounded-full", index === page ? "bg-primary" : "bg-foreground/20")} />
              ))}
            </View>
          ) : undefined}

          <View className="px-inset pt-inset">
            <Text className="text-[34px] font-extrabold leading-[41px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {formatCedis(product.price)}
            </Text>
            <Text className="mt-inline text-[22px] font-semibold leading-7 text-foreground">{product.name}</Text>
            <Text
              className={cn("mt-stack text-[15px] font-semibold", product.availability === "out" ? "text-destructive" : "text-muted-foreground")}
            >
              {status}
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Sold by ${product.shop.name}`}
              onPress={() => router.push({ pathname: "/shop/[id]", params: { id: product.shop.id } })}
              className="mt-group min-h-[64px] flex-row items-center gap-item rounded-card bg-card p-item active:opacity-70"
            >
              <View className="h-[44px] w-[44px] overflow-hidden rounded-control bg-muted">
                {product.shop.logoUrl ? (
                  <Image source={{ uri: product.shop.logoUrl }} style={{ width: 44, height: 44 }} contentFit="cover" />
                ) : undefined}
              </View>
              <View className="flex-1">
                <Text className="text-[17px] font-semibold text-foreground" numberOfLines={1}>
                  {product.shop.name}
                </Text>
                {product.shop.area ? (
                  <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
                    {product.shop.area}
                  </Text>
                ) : undefined}
              </View>
              <SymbolView
                name={{ ios: "chevron.right", android: "chevron_right", web: "chevron_right" }}
                tintColor={colors.mutedForeground}
                size={20}
              />
            </Pressable>

            {product.description?.trim() ? (
              <Text className="mt-group text-[17px] leading-[22px] text-foreground">{product.description.trim()}</Text>
            ) : undefined}
          </View>
        </View>
      </ScrollView>

      <View
        className="absolute bottom-0 left-0 right-0 border-t-hairline border-foreground/10 bg-background px-inset pt-item"
        style={{ paddingBottom: insets.bottom + space.item }}
      >
        <View style={{ width: "100%", maxWidth: READABLE_WIDTH - space.inset * 2, alignSelf: "center" }}>
          <Button onPress={() => void WebBrowser.openBrowserAsync(product.webUrl)}>
            {product.availability === "out" ? "View on the website" : "Order on the website"}
          </Button>
        </View>
      </View>
    </View>
  );
}
