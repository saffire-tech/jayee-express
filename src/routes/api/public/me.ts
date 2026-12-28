import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import { CITY_IDS, Profile, PROFILE_COLUMNS, toProfile, WEBSITE_ONLY_AREA, type ProfileRow } from "@/lib/api-schemas/account";

export const Route = createFileRoute("/api/public/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMyProfile",
        output: Profile,
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("user_id", userId).maybeSingle();
          if (error) throw error;
          return toProfile(data as ProfileRow | null);
        },
      }),
      apiPatch({
        name: "updateMyProfile",
        input: z.object({
          fullName: z.string().trim().min(1).max(100).optional(),
          phone: z.string().trim().max(20).optional(),
          area: z.string().trim().max(80).nullable().optional(),
          city: z.string().optional(),
        }),
        output: Profile,
        handler: async ({ input, supabase, userId }) => {
          if (input.city !== undefined && !CITY_IDS.includes(input.city)) throw apiError(400, "We don't serve that city yet.");
          const current = await supabase.from("profiles").select("campus").eq("user_id", userId).maybeSingle();
          if (current.error) throw current.error;
          if (input.area === WEBSITE_ONLY_AREA && current.data?.campus !== WEBSITE_ONLY_AREA) {
            throw apiError(400, "That area can only be chosen on the website.");
          }
          const changes: { full_name?: string; phone?: string; campus?: string | null; city?: string } = {};
          if (input.fullName !== undefined) changes.full_name = input.fullName;
          if (input.phone !== undefined) changes.phone = input.phone;
          if (input.area !== undefined) changes.campus = input.area || null;
          if (input.city !== undefined) changes.city = input.city;
          const saved = current.data
            ? await supabase.from("profiles").update(changes).eq("user_id", userId).select(PROFILE_COLUMNS).single()
            : await supabase.from("profiles").insert({ ...changes, user_id: userId }).select(PROFILE_COLUMNS).single();
          if (saved.error) throw saved.error;
          return toProfile(saved.data as ProfileRow);
        },
      }),
      apiDelete({
        name: "deleteMyAccount",
        // The phone sends this only after the person types the word, so a stray call cannot delete an account.
        input: z.object({ confirm: z.literal("DELETE") }),
        output: z.object({ deleted: z.boolean() }),
        handler: async ({ userId }) => {
          const { deleteAccount } = await import("@/lib/accountDeletion.server");
          await deleteAccount(userId);
          return { deleted: true };
        },
      }),
    ),
  },
});
