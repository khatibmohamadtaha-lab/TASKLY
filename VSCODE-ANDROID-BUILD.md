# Build TASKLY Android APKs with VS Code

This is a local build path; it does not use GitHub Actions hosted runners.

## Requirements

- VS Code
- Node.js 22 LTS
- Android Studio (install Android SDK Platform, Android SDK Build-Tools and Android SDK Command-line Tools from SDK Manager)
- JDK 21 (set `JAVA_HOME` to the JDK 21 folder)
- Android SDK environment configured. On Windows, set `ANDROID_HOME` to your Android SDK folder (usually `%LOCALAPPDATA%\Android\Sdk`) and add `platform-tools` to PATH.

Open the repository root (the folder containing package.json) in VS Code.

## Build

Open Terminal → New Terminal and run:

```sh
npm ci
npm run android:build:debug
```

Build only one edition:

```sh
npm run android:build:debug -- public
npm run android:build:debug -- creator
```

Or press Ctrl+Shift+P, choose **Tasks: Run Task**, then choose a TASKLY build task.

## APK locations

- Public: `android/app/build/outputs/apk/public/debug/app-public-debug.apk`
- Creator: `android/app/build/outputs/apk/creator/debug/app-creator-debug.apk`

Exact filenames can vary with Android Gradle Plugin versions; look in the matching edition's `debug` folder.

These are debug/test APKs signed with the Android debug key. They are not production-signed releases and must not be used as the permanent Play Store update-signing identity.

## Troubleshooting

- If Gradle reports that Android SDK cannot be found, install it in Android Studio and set `ANDROID_HOME`.
- If Java is not found or the version is wrong, set `JAVA_HOME` to JDK 21 and restart VS Code.
- If Gradle cannot download dependencies, check the network connection and retry.
- Never commit `local.properties`, keystores, passwords, or signing credentials.
