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
  const path = String(body?.path ?? "");
  const versionCode = Number(body?.versionCode);
  const versionName = String(body?.versionName ?? "").trim();
  const releaseNotes = String(body?.releaseNotes ?? "");
  if (!path.startsWith("public/") || path.includes("..") || !Number.isSafeInteger(versionCode) ||
      versionCode < 1 || !versionName || versionName.length > 40 || releaseNotes.length > 10000) {
    return Response.json({ error: "Invalid release metadata" }, { status: 400 });
  }

  const { data: file, error: downloadError } = await admin.storage.from("taskly-releases").download(path);
  if (downloadError || !file || file.size < 4 || file.size > 104857600) {
    return Response.json({ error: "APK not found or file size is invalid" }, { status: 400 });
  }
  const bytes = await file.arrayBuffer();
  const signature = new Uint8Array(bytes.slice(0, 4));
  if (signature[0] !== 0x50 || signature[1] !== 0x4b) {
    return Response.json({ error: "Uploaded file is not a valid ZIP/APK container" }, { status: 400 });
  }
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const sha256 = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");

  const { error: insertError } = await admin.from("app_releases").insert({
    edition: "public",
    version_code: versionCode,
    version_name: versionName,
    release_notes: releaseNotes,
    apk_path: path,
    sha256,
    apk_size: file.size,
    is_published: true,
    published_at: new Date().toISOString(),
  });
  if (insertError) return Response.json({ error: "Release could not be published. Check that versionCode is unique." }, { status: 409 });
  return Response.json({ published: true, versionCode, versionName, sha256 }, { headers: cors });
});
