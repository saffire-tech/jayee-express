import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { LEGAL_PAGES, LegalPage } from "@/lib/api-schemas/legal";

export const Route = createFileRoute("/api/public/legal/$page")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getLegalPage",
        public: true,
        input: z.object({ page: z.string() }),
        output: LegalPage,
        handler: async ({ input }) => {
          if (input.page !== "privacy" && input.page !== "terms") throw apiError(404, "Page not found");
          return LEGAL_PAGES[input.page];
        },
      }),
    ),
  },
});
