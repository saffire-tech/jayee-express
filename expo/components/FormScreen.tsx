import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

/** A screen under the system bar that holds fields: it scrolls, and moves out of the keyboard's way. */
export function FormScreen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          ...readable,
          gap: space.group,
          paddingTop: space.inset,
          paddingHorizontal: space.inset,
          paddingBottom: insets.bottom + space.group,
        }}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
