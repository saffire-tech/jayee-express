import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { CountryPicker } from "@/components/CountryPicker";
import { FormScreen } from "@/components/FormScreen";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { createAccount, useAccount } from "@/lib/account";
import type { Country } from "@/lib/format";
import { getAppInfo } from "@/lib/api.gen";
import { signIn } from "@/lib/supabase-auth";

const MIN_PASSWORD = 6;

/** Says what went wrong in the person's words; the service's own wording never reaches the screen. */
function reason(error: unknown, creating: boolean): string {
  const said = error instanceof Error ? error.message.toLowerCase() : "";
  if (said.includes("invalid login")) return "That email or password isn't right.";
  if (said.includes("not confirmed")) return "Confirm your email first: open the link we sent you, then sign in.";
  if (said.includes("already registered")) return "That email already has an account. Sign in instead.";
  if (said.includes("password")) return `Choose a password with at least ${MIN_PASSWORD} characters.`;
  if (said.includes("email")) return "Check the email address and try again.";
  return creating
    ? "We couldn't create your account. Check your connection and try again."
    : "We couldn't sign you in. Check your connection and try again.";
}

export default function SignInScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const toast = useToast();
  const [creating, setCreating] = useState(params.mode === "create");
  const [fullName, setFullName] = useState("");
  const account = useAccount();
  // Starts on the country this phone is already browsing; locked once the account exists.
  const [country, setCountry] = useState<Country | undefined>(account.country ?? undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [confirmEmail, setConfirmEmail] = useState(false);

  const submit = async () => {
    const address = email.trim();
    if (creating && !fullName.trim()) return setProblem("Enter your name.");
    if (creating && !country) return setProblem("Choose your country.");
    if (!address || !password) return setProblem("Enter your email and password.");
    if (creating && password.length < MIN_PASSWORD) return setProblem(`Choose a password with at least ${MIN_PASSWORD} characters.`);
    setProblem("");
    setBusy(true);
    try {
      if (creating && country) {
        // The confirmation link opens the website; without its address the account is still created.
        const info = await getAppInfo().catch(() => undefined);
        const made = await createAccount(address, password, fullName.trim(), country, info?.siteUrl);
        account.chooseCountry(country);
        if (!made.signedIn) {
          setConfirmEmail(true);
          setCreating(false);
          setPassword("");
          return;
        }
        toast.show({ message: "Account created" });
      } else {
        await signIn(address, password);
        toast.show({ message: "Signed in" });
      }
      if (router.canGoBack()) router.back();
      else router.replace("/");
    } catch (error) {
      setProblem(reason(error, creating));
    } finally {
      setBusy(false);
    }
  };

  const openLegal = (page: "privacy" | "terms") => router.push({ pathname: "/legal/[page]", params: { page } });

  return (
    <FormScreen>
      <View className="gap-stack">
        <Text accessibilityRole="header" className="text-[28px] font-extrabold italic leading-[34px] text-foreground">
          {creating ? "Create your account" : "Welcome back"}
        </Text>
        {confirmEmail ? (
          <Text className="text-[17px] leading-[22px] text-foreground">
            Check your email and open the link we sent to confirm your account, then sign in here.
          </Text>
        ) : undefined}
      </View>

      <View className="gap-item">
        {creating ? (
          <Input
            accessibilityLabel="Full name"
            placeholder="Full name"
            value={fullName}
            onChangeText={setFullName}
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
            returnKeyType="next"
          />
        ) : undefined}
        {creating ? (
          <View className="gap-inline">
            <CountryPicker value={country} onChange={setCountry} disabled={busy} />
            <Text className="text-[13px] leading-[18px] text-muted-foreground">
              You'll see shops, prices and payment options for this country. It can't be changed later.
            </Text>
          </View>
        ) : undefined}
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
          returnKeyType="next"
        />
        <Input
          accessibilityLabel="Password"
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={creating ? "new-password" : "current-password"}
          textContentType={creating ? "newPassword" : "password"}
          autoCapitalize="none"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        {problem ? (
          <Text accessibilityRole="alert" className="text-[15px] text-destructive">
            {problem}
          </Text>
        ) : undefined}
        <Button onPress={submit} disabled={busy} className={busy ? "opacity-60" : undefined}>
          {busy ? (creating ? "Creating account…" : "Signing in…") : creating ? "Create account" : "Sign in"}
        </Button>
        {creating ? (
          <View className="flex-row flex-wrap items-center justify-center">
            <Text className="text-[13px] text-muted-foreground">By creating an account you agree to the </Text>
            <Pressable accessibilityRole="link" onPress={() => openLegal("terms")} hitSlop={12} className="active:opacity-70">
              <Text className="text-[13px] font-semibold text-foreground">Terms</Text>
            </Pressable>
            <Text className="text-[13px] text-muted-foreground"> and </Text>
            <Pressable accessibilityRole="link" onPress={() => openLegal("privacy")} hitSlop={12} className="active:opacity-70">
              <Text className="text-[13px] font-semibold text-foreground">Privacy policy</Text>
            </Pressable>
            <Text className="text-[13px] text-muted-foreground">.</Text>
          </View>
        ) : (
          <Button variant="ghost" onPress={() => router.push({ pathname: "/forgot-password", params: { email: email.trim() } })}>
            Forgot password?
          </Button>
        )}
      </View>

      <Button
        variant="tinted"
        onPress={() => {
          setCreating(!creating);
          setProblem("");
        }}
      >
        {creating ? "I already have an account" : "Create a new account"}
      </Button>
    </FormScreen>
  );
}
