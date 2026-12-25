export interface UpdateManifest {
  versionCode: number;
  versionName: string;
  releaseNotes: string;
  apkUrl: string;
  sha256: string;
}
export interface AppVersion { versionCode: number; versionName: string; }

const SUPABASE_RELEASE_HOST = 'tuwqjjvjdxatsdatcaid.supabase.co';

export function getManifestUrl(repository: string): string {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) throw new Error('The public GitHub repository must use owner/repository format.');
  return `https://github.com/${repository}/releases/latest/download/latest.json`;
}

export function parseUpdateManifest(text: string, repository: string): UpdateManifest {
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('The update manifest must be a JSON object.');
  const record = parsed as Record<string, unknown>;
  const { versionCode, versionName, releaseNotes, apkUrl, sha256 } = record;
  if (!Number.isSafeInteger(versionCode) || Number(versionCode) < 1 || Number(versionCode) > 2100000000) throw new Error('The update manifest has an invalid versionCode.');
  if (typeof versionName !== 'string' || !/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(versionName)) throw new Error('The update manifest has an invalid versionName.');
  if (typeof releaseNotes !== 'string' || releaseNotes.length > 10000) throw new Error('The update manifest has invalid release notes.');
  if (typeof apkUrl !== 'string' || typeof sha256 !== 'string' || !/^[a-f\d]{64}$/i.test(sha256)) throw new Error('The update manifest has an invalid APK URL or SHA-256 checksum.');
  const url = new URL(apkUrl);
  const githubAllowed = url.hostname === 'github.com' && url.pathname.startsWith(`/${repository}/releases/download/`);
  const supabaseAllowed = url.hostname === SUPABASE_RELEASE_HOST && url.pathname.startsWith('/storage/v1/object/public/taskly-releases/public/');
  if (url.protocol !== 'https:' || url.username || url.password || (!githubAllowed && !supabaseAllowed)) {
    throw new Error('The APK must be hosted in this TASKLY GitHub repository or its official Supabase release bucket.');
  }
  return { versionCode: Number(versionCode), versionName, releaseNotes, apkUrl: url.href, sha256: sha256.toLowerCase() };
}
export function isUpdateAvailable(currentVersionCode: number, manifest: UpdateManifest): boolean {
  return manifest.versionCode > currentVersionCode;
}
