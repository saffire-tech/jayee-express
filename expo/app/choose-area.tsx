import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Pressable, SectionList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Problem } from "@/components/Problem";
import { FormScreen } from "@/components/FormScreen";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { refusal, useAccount } from "@/lib/account";
import { listAreas, updateMyProfile } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function ChooseAreaScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const { profile, signedIn, starting, applyProfile } = useAccount();
  const city = profile?.city ?? undefined;
  const { data, problem, loading, reload } = useLoad(
    () => listAreas({ ...(city ? { city } : {}), ...(profile?.country ? { country: profile.country } : {}) }),
    `areas-${profile?.country ?? ""}-${city ?? ""}`,
    "Areas",
  );
  const [saving, setSaving] = useState<string | undefined>(undefined);
  const current = saving ?? profile?.area ?? undefined;
  const [town, setTown] = useState(profile?.area ?? "");

  useEffect(() => {
    if (!starting && !signedIn) router.replace("/");
  }, [starting, signedIn]);

  const choose = async (area: string) => {
    if (saving) return;
    tick();
    setSaving(area);
    try {
      applyProfile(await updateMyProfile({ area }));
      if (router.canGoBack()) router.back();
    } catch (error) {
      toast.show({ message: refusal(error, "We couldn't save your area. Try again.") });
    } finally {
      setSaving(undefined);
    }
  };

  const sections = (data?.groups ?? []).map((group) => ({ title: group.name, data: group.areas }));

  const empty =
    loading && !data ? (
      <View className="gap-item">
        {Array.from({ length: 8 }, (_, i) => (
          <View key={i} className="h-[20px] w-48 rounded-control bg-muted" />
        ))}
      </View>
    ) : problem ? (
      <Problem message={problem} onRetry={reload} />
    ) : (
      <Text className="py-pause text-center text-[17px] text-muted-foreground">No areas are listed for your city yet.</Text>
    );

  // Every Kenyan town is accepted, not only the suggestions in the area list.
  if (profile?.country === "KE") return (
    <FormScreen>
      <Text accessibilityRole="header" className="text-[28px] font-bold text-foreground">Your town or neighbourhood</Text>
      <Text className="text-[17px] text-muted-foreground">Shodel is available throughout Kenya. Enter your town or neighbourhood so shops and riders know where you are.</Text>
      <Input accessibilityLabel="Town or neighbourhood" placeholder="Town or neighbourhood in Kenya" value={town} onChangeText={setTown} maxLength={80} />
      <Button disabled={!town.trim() || Boolean(saving)} onPress={() => void choose(town.trim())}>{saving ? "Saving…" : "Save area"}</Button>
    </FormScreen>
  );
  return (
    <SectionList
      className="bg-background"
      sections={sections}
      keyExtractor={(item, index) => `${item}-${index}`}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => (
        <Text accessibilityRole="header" className="pb-stack pt-group text-[13px] font-semibold text-muted-foreground">
          {section.title}
        </Text>
      )}
      renderItem={({ item }) => {
        const on = item === current;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={item}
            onPress={() => void choose(item)}
            className="min-h-[48px] flex-row items-center gap-item active:opacity-70"
          >
            <Text className={on ? "flex-1 text-[17px] font-semibold text-foreground" : "flex-1 text-[17px] text-foreground"}>
              {item}
            </Text>
            {on ? (
              <SymbolView name={{ ios: "checkmark", android: "check", web: "check" }} tintColor={colors.primary} size={20} />
            ) : undefined}
          </Pressable>
        );
      }}
      ItemSeparatorComponent={() => <View className="h-hairline bg-foreground/10" />}
      ListEmptyComponent={empty}
      contentContainerStyle={{
        ...readable,
        paddingHorizontal: space.inset,
        paddingTop: sections.length ? 0 : space.inset,
        paddingBottom: insets.bottom + space.group,
      }}
    />
  );
}
