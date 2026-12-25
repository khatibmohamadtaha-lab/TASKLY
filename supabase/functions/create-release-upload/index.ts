import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://localhost",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return Response.json({ error: "Sign-in required" }, { status: 401 });

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const admin = createClient(url, service, { auth: { persistSession: false } });

  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) return Response.json({ error: "Invalid session" }, { status: 401 });

  const { data: role } = await admin.from("creator_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (role?.role !== "owner") return Response.json({ error: "Creator access required" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const versionCode = Number(body?.versionCode);
  const versionName = String(body?.versionName ?? "").trim();
  const fileName = String(body?.fileName ?? "taskly.apk").replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!Number.isSafeInteger(versionCode) || versionCode < 1 || !versionName || versionName.length > 40) {
    return Response.json({ error: "Invalid version metadata" }, { status: 400 });
  }

  const path = `public/${versionCode}-${crypto.randomUUID()}-${fileName}`;
  const { data, error } = await admin.storage.from("taskly-releases").createSignedUploadUrl(path, { upsert: false });
  if (error || !data) return Response.json({ error: "Could not create upload URL" }, { status: 500 });
  return Response.json({ path, signedUrl: data.signedUrl, token: data.token }, { headers: cors });
});
