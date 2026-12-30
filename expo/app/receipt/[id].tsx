import { router, useLocalSearchParams } from "expo-router";
import { RefreshControl, ScrollView, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Problem } from "@/components/Problem";
import { RowLine } from "@/components/SettingsRow";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getOrder } from "@/lib/api.gen";
import { directPayName, formatMoney } from "@/lib/format";
import { readable } from "@/lib/layout";
import { placedLabel, receiptText, statusLabel } from "@/lib/orders";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-[44px] flex-row items-center gap-item">
      <Text className="text-[15px] text-muted-foreground">{label}</Text>
      <Text selectable className="flex-1 text-right text-[15px] text-foreground" numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { data: order, problem, loading, refreshing, reload, refresh } = useLoad(() => getOrder({ id: id ?? "" }), id ?? "", "This receipt");

  if (!order) {
    return (
      <View className="flex-1 bg-background p-inset">
        {loading ? (
          <View className="gap-item">
            <View className="h-[34px] w-56 rounded-control bg-muted" />
            <View className="h-[18px] w-40 rounded-control bg-muted" />
            <View className="mt-group h-[44px] rounded-control bg-muted" />
            <View className="h-[44px] rounded-control bg-muted" />
          </View>
        ) : (
          <Problem message={problem ?? "We couldn't find this receipt."} onRetry={reload} />
        )}
      </View>
    );
  }

  // Unpaid and cancelled orders have no receipt; say where the order stands instead.
  const paidHow =
    order.status === "cancelled"
      ? "Cancelled"
      : order.payment.paid
        ? order.payment.direct
          ? `Paid to the shop by ${directPayName()}`
          : "Paid in the app"
        : statusLabel(order.status);

  const share = () =>
    void Share.share({
      message: receiptText(
        { shopName: order.shopName, reference: order.reference, placedAt: order.placedAt, total: order.total, items: order.items, paidHow },
        formatMoney,
      ),
    }).catch(() => {});

  return (
    <ScrollView
      className="bg-background"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      contentContainerStyle={{ ...readable, gap: space.group, padding: space.inset, paddingBottom: insets.bottom + space.group }}
    >
      <View className="gap-inline">
        <Text className="text-[15px] text-muted-foreground">{order.shopName}</Text>
        <Text
          accessibilityRole="header"
          className="text-[34px] font-extrabold leading-[41px] text-foreground"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {formatMoney(order.total)}
        </Text>
        <Text className="text-[15px] text-muted-foreground">{paidHow}</Text>
      </View>

      <View>
        {order.items.map((item, index) => {
          const detail = [item.choice, item.menuDay ? `For ${item.menuDay.toLowerCase()}` : null].filter(Boolean).join(" · ");
          return (
            <View key={item.id}>
              {index > 0 ? <RowLine /> : undefined}
              <View className="min-h-[44px] flex-row gap-item py-item">
                <View className="flex-1 gap-inline">
                  <Text className="text-[17px] leading-[22px] text-foreground">
                    {item.quantity} × {item.name}
                  </Text>
                  <Text className="text-[13px] text-muted-foreground">
                    {detail ? `${detail} · ` : ""}
                    {formatMoney(item.price)} each
                  </Text>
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
          <Text className="text-[17px] font-bold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {formatMoney(order.total)}
          </Text>
        </View>
      </View>

      <View>
        <Line label="Receipt number" value={order.reference} />
        <RowLine />
        <Line label="Date" value={placedLabel(order.placedAt)} />
        <RowLine />
        <Line label={order.delivery.toBuyer ? "Delivered to" : "Collected from"} value={order.delivery.toBuyer ? (order.delivery.landmark ?? "Your delivery place") : order.shopName} />
        {order.delivery.toBuyer && order.delivery.fee !== null ? (
          <>
            <RowLine />
            <Line label={order.delivery.feeIsFinal ? "Rider's fee, paid in cash" : "Rider's fee, about"} value={formatMoney(order.delivery.fee)} />
          </>
        ) : undefined}
      </View>

      <View className="gap-item">
        <Button onPress={share}>Share receipt</Button>
        <Button variant="tinted" onPress={() => router.push({ pathname: "/order/[id]", params: { id: order.id } })}>
          See the order
        </Button>
      </View>
    </ScrollView>
  );
}
