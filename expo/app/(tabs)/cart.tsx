import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback } from "react";
import { FlatList, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Problem } from "@/components/Problem";
import { QuantityControl } from "@/components/QuantityControl";
import { SignInPrompt } from "@/components/SignInPrompt";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { type CartLine, useCart } from "@/lib/cart";
import { formatCedis } from "@/lib/format";
import { readable } from "@/lib/layout";
import { space, useThemeColors } from "@/lib/theme";

function Line({ line }: { line: CartLine }) {
  const colors = useThemeColors();
  const { setQuantity, remove } = useCart();
  const open = () => router.push({ pathname: "/product/[id]", params: { id: line.productId } });
  const detail = [line.choice, line.menuDay ? `For ${line.menuDay.toLowerCase()}` : null].filter(Boolean).join(" · ");
  return (
    <View className="flex-row gap-item py-item">
      <Pressable accessibilityRole="button" accessibilityLabel={line.name} onPress={open} className="active:opacity-70">
        <View className="h-[72px] w-[72px] overflow-hidden rounded-control border-hairline border-foreground/10 bg-muted">
          {line.imageUrl ? <Image source={{ uri: line.imageUrl }} style={{ width: 72, height: 72 }} contentFit="cover" /> : undefined}
        </View>
      </Pressable>
      <View className="flex-1 gap-inline">
        <Text className="text-[17px] leading-[22px] text-foreground" numberOfLines={2}>
          {line.name}
        </Text>
        {detail ? (
          <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
            {detail}
          </Text>
        ) : undefined}
        {!line.available ? (
          <Text className="text-[13px] font-semibold text-destructive">No longer available</Text>
        ) : line.needsChoice ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/product/[id]", params: { id: line.productId, line: line.id } })}
            className="min-h-[44px] justify-center active:opacity-70"
          >
            <Text className="text-[15px] font-semibold text-primary">Choose an option to continue</Text>
          </Pressable>
        ) : undefined}
        <View className="mt-inline flex-row items-center justify-between gap-item">
          <Text className="flex-1 text-[17px] font-bold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {formatCedis(line.lineTotal)}
          </Text>
          {line.available ? (
            <QuantityControl value={line.quantity} onChange={(q) => setQuantity(line, q)} label={line.name} />
          ) : undefined}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${line.name}`}
            onPress={() => remove(line)}
            className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-50"
          >
            <SymbolView name={{ ios: "trash", android: "delete", web: "delete" }} tintColor={colors.mutedForeground} size={20} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { starting, signedIn } = useAccount();
  const { cart, failed, reload } = useCart();

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const title = (
    <Text accessibilityRole="header" className="pb-item text-[34px] font-extrabold italic leading-[41px] text-foreground">
      Cart
    </Text>
  );

  const empty =
    !starting && !signedIn ? (
      <SignInPrompt message="Sign in to add things to your cart and order from shops near you." />
    ) : failed && !cart ? (
      <Problem message="We couldn't load your cart. Check your connection and try again." onRetry={reload} />
    ) : !cart ? (
      <View className="gap-item">
        {Array.from({ length: 3 }, (_, i) => (
          <View key={i} className="flex-row gap-item">
            <View className="h-[72px] w-[72px] rounded-control bg-muted" />
            <View className="flex-1 gap-stack">
              <View className="h-[18px] w-48 rounded-control bg-muted" />
              <View className="h-[18px] w-20 rounded-control bg-muted" />
            </View>
          </View>
        ))}
      </View>
    ) : (
      <View className="gap-item">
        <Text className="text-[17px] leading-[22px] text-muted-foreground">Things you add from a product page wait here until you check out.</Text>
        <Button onPress={() => router.navigate("/")}>Browse products</Button>
      </View>
    );

  const lines = cart?.lines ?? [];
  const footer =
    cart && lines.length ? (
      <View className="gap-item pt-group">
        <View className="flex-row items-baseline justify-between">
          <Text className="text-[17px] text-muted-foreground">Total</Text>
          <Text className="text-[28px] font-extrabold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {formatCedis(cart.subtotal)}
          </Text>
        </View>
        {cart.blocker ? <Text className="text-[15px] leading-5 text-destructive">{cart.blocker}</Text> : undefined}
        {cart.pendingPaymentReference ? (
          <Button
            variant="tinted"
            onPress={() => router.push({ pathname: "/pay", params: { reference: cart.pendingPaymentReference ?? "" } })}
          >
            Check my payment
          </Button>
        ) : undefined}
        <Button disabled={!!cart.blocker} style={{ opacity: cart.blocker ? 0.5 : 1 }} onPress={() => router.push("/checkout")}>
          Checkout
        </Button>
      </View>
    ) : undefined;

  return (
    <FlatList
      className="bg-background"
      data={lines}
      keyExtractor={(line) => line.id}
      renderItem={({ item }) => <Line line={item} />}
      ItemSeparatorComponent={() => <View className="h-hairline bg-foreground/10" />}
      ListHeaderComponent={title}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      contentContainerStyle={{
        ...readable,
        paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
        paddingHorizontal: space.inset,
        paddingBottom: clearance + space.inset,
      }}
    />
  );
}
