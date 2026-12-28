import { router } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Problem } from "@/components/Problem";
import { RowLine, SettingsRow } from "@/components/SettingsRow";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { refusal, useAccount } from "@/lib/account";
import { checkout, estimateDelivery, type EstimateDeliveryOutput } from "@/lib/api.gen";
import { useCart } from "@/lib/cart";
import { directPayName, formatMoney } from "@/lib/format";
import { goToTab } from "@/lib/go";
import { success } from "@/lib/haptics";
import { readable, READABLE_WIDTH } from "@/lib/layout";
import { space } from "@/lib/theme";

type How = "pickup" | "delivery";

function Amount({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="min-h-[44px] flex-row items-center gap-item">
      <Text className={strong ? "flex-1 text-[17px] font-semibold text-foreground" : "flex-1 text-[17px] text-foreground"}>{label}</Text>
      <Text
        className={strong ? "text-[17px] font-bold text-foreground" : "text-[17px] text-muted-foreground"}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {value}
      </Text>
    </View>
  );
}

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { cart, failed, reload, place } = useCart();
  const { starting, signedIn } = useAccount();
  const [how, setHow] = useState<How>("pickup");
  const [landmark, setLandmark] = useState("");
  const [estimate, setEstimate] = useState<EstimateDeliveryOutput | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const toBuyer = how === "delivery" && !!cart?.deliveryAvailable;
  const latitude = place?.latitude;
  const longitude = place?.longitude;
  useEffect(() => {
    setEstimate(undefined);
    if (!toBuyer || latitude === undefined || longitude === undefined) return;
    let live = true;
    estimateDelivery({ latitude, longitude })
      .then((result) => {
        if (live) setEstimate(result);
      })
      .catch(() => {
        // The estimate is a guide only; checkout still works without it.
      });
    return () => {
      live = false;
    };
  }, [toBuyer, latitude, longitude]);

  // Checkout belongs to a signed-in buyer; anyone else is sent to the cart, which asks them to sign in.
  useEffect(() => {
    if (!starting && !signedIn) goToTab("/cart");
  }, [starting, signedIn]);

  if (!cart) {
    return (
      <View className="flex-1 bg-background p-inset">
        {failed ? (
          <Problem message="We couldn't load your cart. Check your connection and try again." onRetry={reload} />
        ) : (
          <View className="gap-item">
            <View className="h-[44px] rounded-control bg-muted" />
            <View className="h-[20px] w-56 rounded-control bg-muted" />
            <View className="h-[20px] w-40 rounded-control bg-muted" />
          </View>
        )}
      </View>
    );
  }

  const missingPlace = toBuyer && !place;
  const blocked = cart.blocker ?? (cart.lines.length === 0 ? "Your cart is empty." : null);
  const mainLabel = busy ? "Placing your order…" : cart.payInApp > 0 ? `Pay ${formatMoney(cart.payInApp)}` : "Place order";

  const submit = async () => {
    if (missingPlace) {
      toast.show({ message: "Choose where your order should be delivered" });
      return;
    }
    setBusy(true);
    try {
      const result = await checkout({
        delivery:
          toBuyer && place
            ? { type: "delivery", latitude: place.latitude, longitude: place.longitude, ...(landmark.trim() ? { landmark: landmark.trim() } : {}) }
            : { type: "pickup" },
      });
      reload();
      if (result.payment) {
        router.replace({
          pathname: "/pay",
          params: { reference: result.payment.reference, url: result.payment.url, amount: String(result.payment.amount) },
        });
        return;
      }
      if (result.problem) {
        toast.show({ message: `Your ${directPayName()} orders are placed. ${result.problem}`, duration: 7000 });
      } else {
        success();
        toast.show({ message: `Order placed. You'll see the shop's ${directPayName()} number once they confirm.` });
      }
      goToTab("/orders");
    } catch (error) {
      toast.show({ message: refusal(error, "We couldn't place your order. Check your connection and try again.") });
      reload();
    } finally {
      setBusy(false);
    }
  };

  const bar = 44 + space.item * 2 + insets.bottom;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View className="flex-1 bg-background">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ ...readable, gap: space.group, padding: space.inset, paddingBottom: bar + space.group }}
        >
          <View className="gap-item">
            <SegmentedControl<How>
              options={[
                { label: "Pick up", value: "pickup" },
                { label: "Deliver to me", value: "delivery" },
              ]}
              value={toBuyer ? "delivery" : "pickup"}
              onChange={(next) => {
                if (next === "delivery" && !cart.deliveryAvailable) {
                  toast.show({ message: cart.deliveryNote ?? "Delivery is not available for this cart." });
                  return;
                }
                setHow(next);
              }}
            />
            {!cart.deliveryAvailable && cart.deliveryNote ? (
              <Text className="text-[15px] leading-5 text-muted-foreground">{cart.deliveryNote}</Text>
            ) : !toBuyer ? (
              <Text className="text-[15px] leading-5 text-muted-foreground">You collect your order from the shop.</Text>
            ) : undefined}
          </View>

          {toBuyer ? (
            <View className="gap-item">
              <View>
                <SettingsRow label="Deliver to" value={place?.name ?? "Choose"} onPress={() => router.push("/delivery-place")} />
                <RowLine />
              </View>
              <Input
                value={landmark}
                onChangeText={setLandmark}
                placeholder="Landmark, such as near the main gate"
                accessibilityLabel="Landmark for the rider, optional"
                maxLength={200}
                returnKeyType="done"
              />
              {estimate ? (
                <View className="gap-inline">
                  <Text className="text-[17px] text-foreground">
                    Delivery about <Text className="text-[17px] font-bold text-foreground">{formatMoney(estimate.total)}</Text>, paid to the rider in cash
                  </Text>
                  {estimate.shops.length > 1
                    ? estimate.shops.map((shop) => (
                        <Text key={shop.name} className="text-[13px] text-muted-foreground">
                          {shop.name}: {shop.km} km, about {formatMoney(shop.fee)}
                        </Text>
                      ))
                    : undefined}
                  <Text className="text-[13px] leading-[18px] text-muted-foreground">
                    The shop's rider confirms the final fee, which may differ by up to {formatMoney(estimate.adjust)}.
                  </Text>
                </View>
              ) : (
                <Text className="text-[15px] leading-5 text-muted-foreground">
                  Delivery is paid to the shop's rider in cash, not in the app.
                </Text>
              )}
            </View>
          ) : undefined}

          <View>
            <Amount label={`Items (${cart.itemCount})`} value={formatMoney(cart.subtotal)} />
            {cart.payToShops > 0 && cart.payInApp > 0 ? (
              <>
                <RowLine />
                <Amount label="Paid in the app now" value={formatMoney(cart.payInApp)} />
              </>
            ) : undefined}
            {cart.payToShops > 0 ? (
              <>
                <RowLine />
                <Amount label={`Paid to the shop by ${directPayName()}`} value={formatMoney(cart.payToShops)} />
              </>
            ) : undefined}
            <RowLine />
            <Amount label="Total" value={formatMoney(cart.subtotal)} strong />
            {cart.payToShops > 0 ? (
              <Text className="pt-stack text-[13px] leading-[18px] text-muted-foreground">
                {cart.directShopNames.join(", ")} {cart.directShopNames.length > 1 ? "take" : "takes"} payment directly by {directPayName()}. Their number
                appears on your order once they confirm it.
              </Text>
            ) : undefined}
            {blocked ? <Text className="pt-item text-[15px] leading-5 text-destructive">{blocked}</Text> : undefined}
          </View>
        </ScrollView>

        <View
          className="absolute bottom-0 left-0 right-0 border-t-hairline border-foreground/10 bg-background px-inset pt-item"
          style={{ paddingBottom: insets.bottom + space.item }}
        >
          <View style={{ width: "100%", maxWidth: READABLE_WIDTH - space.inset * 2, alignSelf: "center" }}>
            <Button disabled={busy || !!blocked} style={{ opacity: busy || blocked ? 0.5 : 1 }} onPress={() => void submit()}>
              {mainLabel}
            </Button>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
