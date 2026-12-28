import { Pressable } from "react-native";

import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  selected: boolean;
  /** Greyed out and not selectable, such as a sold-out option. */
  unavailable?: boolean;
  onPress: () => void;
}

/** One of a few options to pick from; the picked one is the strongest on screen. */
export function Choice({ label, selected, unavailable, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !!unavailable }}
      accessibilityLabel={unavailable ? `${label}, sold out` : label}
      disabled={unavailable}
      onPress={() => {
        tick();
        onPress();
      }}
      className={cn(
        "min-h-[44px] min-w-[44px] items-center justify-center rounded-control px-4 active:opacity-70",
        selected ? "bg-primary" : "bg-muted",
      )}
      style={{ opacity: unavailable ? 0.4 : 1 }}
    >
      <Text
        className={cn("text-[15px]", selected ? "font-semibold text-primary-foreground" : "text-foreground")}
        style={unavailable ? { textDecorationLine: "line-through" } : undefined}
      >
        {label}
      </Text>
    </Pressable>
  );
}
