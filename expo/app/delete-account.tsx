import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { FormScreen } from "@/components/FormScreen";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { refusal, useAccount } from "@/lib/account";
import { deleteMyAccount } from "@/lib/api.gen";
import { signOut } from "@/lib/supabase-auth";
import { cn } from "@/lib/utils";

const WORD = "DELETE";

export default function DeleteAccountScreen() {
  const toast = useToast();
  const { signedIn, starting } = useAccount();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const ready = typed.trim().toUpperCase() === WORD && !busy;

  useEffect(() => {
    if (!starting && !signedIn && !busy) router.replace("/");
  }, [starting, signedIn, busy]);

  const remove = async () => {
    if (!ready) return;
    setProblem("");
    setBusy(true);
    try {
      await deleteMyAccount({ confirm: WORD });
      await signOut();
      toast.show({ message: "Your account was deleted" });
      router.replace("/");
    } catch (error) {
      setProblem(refusal(error, "We couldn't delete your account. Check your connection and try again."));
      setBusy(false);
    }
  };

  return (
    <FormScreen>
      <View className="gap-item">
        <Text className="text-[17px] leading-[24px] text-foreground">
          Deleting your account removes your name, phone number, email and sign-in for good. It cannot be undone.
        </Text>
        <Text className="text-[17px] leading-[24px] text-muted-foreground">
          Records of past orders are kept without your details, and any shop you run is closed.
        </Text>
      </View>
      <View className="gap-item">
        <Text className="text-[15px] text-muted-foreground">Type {WORD} to confirm</Text>
        <Input
          accessibilityLabel={`Type ${WORD} to confirm`}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        {problem ? (
          <Text accessibilityRole="alert" className="text-[15px] text-destructive">
            {problem}
          </Text>
        ) : undefined}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={remove}
          className={cn(
            "min-h-[44px] items-center justify-center rounded-control bg-destructive px-4 py-3 active:opacity-80",
            !ready && "opacity-40",
          )}
        >
          <Text className="font-semibold text-destructive-foreground">{busy ? "Deleting…" : "Delete my account"}</Text>
        </Pressable>
      </View>
    </FormScreen>
  );
}
