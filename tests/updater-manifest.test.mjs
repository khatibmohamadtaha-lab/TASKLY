import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getManifestUrl, isUpdateAvailable, parseUpdateManifest } from '../src/lib/updateManifest.ts';

const repository = 'khatibgroup/taskly';
const manifestScript = fileURLToPath(new URL('../scripts/create-update-manifest.mjs', import.meta.url));
const validManifest = {
  versionCode: 2,
  versionName: '1.1.0',
  releaseNotes: 'Bug fixes',
  apkUrl: `https://github.com/${repository}/releases/download/v1.1.0/taskly-v1.1.0.apk`,
  sha256: 'a'.repeat(64),
};

test('builds the public latest-release manifest URL', () => {
  assert.equal(getManifestUrl(repository), `https://github.com/${repository}/releases/latest/download/latest.json`);
});

test('accepts a GitHub manifest and normalizes its checksum', () => {
  const parsed = parseUpdateManifest(JSON.stringify({ ...validManifest, sha256: 'A'.repeat(64) }), repository);
  assert.equal(parsed.sha256, 'a'.repeat(64));
  assert.equal(parsed.versionCode, 2);
  assert.equal(isUpdateAvailable(1, parsed), true);
  assert.equal(isUpdateAvailable(2, parsed), false);
});

test('rejects malformed, non-HTTPS, and off-repository APK URLs', () => {
  assert.throws(() => getManifestUrl('not-a-repository'));
  assert.throws(() => parseUpdateManifest(JSON.stringify({ ...validManifest, sha256: 'bad' }), repository));
  assert.throws(() => parseUpdateManifest(JSON.stringify({ ...validManifest, apkUrl: 'http://github.com/file.apk' }), repository));
  assert.throws(() => parseUpdateManifest(JSON.stringify({ ...validManifest, apkUrl: 'https://example.com/app.apk' }), repository));
  assert.throws(() => parseUpdateManifest(JSON.stringify({
    ...validManifest,
    apkUrl: 'https://github.com/other/app/releases/download/v1.1.0/app.apk',
  }), repository));
});

test('rejects publishing a versionCode that is not newer than the installed baseline', () => {
  assert.throws(
    () => execFileSync(process.execPath, [manifestScript], {
      env: {
        ...process.env,
        TASKLY_REPOSITORY: repository,
        TASKLY_VERSION_NAME: '1.1.0',
        TASKLY_VERSION_CODE: '2',
        TASKLY_RELEASE_NOTES: 'Baseline version',
        TASKLY_APK_PATH: 'unused.apk',
      },
      stdio: 'pipe',
    }),
    (error) => {
      assert.equal(error.status, 1);
      assert.match(error.stderr.toString(), /installed baseline versionCode 2/);
      return true;
    },
  );
});
