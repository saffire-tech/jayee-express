import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Problem } from "@/components/Problem";
import { ProductTile, ProductTileSkeleton, type ProductItem } from "@/components/ProductTile";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { listProducts } from "@/lib/api.gen";
import { useProductGrid } from "@/lib/grid";
import { readable } from "@/lib/layout";
import { cn } from "@/lib/utils";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const ALL = "All";

export default function ShopScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const colors = useThemeColors();
  const { columns, gap, tile } = useProductGrid();
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(ALL);

  // Wait for a pause in typing before asking for results.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 350);
    return () => clearTimeout(timer);
  }, [typed]);

  const { country } = useAccount();
  const { data, problem, loading, refreshing, reload, refresh } = useLoad(
    () => listProducts({ ...(search ? { search } : {}), ...(category !== ALL ? { category } : {}), ...(country ? { country } : {}) }),
    `${country ?? ""}|${search}|${category}`,
    "Products",
  );
  const products = data?.products ?? [];
  const categories = [ALL, ...(data?.categories ?? [])];
  const waiting = loading && !data;

  const header = (
    <View style={{ paddingBottom: space.inset }}>
      <Text accessibilityRole="header" className="text-[34px] font-extrabold italic leading-[41px] text-foreground">
        Products
      </Text>
      <View className="mt-item flex-row items-center rounded-control bg-input pl-item">
        <SymbolView name={{ ios: "magnifyingglass", android: "search", web: "search" }} tintColor={colors.mutedForeground} size={20} />
        <Input
          className="flex-1 bg-transparent pl-stack"
          value={typed}
          onChangeText={setTyped}
          placeholder="Search products"
          placeholderTextColor={colors.mutedForeground}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Search products"
        />
      </View>
      {categories.length > 2 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ marginHorizontal: -space.inset, marginTop: space.item }}
          contentContainerStyle={{ paddingHorizontal: space.inset, gap: space.stack }}
        >
          {categories.map((name) => {
            const selected = name === category;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setCategory(name)}
                className={cn(
                  "min-h-[44px] min-w-[44px] items-center justify-center rounded-control px-inset active:opacity-70",
                  selected ? "bg-primary" : "bg-secondary",
                )}
              >
                <Text className={cn("text-[15px] font-semibold", selected ? "text-primary-foreground" : "text-foreground")}>
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : undefined}
    </View>
  );

  const empty = waiting ? (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
      {Array.from({ length: columns * 3 }, (_, i) => (
        <ProductTileSkeleton key={i} width={tile} />
      ))}
    </View>
  ) : problem ? (
    <Problem message={problem} onRetry={reload} />
  ) : (
    <View className="items-center py-pause">
      <Text className="text-center text-[17px] text-muted-foreground">
        {search ? `Nothing matches “${search}”.` : "No products here yet."}
      </Text>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList<ProductItem>
        key={columns}
        className="bg-background"
        data={waiting || (problem && !products.length) ? [] : products}
        keyExtractor={(item) => item.id}
        numColumns={columns}
        columnWrapperStyle={{ gap }}
        renderItem={({ item }) => <ProductTile product={item} width={tile} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
        contentContainerStyle={{
          ...readable,
          paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
          paddingHorizontal: space.inset,
          paddingBottom: clearance + space.inset,
          rowGap: space.margin,
        }}
      />
    </KeyboardAvoidingView>
  );
}
