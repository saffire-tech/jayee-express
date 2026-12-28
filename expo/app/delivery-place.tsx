import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Problem } from "@/components/Problem";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { listDeliveryPlaces } from "@/lib/api.gen";
import { useCart } from "@/lib/cart";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { findMe, locationAvailable, locationNotAskedYet } from "@/lib/location";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function DeliveryPlaceScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const { place, setPlace } = useCart();
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [locating, setLocating] = useState(false);
  // Shown once before the system asks, so the reason comes first.
  const [explaining, setExplaining] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 350);
    return () => clearTimeout(timer);
  }, [typed]);

  const { data, problem, loading, reload } = useLoad(() => listDeliveryPlaces(search ? { search } : {}), `places-${search}`, "Places");

  const done = (next: { name: string; latitude: number; longitude: number }) => {
    tick();
    setPlace(next);
    if (router.canGoBack()) router.back();
  };

  const locate = async () => {
    setExplaining(false);
    setLocating(true);
    const answer = await findMe();
    setLocating(false);
    if (answer === "denied") {
      toast.show({ message: "Location is off for Shodel. Turn it on in Settings, or pick a place below." });
    } else if (answer === "unavailable") {
      toast.show({ message: "We couldn't find where you are. Pick a place below instead." });
    } else {
      done({ name: "My current location", ...answer });
    }
  };

  const startWithMine = async () => {
    if (await locationNotAskedYet()) setExplaining(true);
    else void locate();
  };

  if (explaining) {
    return (
      <View className="flex-1 justify-center gap-item bg-background px-margin" style={{ paddingBottom: insets.bottom + space.group }}>
        <Text accessibilityRole="header" className="text-[28px] font-extrabold leading-[34px] text-foreground">
          Deliver to where you are
        </Text>
        <Text className="text-[17px] leading-[22px] text-muted-foreground">
          Shodel reads your location once, now, to show the shop's rider where to bring your order and to estimate the delivery cost. You
          can also pick a place from the list instead.
        </Text>
        <Button className="mt-item" onPress={() => void locate()}>
          Continue
        </Button>
      </View>
    );
  }

  const header = (
    <View className="gap-item pb-item">
      <Input
        value={typed}
        onChangeText={setTyped}
        placeholder="Search for a place"
        accessibilityLabel="Search for a place"
        autoCorrect={false}
        returnKeyType="search"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !locationAvailable || locating }}
        disabled={!locationAvailable || locating}
        onPress={() => void startWithMine()}
        className="min-h-[52px] flex-row items-center gap-item active:opacity-70"
        style={{ opacity: locationAvailable ? 1 : 0.5 }}
      >
        <SymbolView name={{ ios: "location.fill", android: "my_location", web: "my_location" }} tintColor={colors.primary} size={22} />
        <View className="flex-1">
          <Text className="text-[17px] font-semibold text-primary">Use my current location</Text>
          {!locationAvailable ? (
            <Text className="text-[13px] text-muted-foreground">Update the app to use this. You can pick a place below.</Text>
          ) : undefined}
        </View>
        {locating ? <ActivityIndicator color={colors.primary} /> : undefined}
      </Pressable>
      <View className="h-hairline bg-foreground/10" />
    </View>
  );

  const empty =
    loading && !data ? (
      <View className="gap-item pt-item">
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} className="h-[20px] w-56 rounded-control bg-muted" />
        ))}
      </View>
    ) : problem ? (
      <Problem message={problem} onRetry={reload} />
    ) : (
      <Text className="py-group text-[17px] leading-[22px] text-muted-foreground">
        {search ? `No saved place matches "${search}". Use your current location instead.` : "No saved places yet. Use your current location."}
      </Text>
    );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        className="bg-background"
        data={data?.places ?? []}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ItemSeparatorComponent={() => <View className="h-hairline bg-foreground/10" />}
        renderItem={({ item }) => {
          const on = place?.name === item.name && place.latitude === item.latitude;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={item.name}
              onPress={() => done({ name: item.name, latitude: item.latitude, longitude: item.longitude })}
              className="min-h-[48px] flex-row items-center gap-item active:opacity-70"
            >
              <Text className={on ? "flex-1 text-[17px] font-semibold text-foreground" : "flex-1 text-[17px] text-foreground"}>{item.name}</Text>
              {on ? <SymbolView name={{ ios: "checkmark", android: "check", web: "check" }} tintColor={colors.primary} size={20} /> : undefined}
            </Pressable>
          );
        }}
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: insets.bottom + space.group }}
      />
    </KeyboardAvoidingView>
  );
}
