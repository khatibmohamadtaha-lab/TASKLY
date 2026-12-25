import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });

  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  const { data: release, error } = await supabase
    .from("app_releases")
    .select("version_code, version_name, release_notes, apk_path, sha256, apk_size, published_at")
    .eq("edition", "public")
    .eq("is_published", true)
    .order("version_code", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return Response.json({ error: "Unable to load release" }, { status: 500, headers: cors });
  if (!release) return Response.json({ release: null }, { headers: { ...cors, "Cache-Control": "no-store" } });

  const { data } = supabase.storage.from("taskly-releases").getPublicUrl(release.apk_path);
  return Response.json({
    versionCode: release.version_code,
    versionName: release.version_name,
    releaseNotes: release.release_notes,
    apkUrl: data.publicUrl,
    sha256: release.sha256.toLowerCase(),
    apkSize: release.apk_size,
    publishedAt: release.published_at,
  }, { headers: { ...cors, "Cache-Control": "no-store" } });
});
