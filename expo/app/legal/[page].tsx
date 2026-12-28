import { Stack, useLocalSearchParams } from "expo-router";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Problem } from "@/components/Problem";
import { Text } from "@/components/ui/Text";
import { getLegalPage, type GetLegalPageOutput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

type Block = GetLegalPageOutput["blocks"][number];

function BlockView({ block }: { block: Block }) {
  if (block.kind === "heading") {
    return (
      <Text accessibilityRole="header" className="pt-group text-[22px] font-bold leading-[28px] text-foreground">
        {block.text}
      </Text>
    );
  }
  if (block.kind === "subheading") {
    return (
      <Text accessibilityRole="header" className="pt-item text-[17px] font-semibold leading-[22px] text-foreground">
        {block.text}
      </Text>
    );
  }
  if (block.kind === "bullets") {
    return (
      <View className="gap-stack pt-stack">
        {block.items.map((item, index) => (
          <View key={index} className="flex-row gap-stack">
            <Text className="text-[17px] leading-[24px] text-muted-foreground">•</Text>
            <Text className="flex-1 text-[17px] leading-[24px] text-muted-foreground">{item}</Text>
          </View>
        ))}
      </View>
    );
  }
  // A kind this version of the app has not met still reads as plain text.
  return <Text className="pt-stack text-[17px] leading-[24px] text-muted-foreground">{block.text}</Text>;
}

export default function LegalScreen() {
  const { page } = useLocalSearchParams<{ page: string }>();
  const insets = useSafeAreaInsets();
  const name = page === "terms" ? "Terms of service" : "Privacy policy";
  const { data, problem, loading, reload } = useLoad(() => getLegalPage({ page: page ?? "privacy" }), `legal-${page}`, name);

  const empty =
    loading && !data ? (
      <View className="gap-item pt-group">
        {Array.from({ length: 10 }, (_, i) => (
          <View key={i} className={i % 4 === 0 ? "h-[22px] w-40 rounded-control bg-muted" : "h-[16px] rounded-control bg-muted"} />
        ))}
      </View>
    ) : problem ? (
      <Problem message={problem} onRetry={reload} />
    ) : undefined;

  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <FlatList<Block>
        className="bg-background"
        data={data?.blocks ?? []}
        keyExtractor={(_, index) => String(index)}
        renderItem={({ item }) => <BlockView block={item} />}
        ListHeaderComponent={
          data ? <Text className="text-[13px] text-muted-foreground">{data.updated}</Text> : undefined
        }
        ListEmptyComponent={empty}
        contentContainerStyle={{
          ...readable,
          paddingTop: space.inset,
          paddingHorizontal: space.inset,
          paddingBottom: insets.bottom + space.group,
        }}
      />
    </>
  );
}
