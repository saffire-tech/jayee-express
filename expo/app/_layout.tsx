// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import Constants from "expo-constants";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme } from "nativewind";
import { useLayoutEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LovableApiGate } from "../components/lovable-api-gate";
import { LovablePreviewErrorReporter } from "../components/lovable-preview-error-reporter";
import { isEmbeddedWeb, LovablePreviewSafeArea } from "../components/lovable-preview-safe-area";
import { LovablePreviewTextSelection } from "../components/lovable-preview-text-selection";
import { LovableSimulatorGuard } from "../components/lovable-simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { ExpandHost } from "../components/ui/ExpandCard";
import { AccountProvider, CountryScope } from "../lib/account";
import { CartProvider } from "../lib/cart";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { navigationThemes, palette, useAppColorScheme } from "../lib/theme";
import { ToastHost } from "../components/ui/Toast";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};

const userInterfaceStyle = Constants.expoConfig?.userInterfaceStyle ?? "light";

// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context("./", true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`)) ? group : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();

  useLayoutEffect(() => {
    // Native applies app.json's userInterfaceStyle itself; on web nothing reads it, so seed NativeWind's store.
    if (Platform.OS !== "web") return;
    colorScheme.set(userInterfaceStyle === "automatic" ? "system" : userInterfaceStyle);
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  const colors = palette[scheme];
  // Product and shop pages keep the system bar for its back button and nothing else.
  const detailOptions = {
    headerShown: true,
    title: "",
    headerShadowVisible: false,
    headerTintColor: colors.foreground,
    headerStyle: { backgroundColor: colors.background },
    contentStyle: { backgroundColor: colors.background },
  };

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  if (!entranceReady) return null;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style="auto" />
                <ExpandHost>
                  <LovableApiGate>
                    <AccountProvider>
                      <CountryScope>
                      <CartProvider>
                      <Stack
                        screenOptions={{
                          headerShown: false,
                          ...platformStackOptions,
                        }}
                      >
                        <Stack.Screen name="(tabs)" />
                        <Stack.Screen name="product/[id]" options={detailOptions} />
                        <Stack.Screen name="shop/[id]" options={detailOptions} />
                        <Stack.Screen name="sign-in" options={detailOptions} />
                        <Stack.Screen name="forgot-password" options={detailOptions} />
                        <Stack.Screen name="select-city" options={detailOptions} />
                        <Stack.Screen name="select-country" options={{ ...detailOptions, gestureEnabled: false, headerBackVisible: false }} />
                        <Stack.Screen name="edit-profile" options={{ ...detailOptions, title: "Your details" }} />
                        <Stack.Screen name="choose-area" options={{ ...detailOptions, title: "Your area" }} />
                        <Stack.Screen name="legal/[page]" options={detailOptions} />
                        <Stack.Screen name="checkout" options={{ ...detailOptions, title: "Checkout" }} />
                        <Stack.Screen name="delivery-place" options={{ ...detailOptions, title: "Deliver to" }} />
                        <Stack.Screen name="pay" options={{ ...detailOptions, title: "Payment", gestureEnabled: false, headerBackVisible: false }} />
                        <Stack.Screen name="order/[id]" options={{ ...detailOptions, title: "Order" }} />
                        <Stack.Screen name="shops" options={{ ...detailOptions, title: "Shops" }} />
                        <Stack.Screen name="purchases" options={{ ...detailOptions, title: "Purchase history" }} />
                        <Stack.Screen name="receipt/[id]" options={{ ...detailOptions, title: "Receipt" }} />
                        <Stack.Screen name="review" options={{ ...detailOptions, title: "Your review" }} />
                        <Stack.Screen name="delete-account" options={{ ...detailOptions, title: "Delete account" }} />
                      </Stack>
                      </CartProvider>
                      </CountryScope>
                    </AccountProvider>
                  </LovableApiGate>
                </ExpandHost>
                <ToastHost />
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
