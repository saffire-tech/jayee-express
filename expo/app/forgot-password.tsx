import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { FormScreen } from "@/components/FormScreen";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { sendPasswordReset } from "@/lib/account";
import { getAppInfo } from "@/lib/api.gen";

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState("");

  const send = async () => {
    const address = email.trim();
    if (!address) return setProblem("Enter the email you signed up with.");
    setProblem("");
    setBusy(true);
    try {
      const info = await getAppInfo();
      await sendPasswordReset(address, info.passwordResetUrl);
      setSent(true);
    } catch {
      setProblem("We couldn't send the link. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen>
      <View className="gap-stack">
        <Text accessibilityRole="header" className="text-[28px] font-extrabold italic leading-[34px] text-foreground">
          Reset your password
        </Text>
        <Text className="text-[17px] leading-[22px] text-muted-foreground">
          {sent
            ? "If that email has an account, a link is on its way. Open it to choose a new password, then sign in here."
            : "Enter your email and we'll send you a link to choose a new password."}
        </Text>
      </View>
      {sent ? (
        <Button onPress={() => router.back()}>Back to sign in</Button>
      ) : (
        <View className="gap-item">
          <Input
            accessibilityLabel="Email"
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="send"
            onSubmitEditing={send}
          />
          {problem ? (
            <Text accessibilityRole="alert" className="text-[15px] text-destructive">
              {problem}
            </Text>
          ) : undefined}
          <Button onPress={send} disabled={busy} className={busy ? "opacity-60" : undefined}>
            {busy ? "Sending…" : "Send reset link"}
          </Button>
        </View>
      )}
    </FormScreen>
  );
}
