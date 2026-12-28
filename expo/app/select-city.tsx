import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Problem } from "@/components/Problem";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { refusal, useAccount } from "@/lib/account";
import { getAppInfo, updateMyProfile } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { signOut } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

export default function SelectCityScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { profile, signedIn, starting, applyProfile } = useAccount();
  const { data, problem, loading, reload } = useLoad(() => getAppInfo(), "app-info", "Cities");
  const cities = data?.cities ?? [];
  const [selected, setSelected] = useState<string | undefined>(profile?.city ?? undefined);
  const [busy, setBusy] = useState(false);
  const [saveProblem, setSaveProblem] = useState("");

  // With one city to choose from, it is already picked.
  useEffect(() => {
    if (!selected && cities.length === 1) setSelected(cities[0]?.id);
  }, [cities, selected]);

  useEffect(() => {
    if (!starting && !signedIn) router.replace("/");
  }, [starting, signedIn]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  const save = async () => {
    if (!selected) return;
    setSaveProblem("");
    setBusy(true);
    try {
      applyProfile(await updateMyProfile({ city: selected }));
      leave();
    } catch (error) {
      setSaveProblem(refusal(error, "We couldn't save your city. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      className="bg-background"
      contentContainerStyle={{
        ...readable,
        gap: space.group,
        paddingTop: space.inset,
        paddingHorizontal: space.inset,
        paddingBottom: insets.bottom + space.group,
      }}
    >
      <View className="gap-stack">
        <Text accessibilityRole="header" className="text-[28px] font-extrabold italic leading-[34px] text-foreground">
          Where are you shopping from?
        </Text>
        <Text className="text-[17px] leading-[22px] text-muted-foreground">
          You'll see shops and products from this city only. You can change it later from your account.
        </Text>
      </View>

      {loading && !data ? (
        <View className="gap-item">
          <View className="h-[64px] rounded-card bg-muted" />
        </View>
      ) : problem ? (
        <Problem message={problem} onRetry={reload} />
      ) : (
        <View className="gap-item">
          {cities.map((city) => {
            const on = city.id === selected;
            return (
              <Pressable
                key={city.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${city.id}, ${city.description}`}
                onPress={() => {
                  tick();
                  setSelected(city.id);
                }}
                className={cn(
                  "min-h-[64px] flex-row items-center gap-item rounded-card px-4 py-3 active:opacity-80",
                  on ? "bg-primary/15" : "bg-card",
                )}
              >
                <View className="flex-1">
                  <Text className="text-[17px] font-semibold text-foreground">{city.id}</Text>
                  <Text className="text-[15px] text-muted-foreground">{city.description}</Text>
                </View>
                {on ? (
                  <SymbolView
                    name={{ ios: "checkmark.circle.fill", android: "check_circle", web: "check_circle" }}
                    tintColor={colors.primary}
                    size={24}
                  />
                ) : undefined}
              </Pressable>
            );
          })}
          {saveProblem ? (
            <Text accessibilityRole="alert" className="text-[15px] text-destructive">
              {saveProblem}
            </Text>
          ) : undefined}
          <Button onPress={save} disabled={!selected || busy} className={!selected || busy ? "opacity-60" : undefined}>
            {busy ? "Saving…" : "Continue"}
          </Button>
          {profile && !profile.city ? (
            <Button variant="ghost" onPress={() => void signOut()}>
              Sign out instead
            </Button>
          ) : undefined}
        </View>
      )}
    </ScrollView>
  );
}
