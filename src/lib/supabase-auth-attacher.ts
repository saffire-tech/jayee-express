import { createMiddleware } from "@tanstack/react-start";

// Sends the signed-in user's access token with every server-function call,
// replacing the header supabase.functions.invoke used to add.
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  // Loaded lazily: the browser client must not be constructed at module scope on the server runtime.
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return next(token ? { headers: { Authorization: `Bearer ${token}` } } : {});
});
