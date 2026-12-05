import { supabase } from "@/integrations/supabase/client";

export interface Service {
  id: string; store_id: string; name: string; description: string | null; image_url: string | null;
  price: number; duration_min: number; deposit: number; is_active: boolean; sort_order: number;
}
export interface ServiceSettings {
  store_id: string; queue_enabled: boolean; slots_enabled: boolean;
  open_time: string; close_time: string; open_days: number[]; slot_capacity: number;
}
export interface Booking {
  id: string; store_id: string; service_id: string; customer_id: string; kind: "queue" | "slot";
  booking_date: string; slot_start: string | null; queue_number: number | null; status: string;
  price: number; deposit_amount: number; created_at: string; called_at: string | null; sort_at: string | null;
}

// New tables are not in the generated types yet, so these calls go through an untyped client.
export const db = supabase as any;

export const STATUS_LABEL: Record<string, string> = {
  pending_deposit: "Waiting for deposit",
  waiting: "In line",
  called: "Your turn",
  served: "Done",
  no_show: "Missed",
  cancelled: "Cancelled",
};

export const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "");
