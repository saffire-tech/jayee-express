import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Problem } from "@/components/Problem";
import { RowLine } from "@/components/SettingsRow";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { refusal } from "@/lib/account";
import { cancelOrder, confirmOrderReceived, getOrder, type GetOrderOutput } from "@/lib/api.gen";
import { directPayName, formatMoney } from "@/lib/format";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { placedLabel, statusLabel, timeLeft } from "@/lib/orders";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Order = GetOrderOutput;

function Heading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="pb-stack text-[13px] font-semibold text-muted-foreground">
      {children}
    </Text>
  );
}

/** A value the buyer copies into their mobile money app: press and hold to copy. */
function Detail({ label, value, note }: { label: string; value: string; note?: string | null }) {
  return (
    <View className="min-h-[52px] justify-center py-stack">
      <Text className="text-[13px] text-muted-foreground">{label}</Text>
      <Text selectable className="text-[22px] font-bold leading-7 text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
      {note ? <Text className="text-[13px] text-muted-foreground">{note}</Text> : undefined}
    </View>
  );
}

function Cancel({ order, onDone }: { order: Order; onDone: () => void }) {
  const toast = useToast();
  const [now, setNow] = useState(() => Date.now());
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const until = order.cancelUntil;

  useEffect(() => {
    if (!until) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until]);

  const left = until ? timeLeft(until, now) : undefined;
  if (!left) return undefined;

  const cancel = async () => {
    setBusy(true);
    try {
      await cancelOrder({ id: order.id });
      toast.show({ message: order.payment.direct ? "Order cancelled" : "Order cancelled. Your refund is being processed." });
      onDone();
    } catch (error) {
      toast.show({ message: refusal(error, "We couldn't cancel this order. Try again.") });
    } finally {
      setBusy(false);
      setAsking(false);
    }
  };

  return (
    <View className="gap-item">
      {asking ? (
        <>
          <Text className="text-[17px] leading-[22px] text-foreground">Cancel this order? This can't be undone.</Text>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void cancel()}
            className="min-h-[44px] items-center justify-center rounded-control bg-destructive px-4 active:opacity-80"
            style={{ opacity: busy ? 0.5 : 1 }}
          >
            <Text className="font-semibold text-destructive-foreground">{busy ? "Cancelling…" : "Yes, cancel the order"}</Text>
          </Pressable>
          <Button variant="tinted" disabled={busy} onPress={() => setAsking(false)}>
            Keep the order
          </Button>
        </>
      ) : (
        <>
          <Pressable accessibilityRole="button" onPress={() => setAsking(true)} className="min-h-[44px] justify-center active:opacity-70">
            <Text className="text-[17px] text-destructive">Cancel order</Text>
          </Pressable>
          <Text className="text-[13px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            You can cancel for another {left}.
          </Text>
        </>
      )}
    </View>
  );
}

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const { data: order, problem, loading, refreshing, reload, refresh } = useLoad(() => getOrder({ id: id ?? "" }), id ?? "", "This order");
  const [confirming, setConfirming] = useState(false);

  // Returning from writing a review, or from the phone's dialler, shows the latest state.
  useFocusEffect(
    useCallback(() => {
      reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]),
  );

  if (!order) {
    return (
      <View className="flex-1 bg-background p-inset">
        {loading ? (
          <View className="gap-item">
            <View className="h-[34px] w-56 rounded-control bg-muted" />
            <View className="h-[18px] w-40 rounded-control bg-muted" />
            <View className="mt-group h-[56px] rounded-control bg-muted" />
            <View className="h-[56px] rounded-control bg-muted" />
          </View>
        ) : (
          <Problem message={problem ?? "We couldn't find this order."} onRetry={reload} />
        )}
      </View>
    );
  }

  const received = async () => {
    setConfirming(true);
    try {
      await confirmOrderReceived({ id: order.id });
      success();
      toast.show({ message: "Thanks. Your order is complete." });
      reload();
    } catch (error) {
      toast.show({ message: refusal(error, "We couldn't confirm that. Try again.") });
    } finally {
      setConfirming(false);
    }
  };

  const momo = order.payment.momo;
  const { delivery } = order;

  return (
    <ScrollView
      className="bg-background"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      contentContainerStyle={{ ...readable, gap: space.group, padding: space.inset, paddingBottom: insets.bottom + space.group }}
    >
      <View className="gap-inline">
        <Text accessibilityRole="header" className="text-[34px] font-extrabold leading-[41px] text-foreground">
          {order.nextStep ?? statusLabel(order.status)}
        </Text>
        <Text className="text-[15px] text-muted-foreground">
          {order.shopName} · {order.reference} · {placedLabel(order.placedAt)}
        </Text>
      </View>

      {delivery.canConfirmReceived ? (
        <View className="gap-item">
          <Text className="text-[17px] leading-[22px] text-foreground">The rider marked this order as delivered.</Text>
          <Button disabled={confirming} style={{ opacity: confirming ? 0.5 : 1 }} onPress={() => void received()}>
            {confirming ? "Saving…" : "I've received it"}
          </Button>
        </View>
      ) : undefined}

      {momo ? (
        <View>
          <Heading>{`Pay ${order.shopName} by ${momo.network === "Airtel Money" ? momo.network : directPayName()}`}</Heading>
          <Detail label={`Number · ${momo.network}`} value={momo.number} note={momo.accountName ? `Name: ${momo.accountName}` : null} />
          <RowLine />
          <Detail label="Amount" value={formatMoney(momo.amount)} />
          <RowLine />
          <Detail label="Reference" value={momo.reference} />
          <Text className="py-item text-[13px] leading-[18px] text-muted-foreground">
            Press and hold a value to copy it. Send the amount to the number with the reference; the shop marks your order as paid once
            they receive it.
          </Text>
          <Button
            variant="tinted"
            onPress={() =>
              void Share.share({
                message: `${directPayName()}: ${momo.number} (${momo.network}) · Amount: ${formatMoney(momo.amount)} · Reference: ${momo.reference}`,
              }).catch(() => {})
            }
          >
            Share payment details
          </Button>
        </View>
      ) : undefined}

      <View>
        <Heading>Items</Heading>
        {order.items.map((item, index) => {
          const detail = [item.choice, item.menuDay ? `For ${item.menuDay.toLowerCase()}` : null].filter(Boolean).join(" · ");
          return (
            <View key={item.id}>
              {index > 0 ? <RowLine /> : undefined}
              <View className="flex-row gap-item py-item">
                <View className="h-[56px] w-[56px] overflow-hidden rounded-control border-hairline border-foreground/10 bg-muted">
                  {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={{ width: 56, height: 56 }} contentFit="cover" /> : undefined}
                </View>
                <View className="flex-1 gap-inline">
                  <Text className="text-[17px] leading-[22px] text-foreground" numberOfLines={2}>
                    {item.quantity} × {item.name}
                  </Text>
                  {detail ? <Text className="text-[13px] text-muted-foreground">{detail}</Text> : undefined}
                  {item.canReview ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: "/review",
                          params: { productId: item.productId, name: item.name, rating: String(item.myRating ?? 0) },
                        })
                      }
                      className="min-h-[44px] justify-center active:opacity-70"
                    >
                      <Text className="text-[15px] font-semibold text-primary">
                        {item.myRating ? `You rated it ${item.myRating} of 5. Change` : "Write a review"}
                      </Text>
                    </Pressable>
                  ) : undefined}
                </View>
                <Text className="text-[17px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {formatMoney(item.price * item.quantity)}
                </Text>
              </View>
            </View>
          );
        })}
        <RowLine />
        <View className="min-h-[52px] flex-row items-center">
          <Text className="flex-1 text-[17px] font-semibold text-foreground">Total</Text>
          <Text className="text-[22px] font-extrabold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {formatMoney(order.total)}
          </Text>
        </View>
        <Text className="text-[15px] leading-5 text-muted-foreground">{order.payment.note}</Text>
      </View>

      <View>
        <Heading>{delivery.toBuyer ? "Delivery" : "Pickup"}</Heading>
        {delivery.toBuyer ? (
          <View className="gap-inline">
            {delivery.stage ? <Text className="text-[17px] text-foreground">{delivery.stage}</Text> : undefined}
            {delivery.landmark ? <Text className="text-[15px] text-muted-foreground">Landmark: {delivery.landmark}</Text> : undefined}
            {delivery.fee !== null ? (
              <Text className="text-[15px] leading-5 text-muted-foreground">
                {delivery.feeIsFinal ? "Rider's fee" : "Rider's fee, about"} {formatMoney(delivery.fee)}, paid to the rider in cash
              </Text>
            ) : (
              <Text className="text-[15px] leading-5 text-muted-foreground">The rider's fee is paid to them in cash.</Text>
            )}
            {delivery.riderPhone ? (
              <Button variant="tinted" className="mt-item" onPress={() => void Linking.openURL(`tel:${delivery.riderPhone}`).catch(() => {})}>
                {`Call ${delivery.riderName ?? "the rider"}`}
              </Button>
            ) : undefined}
          </View>
        ) : (
          <Text className="text-[17px] leading-[22px] text-foreground">Collect this order from {order.shopName}.</Text>
        )}
      </View>

      <Cancel order={order} onDone={reload} />
    </ScrollView>
  );
}
