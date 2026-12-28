import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

interface SettingsRowProps {
  label: string;
  /** The current choice, shown at the trailing edge. */
  value?: string;
  onPress: () => void;
  /** Red, for an action that removes something. */
  destructive?: boolean;
  /** Leaves out the arrow, for an action that does not open a screen. */
  plain?: boolean;
}

/** One line of a settings list: the whole row is the target. */
export function SettingsRow({ label, value, onPress, destructive, plain }: SettingsRowProps) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      className="min-h-[52px] flex-row items-center gap-item active:opacity-70"
    >
      <Text className={cn("flex-1 text-[17px]", destructive ? "text-destructive" : "text-foreground")} numberOfLines={1}>
        {label}
      </Text>
      {value ? (
        <Text className="max-w-[50%] text-[17px] text-muted-foreground" numberOfLines={1}>
          {value}
        </Text>
      ) : undefined}
      {plain ? undefined : (
        <SymbolView
          name={{ ios: "chevron.right", android: "chevron_right", web: "chevron_right" }}
          tintColor={colors.mutedForeground}
          size={20}
        />
      )}
    </Pressable>
  );
}

export function RowLine() {
  return <View className="h-hairline bg-foreground/10" />;
}
