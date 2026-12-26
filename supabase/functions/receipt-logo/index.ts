import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
const json = (error: string, status: number) => new Response(JSON.stringify({ error }), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json("Method not allowed", 405);
  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json("Sign in required", 401);
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return json("Sign in required", 401);
    const input = z.object({ url: z.string().url().max(2048) }).safeParse(await req.json());
    if (!input.success) return json("Invalid logo URL", 400);
    const url = new URL(input.data.url);
    // Restrict to existing public store images, with no redirects or arbitrary network access.
    if (url.protocol !== "https:" || url.hostname !== "cdn.jayeeexpress.com" || url.port || url.username || url.password || !url.pathname.startsWith("/stores/") || url.search) return json("Unsupported logo URL", 400);
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000) });
    if (!response.ok) return json("Could not load store logo", 502);
    const type = response.headers.get("Content-Type")?.split(";")[0] ?? "";
    if (!["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(type)) return json("Unsupported logo format", 400);
    const max = 6 * 1024 * 1024;
    if (Number(response.headers.get("Content-Length")) > max) return json("Logo too large", 413);
    const reader = response.body!.getReader(); const chunks: Uint8Array[] = []; let size = 0;
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      size += value.length;
      if (size > max) { await reader.cancel(); return json("Logo too large", 413); }
      chunks.push(value);
    }
    // functions.invoke parses only octet-stream/PDF responses as Blob.
    return new Response(new Blob(chunks, { type }), { headers: { ...corsHeaders, "Content-Type": "application/octet-stream", "Cache-Control": "private, max-age=3600" } });
  } catch { return json("Could not load store logo", 502); }
});
