import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { CITIES, COUNTRIES } from "@/lib/api-schemas/account";
import { PUBLIC_SITE_URL } from "@/lib/siteUrl";

export const Route = createFileRoute("/api/public/app-info")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getAppInfo",
        public: true,
        output: z.object({
          cities: z.array(z.object({ id: z.string(), description: z.string() })),
          /** The countries an account can belong to; chosen once at sign-up. */
          countries: z.array(z.object({ id: z.string(), name: z.string(), description: z.string() })),
          /** Where the emailed password link opens, so a new password is set on the website. */
          passwordResetUrl: z.string(),
          /** Where the link in a new account's confirmation email opens. */
          siteUrl: z.string(),
        }),
        handler: async () => ({
          cities: CITIES.map((city) => ({ ...city })),
          countries: COUNTRIES.map((c) => ({ id: c.id, name: c.name, description: c.description })),
          passwordResetUrl: `${PUBLIC_SITE_URL}/reset-password`,
          siteUrl: PUBLIC_SITE_URL,
        }),
      }),
    ),
  },
});
