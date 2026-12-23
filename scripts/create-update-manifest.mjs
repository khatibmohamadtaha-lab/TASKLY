import { createHash } from 'node:crypto';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const repository = process.env.TASKLY_REPOSITORY || '';
const versionName = process.env.TASKLY_VERSION_NAME || '';
const versionCode = Number(process.env.TASKLY_VERSION_CODE);
const releaseNotes = process.env.TASKLY_RELEASE_NOTES || '';
const apkPath = process.env.TASKLY_APK_PATH || '';

if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
  throw new Error('TASKLY_REPOSITORY must be in owner/repository format.');
}
if (!/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(versionName)) {
  throw new Error('TASKLY_VERSION_NAME must use a version such as 1.2.3.');
}
if (!Number.isSafeInteger(versionCode) || versionCode < 3 || versionCode > 2100000000) {
  throw new Error('TASKLY_VERSION_CODE must be an integer greater than the installed baseline versionCode 2.');
}
if (releaseNotes.length > 10000) {
  throw new Error('Release notes must not exceed 10,000 characters.');
}
if (!apkPath) throw new Error('TASKLY_APK_PATH is required.');

const absoluteApkPath = resolve(apkPath);
const apkInfo = await stat(absoluteApkPath);
if (!apkInfo.isFile() || apkInfo.size === 0) throw new Error('The signed release APK is missing or empty.');

const apk = await readFile(absoluteApkPath);
const sha256 = createHash('sha256').update(apk).digest('hex');
const manifest = {
  versionCode,
  versionName,
  releaseNotes,
  apkUrl: `https://github.com/${repository}/releases/download/v${versionName}/taskly-v${versionName}.apk`,
  sha256,
};
const manifestPath = resolve(dirname(absoluteApkPath), 'latest.json');
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { flag: 'w' });
console.log(`Created ${manifestPath} with SHA-256 ${sha256}`);
