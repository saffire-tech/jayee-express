import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import type { Country } from "@/lib/format";
import { tick } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export const COUNTRY_CHOICES: { id: Country; name: string; description: string }[] = [
  { id: "GH", name: "Ghana", description: "Prices in Ghana cedis (₵)" },
  { id: "KE", name: "Kenya", description: "Prices in Kenyan shillings (KSh)" },
];

/** Ghana or Kenya, as two large rows. Used at sign-up and on the one-time country screen. */
export function CountryPicker({ value, onChange, disabled }: { value: Country | undefined; onChange: (country: Country) => void; disabled?: boolean }) {
  const colors = useThemeColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Country" className="gap-item">
      {COUNTRY_CHOICES.map((country) => {
        const on = country.id === value;
        return (
          <Pressable
            key={country.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: Boolean(disabled) }}
            accessibilityLabel={`${country.name}, ${country.description}`}
            disabled={disabled}
            onPress={() => {
              tick();
              onChange(country.id);
            }}
            className={cn("min-h-[64px] flex-row items-center gap-item rounded-card px-4 py-3 active:opacity-80", on ? "bg-primary/15" : "bg-card")}
          >
            <View className="flex-1">
              <Text className="text-[17px] font-semibold text-foreground">{country.name}</Text>
              <Text className="text-[15px] text-muted-foreground">{country.description}</Text>
            </View>
            {on ? (
              <SymbolView name={{ ios: "checkmark.circle.fill", android: "check_circle", web: "check_circle" }} tintColor={colors.primary} size={24} />
            ) : undefined}
          </Pressable>
        );
      })}
    </View>
  );
}
