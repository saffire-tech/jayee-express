import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { FormScreen } from "@/components/FormScreen";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { refusal, useAccount } from "@/lib/account";
import { updateMyProfile } from "@/lib/api.gen";

export default function EditProfileScreen() {
  const toast = useToast();
  const { profile, signedIn, starting, applyProfile } = useAccount();
  const [fullName, setFullName] = useState(profile?.fullName ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [filled, setFilled] = useState(profile !== undefined);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  // Opened straight from a link, the details arrive a moment after the screen does.
  useEffect(() => {
    if (filled || !profile) return;
    setFullName(profile.fullName);
    setPhone(profile.phone);
    setFilled(true);
  }, [profile, filled]);

  useEffect(() => {
    if (!starting && !signedIn) router.replace("/");
  }, [starting, signedIn]);

  const save = async () => {
    if (!fullName.trim()) return setProblem("Enter your name.");
    setProblem("");
    setBusy(true);
    try {
      applyProfile(await updateMyProfile({ fullName: fullName.trim(), phone: phone.trim() }));
      toast.show({ message: "Details saved" });
      if (router.canGoBack()) router.back();
    } catch (error) {
      setProblem(refusal(error, "We couldn't save your details. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen>
      <View className="gap-item">
        <View className="gap-inline">
          <Text className="text-[13px] text-muted-foreground">Full name</Text>
          <Input
            accessibilityLabel="Full name"
            value={fullName}
            onChangeText={setFullName}
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
          />
        </View>
        <View className="gap-inline">
          <Text className="text-[13px] text-muted-foreground">Phone number</Text>
          <Input
            accessibilityLabel="Phone number"
            value={phone}
            onChangeText={setPhone}
            autoComplete="tel"
            textContentType="telephoneNumber"
            keyboardType="phone-pad"
            maxLength={20}
          />
        </View>
        {problem ? (
          <Text accessibilityRole="alert" className="text-[15px] text-destructive">
            {problem}
          </Text>
        ) : undefined}
        <Button onPress={save} disabled={busy || !filled} className={busy || !filled ? "opacity-60" : undefined}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </View>
    </FormScreen>
  );
}
