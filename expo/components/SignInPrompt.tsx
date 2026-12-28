import { router } from "expo-router";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

/** Shown in place of a personal screen while nobody is signed in. */
export function SignInPrompt({ message }: { message: string }) {
  return (
    <View className="gap-item">
      <Text className="text-[17px] leading-[22px] text-muted-foreground">{message}</Text>
      <Button onPress={() => router.push({ pathname: "/sign-in", params: { mode: "sign-in" } })}>Sign in</Button>
      <Button variant="tinted" onPress={() => router.push({ pathname: "/sign-in", params: { mode: "create" } })}>
        Create account
      </Button>
    </View>
  );
}
