# Bhasini for Android

Android app for [Bhasini](../README.md): package `com.codegres.bhasini`, Android 7.0 and later.
Modelled on `KannadaNudiEditor/KannadaNudiAndroid`.

- **Editor tab:** the web editor (`src/Bhasini.Web`), published into the APK, so it works offline.
  Translation needs the internet.
- **Bhasini Keyboard:** a system keyboard that types the 22 languages in every app, with phonetic and
  InScript layouts, native digits and voice typing. It follows the editor's language.
- **Keyboard tab:** steps to turn the keyboard on, and its settings.

## How it fits together

| Part | Where |
| :--- | :--- |
| Typing engine, a Kotlin port of `src/Bhasini.Core` | `engine/` |
| System keyboard | `keyboard/` |
| Editor WebView and `window.bhasiniAndroid` (voice, saving, copying, settings) | `WebEditor.kt` |

When the C# engine changes, change `engine/` too. The tests compare both on about 27,000 cases:

```bash
dotnet run --project tools/Bhasini.FixtureGen -- workers/bhasini-mcp
```

```bash
./gradlew testDebugUnitTest
```

## Build

Needs JDK 17, the Android SDK (platform 36) and the .NET 8 SDK, which publishes the editor during the
build. If `dotnet` is not on the `PATH`, set `dotnet.path` in `local.properties`.

| Command | Output in `app/build/outputs/` |
| :--- | :--- |
| `./gradlew assembleDebug` | `apk/debug/app-debug.apk` |
| `./gradlew bundleRelease` | `bundle/release/app-release.aab` for Google Play |

The release bundle is signed when `keystore.properties` exists in this folder. Never commit it:

```
storeFile=path/to/keystore (relative to this folder)
storePassword=…
keyAlias=…
keyPassword=…
```

Raise `versionCode` in `app/build.gradle` for every upload to Google Play.

`store/` holds the Google Play graphics. `make-icons.py` redraws the launcher icons from the web app's icon.
