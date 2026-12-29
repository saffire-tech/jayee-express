import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Choice } from "@/components/Choice";
import { Problem } from "@/components/Problem";
import { QuantityControl } from "@/components/QuantityControl";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { refusal, useAccount } from "@/lib/account";
import { getProduct } from "@/lib/api.gen";
import { useCart } from "@/lib/cart";
import { formatMoney } from "@/lib/format";
import { success } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { cn } from "@/lib/utils";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function ProductScreen() {
  // `line` is set when the screen was opened from the cart to choose an option for an item already in it.
  const { id, line } = useLocalSearchParams<{ id: string; line?: string }>();
  const toast = useToast();
  const { signedIn, country } = useAccount();
  const cart = useCart();
  const [option, setOption] = useState<string | undefined>(undefined);
  const [day, setDay] = useState<string | undefined>(undefined);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const photo = Math.min(width, READABLE_WIDTH);
  const [page, setPage] = useState(0);
  const { data: product, problem, loading, reload } = useLoad(() => getProduct({ id: id ?? "", ...(country ? { country } : {}) }), `${country ?? "GH"}-${id ?? ""}`, "This product");

  const defaultDay = product?.defaultDay ?? product?.orderDays[0]?.date;
  useEffect(() => {
    if (defaultDay) setDay((current) => current ?? defaultDay);
  }, [defaultDay]);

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
  const hasOptions = product.options.length > 0;
  const soldOut = hasOptions ? product.options.every((o) => !o.available) : product.availability === "out";
  const needsOption = hasOptions && !option;

  const act = async () => {
    if (!signedIn) {
      router.push({ pathname: "/sign-in", params: { mode: "sign-in" } });
      return;
    }
    if (needsOption) {
      toast.show({ message: "Choose an option first" });
      return;
    }
    setBusy(true);
    try {
      if (line && option) {
        await cart.choose(line, option);
        if (router.canGoBack()) router.back();
        return;
      }
      await cart.add({ productId: product.id, quantity, ...(option ? { variantId: option } : {}), ...(day ? { menuDate: day } : {}) });
      success();
      toast.show({ message: "Added to cart", action: { label: "View cart", onPress: () => router.navigate("/cart") } });
    } catch (error) {
      toast.show({ message: refusal(error, "We couldn't add this to your cart. Try again.") });
    } finally {
      setBusy(false);
    }
  };
  const actionLabel = soldOut
    ? "Sold out"
    : !signedIn
      ? "Sign in to order"
      : busy
        ? "Saving…"
        : line
          ? "Save choice"
          : `Add to cart · ${formatMoney(product.price * quantity)}`;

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
              {formatMoney(product.price)}
            </Text>
            <Text className="mt-inline text-[22px] font-semibold leading-7 text-foreground">{product.name}</Text>
            <Text
              className={cn("mt-stack text-[15px] font-semibold", product.availability === "out" ? "text-destructive" : "text-muted-foreground")}
            >
              {status}
            </Text>

            {hasOptions ? (
              <View className="mt-group gap-item">
                <Text accessibilityRole="header" className="text-[15px] font-semibold text-foreground">
                  Choose an option
                </Text>
                <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-stack">
                  {product.options.map((o) => (
                    <Choice key={o.id} label={o.label} selected={o.id === option} unavailable={!o.available} onPress={() => setOption(o.id)} />
                  ))}
                </View>
              </View>
            ) : undefined}

            {product.orderDays.length > 0 && !line ? (
              <View className="mt-group gap-item">
                <Text accessibilityRole="header" className="text-[15px] font-semibold text-foreground">
                  Which day?
                </Text>
                <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-stack">
                  {product.orderDays.map((d) => (
                    <Choice key={d.date} label={d.label} selected={d.date === day} onPress={() => setDay(d.date)} />
                  ))}
                </View>
              </View>
            ) : undefined}

            {!soldOut && !line ? (
              <View className="mt-group flex-row items-center justify-between gap-item">
                <Text className="flex-1 text-[17px] text-foreground">Quantity</Text>
                <QuantityControl value={quantity} onChange={setQuantity} label={product.name} />
              </View>
            ) : undefined}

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
          <Button disabled={soldOut || busy} onPress={() => void act()} style={{ opacity: soldOut || busy ? 0.5 : 1 }}>
            {actionLabel}
          </Button>
        </View>
      </View>
    </View>
  );
}
