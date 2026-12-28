import { apiError } from "@/lib/api-route";

/** The plain-language reason a backend function gave for refusing, or the fallback when it gave none. */
export async function functionRefusal(error: unknown, fallback: string): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    try {
      const body = (await context.clone().json()) as { error?: unknown };
      if (typeof body.error === "string" && body.error) return body.error;
    } catch {
      // Not JSON: keep the fallback.
    }
  }
  return fallback;
}

/** A database rule's own message (RAISE EXCEPTION) reaches the buyer; anything else stays an internal error. */
export function refuseOnRule(error: { code?: string; message?: string } | null): void {
  if (!error) return;
  if (error.code === "P0001" && error.message) throw apiError(400, error.message);
  throw error;
}
