import { router } from "expo-router";
import { Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Problem } from "@/components/Problem";
import { RowLine, SettingsRow } from "@/components/SettingsRow";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/account";
import { readable } from "@/lib/layout";
import { signOut } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

function BrowseAndLegalRows() {
  return (
    <View>
      <SettingsRow label="Shops" onPress={() => router.push("/shops")} />
      <RowLine />
      <SettingsRow label="Privacy policy" onPress={() => router.push({ pathname: "/legal/[page]", params: { page: "privacy" } })} />
      <RowLine />
      <SettingsRow label="Terms of service" onPress={() => router.push({ pathname: "/legal/[page]", params: { page: "terms" } })} />
    </View>
  );
}

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const toast = useToast();
  const { starting, signedIn, email, profile, profileFailed, reloadProfile } = useAccount();

  const leave = async () => {
    await signOut();
    toast.show({ message: "Signed out" });
  };

  let body;
  if (starting || (signedIn && !profile && !profileFailed)) {
    body = (
      <View className="gap-item">
        <View className="h-[28px] w-48 rounded-control bg-muted" />
        <View className="h-[16px] w-56 rounded-control bg-muted" />
        <View className="mt-group h-[52px] rounded-control bg-muted" />
        <View className="h-[52px] rounded-control bg-muted" />
        <View className="h-[52px] rounded-control bg-muted" />
      </View>
    );
  } else if (!signedIn) {
    body = (
      <View className="gap-group">
        <View className="gap-item">
          <Text className="text-[17px] leading-[22px] text-muted-foreground">
            Sign in to keep your details in one place and shop with the same account you use on the website.
          </Text>
          <Button onPress={() => router.push({ pathname: "/sign-in", params: { mode: "sign-in" } })}>Sign in</Button>
          <Button variant="tinted" onPress={() => router.push({ pathname: "/sign-in", params: { mode: "create" } })}>
            Create account
          </Button>
        </View>
        <BrowseAndLegalRows />
      </View>
    );
  } else if (!profile) {
    body = <Problem message="We couldn't load your details. Check your connection and try again." onRetry={reloadProfile} />;
  } else {
    body = (
      <View className="gap-group">
        <View className="gap-inline">
          <Text className="text-[22px] font-bold leading-[28px] text-foreground" numberOfLines={2}>
            {profile.fullName || "Add your name"}
          </Text>
          <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
            {email}
          </Text>
        </View>
        <View>
          <SettingsRow label="Name and phone" value={profile.phone} onPress={() => router.push("/edit-profile")} />
          <RowLine />
          <SettingsRow label="Area" value={profile.area ?? "Not set"} onPress={() => router.push("/choose-area")} />
          {profile.country === "GH" ? (
            <>
              <RowLine />
              <SettingsRow label="City" value={profile.city ?? "Not set"} onPress={() => router.push("/select-city")} />
            </>
          ) : undefined}
          <RowLine />
          <SettingsRow
            label="Country"
            value={profile.country === "KE" ? "Kenya" : profile.country === "GH" ? "Ghana" : "Not set"}
            plain
            onPress={() =>
              profile.country
                ? toast.show({ message: "Your country was chosen when you joined and can't be changed." })
                : router.push("/select-country")
            }
          />
        </View>
        <View>
          <SettingsRow label="Purchase history" onPress={() => router.push("/purchases")} />
        </View>
        <BrowseAndLegalRows />
        <View>
          <SettingsRow label="Sign out" plain onPress={leave} />
          <RowLine />
          <SettingsRow label="Delete account" destructive onPress={() => router.push("/delete-account")} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      className="bg-background"
      contentContainerStyle={{
        ...readable,
        paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
        paddingHorizontal: space.inset,
        paddingBottom: clearance + space.inset,
      }}
    >
      <Text accessibilityRole="header" className="pb-item text-[34px] font-extrabold italic leading-[41px] text-foreground">
        Menu
      </Text>
      {body}
    </ScrollView>
  );
}
