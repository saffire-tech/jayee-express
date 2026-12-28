import { z } from "zod/v4";

import { COUNTRIES, isCountry } from "@/lib/money";

export { COUNTRIES };
export const COUNTRY_IDS = ["GH", "KE"] as const;

/** The Ghanaian cities people can shop in (Kenya has no city split). The website's city page and the phone both read this list. */
export const CITIES = [{ id: "Accra", description: "Greater Accra Region" }] as const;

export const CITY_IDS = CITIES.map((city) => city.id) as string[];

/** The signed-in person's own details as the phone shows and edits them. */
export const Profile = z.object({
  fullName: z.string(),
  phone: z.string(),
  area: z.string().nullable(),
  city: z.string().nullable(),
  /** "GH" or "KE"; null until chosen, then locked. */
  country: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  suspended: z.boolean(),
});

export type ProfileRow = {
  full_name: string | null;
  phone: string | null;
  campus: string | null;
  city: string | null;
  country?: string | null;
  avatar_url: string | null;
  is_suspended: boolean | null;
};

export const PROFILE_COLUMNS = "full_name, phone, campus, city, country, avatar_url, is_suspended";

export function toProfile(row: ProfileRow | null): z.infer<typeof Profile> {
  return {
    fullName: row?.full_name ?? "",
    phone: row?.phone ?? "",
    area: row?.campus || null,
    city: row?.city ?? null,
    country: isCountry(row?.country) ? row.country : null,
    avatarUrl: row?.avatar_url ?? null,
    suspended: row?.is_suspended === true,
  };
}

/** The area reserved for SCS Corner members; it is chosen and verified on the website only. */
export const WEBSITE_ONLY_AREA = "SMSH";

export const AreaGroup = z.object({ name: z.string(), areas: z.array(z.string()) });
