import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { verifyPayment } from "@/lib/api.gen";
import { useCart } from "@/lib/cart";
import { formatCedis } from "@/lib/format";
import { goToTab } from "@/lib/go";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { space, useThemeColors } from "@/lib/theme";

type Stage = "waiting" | "paid" | "failed" | "slow";

const EVERY_MS = 4000;
// About three minutes of checking, the same as the website.
const MAX_CHECKS = 45;

export default function PayScreen() {
  const { reference, url, amount } = useLocalSearchParams<{ reference: string; url?: string; amount?: string }>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { reload } = useCart();
  const [stage, setStage] = useState<Stage>("waiting");
  const [message, setMessage] = useState("");
  const checks = useRef(0);
  const settled = useRef(false);
  const opened = useRef(false);

  const check = useCallback(async () => {
    if (settled.current || !reference) return;
    try {
      const result = await verifyPayment({ reference });
      if (settled.current) return;
      if (result.state === "paid") {
        settled.current = true;
        success();
        reload();
        setStage("paid");
      } else if (result.state === "failed") {
        settled.current = true;
        reload();
        setMessage(result.message);
        setStage("failed");
      }
    } catch {
      // A dropped connection is not an answer: keep checking.
    }
  }, [reference, reload]);

  const openPage = useCallback(() => {
    if (url) void WebBrowser.openBrowserAsync(url).then(() => void check());
  }, [url, check]);

  useEffect(() => {
    if (!opened.current && url) {
      opened.current = true;
      openPage();
    }
  }, [url, openPage]);

  useEffect(() => {
    if (stage !== "waiting") return;
    const timer = setInterval(() => {
      checks.current += 1;
      if (checks.current > MAX_CHECKS) {
        clearInterval(timer);
        setStage("slow");
        return;
      }
      void check();
    }, EVERY_MS);
    // Coming back from the payment page checks at once.
    const returned = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    void check();
    return () => {
      clearInterval(timer);
      returned.remove();
    };
  }, [stage, check]);

  const total = amount ? formatCedis(Number(amount)) : undefined;
  let body;
  if (stage === "paid") {
    body = (
      <>
        <Text accessibilityRole="header" className="text-[34px] font-extrabold leading-[41px] text-foreground">
          Payment received
        </Text>
        <Text className="text-[17px] leading-[22px] text-muted-foreground">Your order is with the shop. You can follow it under Orders.</Text>
        <Button className="mt-item" onPress={() => goToTab("/orders")}>
          See my orders
        </Button>
      </>
    );
  } else if (stage === "failed") {
    body = (
      <>
        <Text accessibilityRole="header" className="text-[28px] font-extrabold leading-[34px] text-foreground">
          Payment not completed
        </Text>
        <Text className="text-[17px] leading-[22px] text-muted-foreground">
          {message || "You were not charged."} Your cart is still saved.
        </Text>
        <Button className="mt-item" onPress={() => goToTab("/cart")}>
          Back to cart
        </Button>
      </>
    );
  } else if (stage === "slow") {
    body = (
      <>
        <Text accessibilityRole="header" className="text-[28px] font-extrabold leading-[34px] text-foreground">
          Still confirming
        </Text>
        <Text className="text-[17px] leading-[22px] text-muted-foreground">
          We didn't get a confirmation in time. If money left your account, your order appears under Orders within a few minutes and you
          will not be charged twice.
        </Text>
        <Button
          className="mt-item"
          onPress={() => {
            checks.current = 0;
            setStage("waiting");
          }}
        >
          Check again
        </Button>
        <Button variant="tinted" onPress={() => goToTab("/orders")}>
          See my orders
        </Button>
      </>
    );
  } else {
    body = (
      <>
        <View className="flex-row items-center gap-item">
          <ActivityIndicator color={colors.primary} />
          <Text accessibilityRole="header" className="flex-1 text-[28px] font-extrabold leading-[34px] text-foreground">
            {total ? `Paying ${total}` : "Confirming payment"}
          </Text>
        </View>
        <Text className="text-[17px] leading-[22px] text-muted-foreground">
          {url
            ? "Finish paying with Mobile Money or card on the secure payment page, then come back here. This screen updates by itself."
            : "We're checking your recent payment. This screen updates by itself."}
        </Text>
        {url ? (
          <Button className="mt-item" onPress={openPage}>
            Open the payment page
          </Button>
        ) : undefined}
        <Button variant="tinted" onPress={() => void check()}>
          I've paid, check now
        </Button>
        <Button variant="ghost" onPress={() => goToTab("/cart")}>
          Back to cart
        </Button>
      </>
    );
  }

  return (
    <ScrollView
      className="bg-background"
      contentContainerStyle={{ ...readable, gap: space.item, padding: space.margin, paddingTop: space.pause, paddingBottom: insets.bottom + space.group }}
    >
      {body}
    </ScrollView>
  );
}
