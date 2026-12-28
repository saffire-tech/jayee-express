import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { FormScreen } from "@/components/FormScreen";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { RatingInput } from "@/components/ui/RatingInput";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { refusal } from "@/lib/account";
import { reviewProduct } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";

export default function ReviewScreen() {
  const { productId, name, rating: start } = useLocalSearchParams<{ productId: string; name?: string; rating?: string }>();
  const colors = useThemeColors();
  const toast = useToast();
  const [rating, setRating] = useState(Number(start) || 0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!rating) {
      toast.show({ message: "Tap the stars to rate it first" });
      return;
    }
    setBusy(true);
    try {
      await reviewProduct({ id: productId ?? "", rating, ...(comment.trim() ? { comment: comment.trim() } : {}) });
      success();
      toast.show({ message: "Review saved" });
      if (router.canGoBack()) router.back();
    } catch (error) {
      toast.show({ message: refusal(error, "We couldn't save your review. Try again.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen>
      <View className="gap-item">
        <Text accessibilityRole="header" className="text-[22px] font-bold leading-7 text-foreground">
          {name ? `How was ${name}?` : "How was it?"}
        </Text>
        <RatingInput value={rating} onChange={setRating} accessibilityLabel="Your rating" size={40} tint={colors.primary} />
      </View>
      <Input
        value={comment}
        onChangeText={setComment}
        placeholder="Say more, if you like"
        accessibilityLabel="Your review, optional"
        multiline
        maxLength={1000}
        className="min-h-[120px]"
        style={{ textAlignVertical: "top" }}
      />
      <Button disabled={busy} style={{ opacity: busy ? 0.5 : 1 }} onPress={() => void save()}>
        {busy ? "Saving…" : "Save review"}
      </Button>
    </FormScreen>
  );
}
