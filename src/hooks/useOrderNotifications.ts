import { cur } from "@/lib/money";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { sendOrderNotification } from "@/lib/pushNotifications";

export const useOrderNotifications = (storeId: string | null, storeOwnerId: string | null, onNewOrder?: () => void) => {
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!storeId) return;

    // Create audio element for notification sound
    audioRef.current = new Audio("https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3");
    audioRef.current.volume = 0.5;

    const channel = supabase
      .channel(`orders-${storeId}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `store_id=eq.${storeId}`,
        },
        async (payload) => {
          const order = payload.new;
          
          // Play notification sound
          audioRef.current?.play().catch(() => {
            // Audio play might fail due to browser autoplay policies
          });

          // Show toast notification
          toast({
            title: "🎉 New Order Received!",
            description: `Order #${order['id'].slice(0, 8)} - ${cur()}${order['total_amount'].toFixed(2)}`,
            duration: 10000,
          });

          // Send push notification to store owner
          if (storeOwnerId) {
            await sendOrderNotification(storeOwnerId, order['id'], order['total_amount']);
          }

          // Callback to refresh orders
          onNewOrder?.();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeId, storeOwnerId, toast, onNewOrder]);
};
