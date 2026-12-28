import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";

interface Props {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** What is being counted, for VoiceOver: "Quantity of Blue kettle". */
  label: string;
}

/** Minus, the count, plus: each button a full 44 pt target. */
export function QuantityControl({ value, onChange, min = 1, max = 99, label }: Props) {
  const colors = useThemeColors();
  const step = (by: number) => {
    const next = Math.min(max, Math.max(min, value + by));
    if (next === value) return;
    tick();
    onChange(next);
  };
  const button = (by: 1 | -1) => {
    const off = by > 0 ? value >= max : value <= min;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={by > 0 ? `One more, ${label}` : `One fewer, ${label}`}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={() => step(by)}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-50"
        style={{ opacity: off ? 0.35 : 1 }}
      >
        <SymbolView
          name={by > 0 ? { ios: "plus", android: "add", web: "add" } : { ios: "minus", android: "remove", web: "remove" }}
          tintColor={colors.foreground}
          size={20}
        />
      </Pressable>
    );
  };
  return (
    <View className="flex-row items-center rounded-control bg-muted">
      {button(-1)}
      <Text className="min-w-[28px] text-center text-[17px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
      {button(1)}
    </View>
  );
}
