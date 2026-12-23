# TASKLY Android updates

TASKLY uses public GitHub Releases for update metadata and APK files. The app does not require user GitHub accounts, a backend, paid hosting, or a subscription. APK installation is always handed to Android's package installer for user approval.

## What the app checks

The app reads `https://github.com/<owner>/<repository>/releases/latest/download/latest.json`. The JSON asset contains:

```json
{
  "versionCode": 3,
  "versionName": "1.2.0",
  "releaseNotes": "Release notes shown in TASKLY Settings.",
  "apkUrl": "https://github.com/<owner>/<repository>/releases/download/v1.2.0/taskly-v1.2.0.apk",
  "sha256": "<64-character lowercase SHA-256 digest>"
}
```

The manifest and APK must be assets of the same public GitHub repository's release. Automatic checks run on Android app startup no more than once per 24 hours; Settings also offers a manual check. The Android bridge follows HTTPS redirects only to approved GitHub release hosts, streams the APK into the app's cache, reports progress, enforces a 250 MB limit, and verifies SHA-256 before making the file available to install. It verifies the checksum again immediately before opening the installer. Android verifies the package signature and asks the user to approve installation; TASKLY never installs silently.

## Create and protect the production signing key

This is a one-time, manual action. Do this on a trusted machine, not in the repository and not in a chat:

1. Choose a secure location outside the project and run `keytool -genkeypair -v -keystore taskly-release.jks -alias taskly-release -keyalg RSA -keysize 4096 -validity 10000`. Let `keytool` prompt for the passwords; do not put passwords in the command line.
2. Keep the keystore and passwords in a reputable encrypted password manager / offline backup. Make at least two protected backups. Losing or replacing this key prevents Android from accepting future updates signed by the original key.
3. Add these repository **Actions secrets** in GitHub Settings → Secrets and variables → Actions:
   - `TASKLY_RELEASE_KEYSTORE_BASE64`: Base64 encoding of the keystore file.
   - `TASKLY_RELEASE_STORE_PASSWORD`: Keystore password.
   - `TASKLY_RELEASE_KEY_ALIAS`: `taskly-release` (or the alias chosen above).
   - `TASKLY_RELEASE_KEY_PASSWORD`: Private-key password.

On Windows PowerShell, encode the file without printing its contents using `[Convert]::ToBase64String([IO.File]::ReadAllBytes('C:\secure\path\taskly-release.jks')) | Set-Clipboard`. Paste the clipboard into the `TASKLY_RELEASE_KEYSTORE_BASE64` secret, then clear it with `Set-Clipboard -Value ''`. Do not commit the keystore, a password file, or any secret.

Gradle's release build reads only `TASKLY_RELEASE_*` environment values and explicitly fails without a keystore. Debug builds do not use or replace this release key. The workflow decodes the secret into the temporary GitHub Actions runner directory and does not upload it.

## Configure and publish

1. Put this project in the intended **public** GitHub repository. The publishing workflow derives `owner/repository` from GitHub Actions, so no repository name is hard-coded into source.
2. Configure all four signing secrets above. The workflow also needs the repository's normal `contents: write` Actions permission.
3. Open Actions → **Publish TASKLY Android release** → Run workflow. Supply a semantic `version_name` (for example `1.2.0`), a `version_code` of at least `3` (the installed baseline is `2`) and strictly greater than every previously published Android build, and the public release notes.
4. The workflow runs type checking and Android synchronization, builds a release-signed APK, computes SHA-256 from the exact APK, generates `latest.json`, then publishes both as assets of a `v<version_name>` GitHub Release.
5. Confirm the release is public and that its assets are named `latest.json` and `taskly-v<version_name>.apk`. Test the manifest URL and perform an install-and-update test on a device before announcing the release.

Every release must keep the same production keystore and increment `versionCode`. Do not delete and recreate a release tag to replace an APK under an already-published version; publish a new version instead.

## Important transition for existing debug installs

The APKs previously built on this machine used its Android **debug** signing certificate. A production key is intentionally different, and Android will reject a production-signed APK as an in-place update to an app signed with that debug certificate. Before switching an existing installation to the first production release, export TASKLY data from Settings, uninstall the debug-signed app, install the production-signed release, and import the backup. Once users have the production-signed app, later releases signed by the same production key can update it in place.

## Build-time configuration

The release workflow injects `VITE_GITHUB_REPOSITORY` from `github.repository`. For a local Android build intended to check a real release, copy `.env.example` to `.env.local` and set `VITE_GITHUB_REPOSITORY=owner/repository`. Do not put signing secrets in `.env.local`. Without that public repository value, the Settings section reports that updates are not configured and does not make a release request.

## Readiness boundary

The code and workflow are repository-independent, but remote updating is **not ready for real users** until the project is in its public release repository, the production key and GitHub secrets are provisioned, the first signed release is published, and an end-to-end update has been tested on Android. This workspace has no configured public repository or production signing key, and no physical Android device was available for that final test.
