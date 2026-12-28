import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CountryPicker } from "@/components/CountryPicker";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { refusal, useAccount } from "@/lib/account";
import { updateMyProfile } from "@/lib/api.gen";
import type { Country } from "@/lib/format";
import { readable } from "@/lib/layout";
import { signOut } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

/**
 * Asked once. A signed-in person locks their country here; a visitor picks which
 * country's shops to browse on this phone.
 */
export default function SelectCountryScreen() {
  const insets = useSafeAreaInsets();
  const { signedIn, profile, country, applyProfile, chooseCountry } = useAccount();
  const [selected, setSelected] = useState<Country | undefined>(country ?? undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const locking = signedIn && Boolean(profile) && !profile?.country;

  const save = async () => {
    if (!selected) return;
    setProblem("");
    setBusy(true);
    try {
      if (locking) applyProfile(await updateMyProfile({ country: selected }));
      chooseCountry(selected);
      router.replace("/");
    } catch (error) {
      setProblem(refusal(error, "We couldn't save your country. Check your connection and try again."));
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
          {locking ? "Choose your country" : "Where are you shopping?"}
        </Text>
        <Text className="text-[17px] leading-[22px] text-muted-foreground">
          {locking
            ? "You'll only see shops, prices and payment options for this country. This can't be changed later."
            : "You'll see shops and prices for this country. Your account's country is chosen when you sign up."}
        </Text>
      </View>
      <View className="gap-item">
        <CountryPicker value={selected} onChange={setSelected} disabled={busy} />
        {problem ? (
          <Text accessibilityRole="alert" className="text-[15px] text-destructive">
            {problem}
          </Text>
        ) : undefined}
        <Button onPress={save} disabled={!selected || busy} className={!selected || busy ? "opacity-60" : undefined}>
          {busy ? "Saving…" : locking ? "Confirm country" : "Continue"}
        </Button>
        {locking ? (
          <Button variant="ghost" onPress={() => void signOut()}>
            Sign out instead
          </Button>
        ) : undefined}
      </View>
    </ScrollView>
  );
}
