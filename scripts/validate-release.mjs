import { pathToFileURL } from 'node:url';

const VERSION_NAME_PATTERN = /^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/;
const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export async function validateRelease(repository, versionName, rawVersionCode, fetchImpl = fetch, token = '') {
  if (!REPOSITORY_PATTERN.test(repository)) {
    throw new Error('TASKLY_REPOSITORY must be in owner/repository format.');
  }
  if (!VERSION_NAME_PATTERN.test(versionName)) {
    throw new Error('TASKLY_VERSION_NAME must use a version such as 1.2.3.');
  }
  const versionCode = Number(rawVersionCode);
  if (!Number.isSafeInteger(versionCode) || versionCode < 3 || versionCode > 2100000000) {
    throw new Error('TASKLY_VERSION_CODE must be an integer greater than the installed baseline versionCode 2.');
  }

  let maxPublishedVersionCode = 2;
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  for (let page = 1; page <= 100; page += 1) {
    const releasesUrl = `https://api.github.com/repos/${repository}/releases?per_page=100&page=${page}`;
    const releasesResponse = await fetchImpl(releasesUrl, { headers });
    if (!releasesResponse.ok) {
      throw new Error(`GitHub Releases API returned HTTP ${releasesResponse.status}.`);
    }
    const releases = await releasesResponse.json();
    if (!Array.isArray(releases)) throw new Error('GitHub returned an invalid releases list.');

    for (const release of releases) {
      if (release.tag_name === `v${versionName}`) {
        throw new Error(`Release tag v${versionName} already exists; choose a new version.`);
      }
      const manifestAsset = release.assets?.find((asset) => asset.name === 'latest.json');
      if (!manifestAsset) continue;
      if (typeof manifestAsset.browser_download_url !== 'string') {
        throw new Error(`Release ${release.tag_name} has an invalid latest.json asset URL.`);
      }
      // Releases are public. Do not send the workflow token to an asset download URL.
      const manifestResponse = await fetchImpl(manifestAsset.browser_download_url);
      if (!manifestResponse.ok) {
        throw new Error(`Could not read latest.json from release ${release.tag_name} (HTTP ${manifestResponse.status}).`);
      }
      const manifest = await manifestResponse.json();
      if (!Number.isSafeInteger(manifest.versionCode) || manifest.versionCode < 1) {
        throw new Error(`Release ${release.tag_name} has an invalid versionCode in latest.json.`);
      }
      maxPublishedVersionCode = Math.max(maxPublishedVersionCode, manifest.versionCode);
    }

    if (releases.length < 100) break;
    if (page === 100) throw new Error('Too many GitHub releases to validate safely.');
  }

  if (versionCode <= maxPublishedVersionCode) {
    throw new Error(`TASKLY_VERSION_CODE ${versionCode} must be greater than the highest published versionCode ${maxPublishedVersionCode}.`);
  }
  return { versionCode, maxPublishedVersionCode };
}

async function main() {
  const repository = process.env.TASKLY_REPOSITORY || '';
  const versionName = process.env.TASKLY_VERSION_NAME || '';
  const versionCode = process.env.TASKLY_VERSION_CODE || '';
  const token = process.env.GH_TOKEN || '';
  if (!token) throw new Error('GH_TOKEN is required to validate published releases.');
  const result = await validateRelease(repository, versionName, versionCode, fetch, token);
  console.log(`Release version validated: ${versionName} (${result.versionCode}); latest published versionCode is ${result.maxPublishedVersionCode}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
