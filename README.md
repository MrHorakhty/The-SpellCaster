<div align="center">
  <img src="https://github.com/user-attachments/assets/ac37422e-70b0-49d4-af8b-f3c7b879ef2c" alt="The SpellCaster Logo" width="200"/>
  <h1>The SpellCaster</h1>
  <p><b>Windows</b> · <b>Android</b> · <b>Web</b></p>
</div>

A powerful soundboard application built for TTRPG (Tabletop Role-Playing Game) sessions, featuring character-specific sound sets and environmental audio management. Built with React, Tauri, and Tailwind CSS, and available as a desktop app, an Android app, and a web app.

This project was first intended to be for personal use. I looked at a lot of soundboards and they either didn’t have the features I wanted or were subscription based, so I decided to create The SpellCaster. After it was finished, I though I’d share it in case other players find it usefull for their campaigns.

Please note that because it was made for personal use and I prefer to splice and create my own audio, it does not feature a built in sound library or a sound search feature. This tool is best if you are planning on sourcing or generating your own custom spell effects and ambient tracks. *(Note: The custom "Vaelor" spells and icons shown in the screenshots are for demonstration purposes and are not included in the download, except for the default placeholder assets.)*

NOTICE: This project is done via vibe coding and features AI made content (both code and assets) alongside stock images and audio.

---

## 📸 Interface Preview

<img width="1920" height="1080" alt="Main Split View" src="https://github.com/user-attachments/assets/cece12e7-501b-45b0-bff5-9baa74889267" />

*The SpellCaster features a Split View mode to manage both character abilities and environmental ambiance simultaneously.*

### Complete Theming & Backgrounds
![Background Settings](https://github.com/user-attachments/assets/854c071d-53e5-4ec4-8d03-b69c114bd676)
*Tailor the look and feel of your soundboard with custom color themes or your own background images.*

### Custom Character Boards
![Custom Character Board](https://github.com/user-attachments/assets/af23a964-a2b9-4249-b303-5a61cb8e2b34)
*Build dedicated boards for specific characters and classes, bringing in your own custom artwork and sound effects. (The Vaelor Trueflame board shown here is just an example of what you can build!)*

<details>
<summary><b>View More Screenshots (Click to expand)</b></summary>
<br>

![Wood Elf Ranger](https://github.com/user-attachments/assets/b651e4cd-b60e-40ec-aa6d-1d347bf451e1)

![Human Paladin](https://github.com/user-attachments/assets/e7182786-f31f-4a98-aa8f-63eefea5544c)

</details>

---
## Features

- **Advanced Audio Playback**: Full audio support with HTML5 Audio API for reliable, low-latency playback
- **Environmental Sound Management**: Background music and ambience with looping, fade effects, and category organization
- **Character Sound Sets**: Create and manage multiple character profiles with custom sound configurations
- **Move & Copy Sounds**: In edit mode, move a sound to any other character, environment category or group — or copy it, reusing the same audio without re-uploading *(a copy shares the audio file; deleting the original's container no longer breaks it)*
- **Split View Interface**: Simultaneous access to character sounds and environmental audio *(Windows desktop only)*
- **Android App**: Touch-optimized layout with a slide-out drawer and a bottom navigation rail, including edit mode with delete badges
- **Timer-Based Playback**: Set custom durations for timed sound effects
- **Advanced Audio Controls**: Fade in/out effects, looping options, and master volume control
- **Per-Sound Volume**: Each sound has its own level, adjustable from a slider on its card or in the sound editor. It is a **trim on top of** the master volume, not a replacement for it — so master stays the device level and the effective volume is `master × this sound's level`. Changing it is audible immediately, even on a sound that is already playing or looping
- **File Management**: Sophisticated file handling with Tauri FS plugin and localStorage fallback
- **Customizable Interface**: Background image support, dark theme optimized for gaming sessions
- **Multiple Sound Files**: Support for multiple audio files per sound with random playback options
- **Icon Support**: PNG, JPG, and GIF icon formats for sound customization
- **Persistent Storage**: Automatic saving of configurations and file management
- **Visible Save Failures**: Storage errors (for example a full browser quota) surface in-app instead of failing silently
- **In-app Hotkeys**: In Settings → Hotkeys, choose Add hotkey, record a key (optionally holding Ctrl, Alt or Shift), search for a sound by name or location, select it and save. A key triggers the sound like a card click, including primed sounds; pressing again starts another instance. Bindings belong to the current profile and follow sounds through moves and renames. Typing, edit mode and dialogs pause shortcuts. Letters, digits, punctuation, numpad operators and F1–F4/F6–F10 are supported. Bare keys and each exact modifier combination can have separate targets. Space, Enter, navigation, Meta/AltGraph, F5/F11/F12 and common browser/window shortcuts are reserved; numpad digits need Num Lock. These are focused-app shortcuts. Android management and emulator key dispatch are covered; a physical external keyboard still needs a device test.
- **Profiles**: Each profile keeps its own characters, environment categories, groups, settings and uploaded audio, on one device. Create, rename, switch or delete them from Settings; switching reloads the board. Deleting a profile warns how many uploaded files go with it, and only ever removes that profile's own audio
- **Sound Bundles**: Create a playable card containing sounds that start together. Keep each member linked to its original or make an independent copy; unlink at any time. Relinking an existing copy requires a named overwrite confirmation, and changes apply only on Save bundle. Each member keeps its own audio, loop, fade and volume settings; bundle volume controls the mix.
- **Offline Help**: The top-right **?** opens illustrated instructions for bundles, linking, priming, timed macros, hotkeys, transfers, fades, icon preparation and profiles.
- **Profile Export & Import**: Move a whole board between devices as one `.spellcaster` file *(desktop, Android and browser; see Platform Support)*. Export writes a plain zip containing the audio **you** added — the sounds that ship with the app are identical everywhere and are not duplicated into it. Import offers **Create a new profile** (leaves everything as it is) or **Merge into this profile** (previews changes and snapshots the current board first). A corrupted or newer-format bundle is refused before anything is written, naming the problem; a sound whose audio is missing is dropped and reported rather than installed half-broken. **There is no account, no sign-in and no server — the file goes wherever you save it, and nothing leaves your machine unless you send it somewhere yourself.** Current exports use bundle format 5 to retain sound bundles, macros, hotkeys and deletion history. This build also reads formats 1–4 (format 1 has no bindings); older builds refuse newer formats rather than losing their content. For manual sync, export the file, move it yourself, and import it with **Merge into this profile** on the other device. This mode is user-tested and accepted: it previews changes and retains local settings/hotkeys; see [record history and merge](docs/profile-records.md). Two things deliberately do *not* travel: your **custom background image** (a per-device display choice — the theme and colour do travel) and **priming**, which is deliberately one-shot and lasts for a single trigger in the session

## Platform Support

| | Windows | Android | Web |
|---|---|---|---|
| Sound playback, characters, environment, groups | ✅ | ✅ | ✅ |
| Persistent storage | Filesystem + localStorage | Filesystem + localStorage | localStorage only |
| Profiles (create / switch / rename / delete) | ✅ | ✅ | ✅ |
| Profile export & import (`.spellcaster`) | ✅ | ✅ | ✅ |
| Split View | ✅ | — (single column) | ✅ |
| Custom backgrounds & themes | ✅ | ✅ | ✅ |
| Minimum version | — | Android 7.0 (API 24) | Any modern browser |

Desktop and Android uploads use the app's private files, accessed through the Tauri filesystem plugin. Browser uploads use IndexedDB.

Browser audio and uploaded sound icons use IndexedDB rather than the small localStorage
metadata store. Existing uploads migrate with a verified copy before their originals
are removed. Export starts a browser download; check Downloads to confirm the saved
file. Import selects a `.spellcaster` file and offers the same New Profile and Merge
choices. Browser storage is local to that browser and site address; clearing site data
removes it. Keep exported files for transfer and backup. See [browser file transfer](docs/web-profile-transfer.md).

Browser import, uploaded playback, icons and export were user hand-tested successfully on 2026-11-02.

## Tech Stack

- **Frontend**: React 19, Vite
- **Desktop Framework**: Tauri 2.x with Rust backend
- **Mobile Framework**: Tauri 2.x Android target (Kotlin, Gradle, Android SDK 36)
- **Styling**: Tailwind CSS v3 with custom dark theme
- **Icons**: Lucide React
- **Audio**: HTML5 Audio API with advanced playback controls
- **File Management**: Tauri FS plugin + localStorage fallback for web compatibility
- **State Management**: React Hooks with real-time updates
- **Build System**: Vite with Tauri integration
- **Platform Detection**: `@tauri-apps/plugin-os` (`isMobile` gates mobile-only UI in the shared frontend)

## Quick Start

### Web Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start development server:
   ```bash
   npm run dev
   ```

3. Open your browser to `http://localhost:5173/`

### Desktop App Development

1. Install Tauri prerequisites (Rust toolchain):
   ```bash
   # Install Rust if not already installed
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs/ | sh
   ```

2. Start Tauri development:
   ```bash
   npm run tauri dev
   ```

### Android App Development

For an Android release environment report, run `./android-preflight.ps1` from
Windows PowerShell 5.1 or PowerShell 7. Android Studio and an emulator do not need to be running. The default
only inspects tools and source configuration; it does not build, install or sign.
Reports and native command output go to timestamped `logs/android-preflight-*.log`
and companion JSON files. Exit codes: **0** all requested checks pass, **1** warnings
only (including no APK requested), **2** one or more failures.

```powershell
.\android-preflight.ps1
.\android-preflight.ps1 -ApkPath 'C:\path\to\your-signed-release.apk'
.\android-preflight.ps1 -Build
```

`-Build` explicitly runs a noninteractive ARM64 release APK build through the local
Tauri CLI, retaining its original exit code in JSON and live stdout/stderr logs.
The default timeout is 900 seconds (`-BuildTimeoutSeconds` overrides it); timeout
stops only the probe's process tree and fails the report.
It refuses failed prerequisites or an active Studio/Tauri Android pipeline. It
does not sign or install the result. `-ApkPath` independently checks an existing
APK's hash, package, version and signature against the registered release
certificate; use `-ExpectedCertificate` only when intentionally checking a different
certificate. An existing APK never establishes that a new build succeeded. No
keystore or password is read. Passing this report does not establish runtime health.
Run `pwsh -NoProfile -File e2e/android-preflight.check.ps1` for the checker's
environment fault-injection checks.
With a configured Android host and no active Studio/Android pipeline, set
`$env:PREFLIGHT_BUILD_FIXTURES='1'` before that check to also test original build
failure capture and timeout against an isolated fake CLI under `logs/`.

Requires Android Studio with the Android SDK, NDK, and a JDK, plus a running emulator or a connected device with USB debugging enabled.

1. Add the Android Rust targets and install the Tauri CLI:
   ```bash
   rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
   npm install -g @tauri-apps/cli@latest
   ```

2. Confirm the device is visible:
   ```bash
   adb devices
   ```

3. Run on the connected device or emulator:
   ```bash
   npm run tauri android dev
   ```

4. Open the native project directly when you need Android Studio (Gradle, manifest, SDK config):
   ```bash
   npm run tauri android init   # only needed if src-tauri/gen/android is missing
   ```
   The generated project lives in `src-tauri/gen/android/`. On Windows use the helpers in the **`launchers/` folder**:

   | Script | What it does |
   |---|---|
   | **`launchers/Build Android.bat`** | **Builds, reinstalls and runs** the debug app — the full pipeline (Vite + Gradle + `adb install -r`). Reinstalling **force-stops** the running app. Refuses to start if another dev pipeline is already running, and asks before freeing port 5173. |
   | **`launchers/Run Android.bat`** | **Opens the app that is already installed** — no build, no reinstall. If nothing is serving port 5173 it **starts a Vite dev server itself**, because a debug build carries no UI of its own; it prints the PID and the `taskkill` to stop it. Fails clearly if no emulator or device is attached. |
   | **`launchers/Open Android Release.bat`** | Prepares release APK/AAB files and opens Android Studio through Tauri for signing. Gives each launch a private temporary session so other builds cannot overwrite its Tauri companion address; captures complete output under `logs/android-release-*.log`. Requires Studio to be fully closed first. Keep its console open throughout signing. `--check` checks prerequisites without launching Studio. |

   Or use the **Run App** configuration in Android Studio.

   > A **debug** build loads its UI from the Vite dev server, so it needs *something* serving port 5173 to load at all — otherwise the app opens to a blank "Failed to request …:5173" page. Both scripts handle that for you: `launchers/Run Android.bat` starts its own if none is running, `launchers/Build Android.bat` brings one up as part of the pipeline. If you kill a server you started by hand, the app stays open but cannot reload — bring one back up.

   > If the dev server fails with `Port 5173 is already in use`, a previous Vite process is still running. Free it with the bundled helper in `launchers/`: `launchers/kill-ports.bat` (add `/all` to also clear app processes and adb forwards, `/emu` to shut the emulator down).

**Device notes**
- Application ID: `com.thespellcaster.mrhorakhty` (debug builds get the `.debug` suffix). Renamed from `com.mrhorakhty.thespellcaster`; existing installs/data use the old identity and are not automatically migrated.
- Minimum supported Android version is 7.0 (API 24); it is compiled and targeted against SDK 36.
- Only the `INTERNET` permission is requested, plus leanback/TV launcher support (optional, not required).
- The Android manifest and Gradle project are regenerated by Tauri. Keep mobile-specific changes inside `src-tauri/gen/android/`, and keep shared-frontend mobile changes gated behind `isMobile` so desktop and web are unaffected.

### Building for Production

**Web Build:**
```bash
npm run build
```

**Desktop Build:**
```bash
npm run tauri build
```

On Windows, double-click **`launchers/Build Installer.bat`** to build both the MSI and
NSIS EXE release installers. It works from any current directory. Install Node.js,
the Rust MSVC toolchain, Visual Studio C++ Build Tools with the Windows SDK, and
run `npm install` first. First-time packaging may download WiX/NSIS tools.
The window stays open so you can read the result; use
`& ".\launchers\Build Installer.bat" --no-pause` from PowerShell to skip the pause.
Complete build output is saved to `logs/windows-installer-yyyyMMdd-HHmmss.log`.
Default output folders are `src-tauri/target/release/bundle/msi/` and
`src-tauri/target/release/bundle/nsis/`; the build log gives the actual paths
when a custom Cargo target directory is used. The script builds installers;
run the resulting installer separately to install the app.

**Android Build (APK):**
```bash
npm run tauri android build
```
The APK is written to `src-tauri/gen/android/app/build/outputs/apk/`. Add `--apk` to produce a directly installable APK, or use `--aab` for a Play Store bundle.

For Android Studio's **Generate Signed App Bundle or APK** wizard on Windows, close
Studio and double-click **`launchers/Open Android Release.bat`** from the `launchers/` folder. Wait for
Studio to open itself and keep the launcher console running. An already-open IDE
does not inherit the new process's Android linker environment. The Gradle helper
preserves real npm/Tauri failures instead of hiding them behind a missing `npm.bat`.
Each launcher gets a private temporary directory for its Tauri companion address,
so other builds cannot replace that session's address. Complete launcher output is
saved under `logs/android-release-*.log`. Opening Studio directly or closing the
launcher can leave Gradle without its companion; Tauri requires the CLI to remain
running while using the IDE ([official development guide](https://v2.tauri.app/develop/#using-xcode-or-android-studio)).
Do not run E2E cleanup during signing: the runners may stop Tauri processes even
though their temporary address files are separate.
The wizard's signed universal APK output under `src-tauri/gen/android/app/universal/`
is ignored by Git and remains on disk.

Developer-verification registration checks the package and signing certificate.
A package-only AAB status does not establish that a local APK's certificate is
registered. Register the actual APK certificate when needed; creating another key
does not register it. See [Google's additional-key instructions](https://support.google.com/googleplay/android-developer/answer/16762301).

## Project Structure

```
├── src/
│   ├── App.jsx              # Main application component (shared desktop/web/Android UI)
│   ├── main.jsx             # React entry point
│   ├── index.css            # Tailwind imports + custom styles
│   ├── data.json            # Default sound configuration
│   └── assets/
│       └── fonts/           # Custom fonts
├── public/
│   └── assets/              # Audio files and icons
├── src-tauri/
│   ├── src/                 # Rust backend source
│   ├── tauri.conf.json      # Tauri configuration
│   ├── capabilities/        # Tauri permissions (filesystem, window, os)
│   ├── Cargo.toml           # Rust dependencies
│   ├── icons/               # Application icons
│   └── gen/android/         # Generated Android project (Gradle, manifest)
├── e2e/                     # Test suites and runners
│   ├── e2e-mobile.mjs       # Android UI suite
│   ├── e2e-full.ps1         # Windows/web runner
│   ├── e2e-android.ps1      # Android runner
│   └── e2e-snapshot.mjs     # Crash-safe localStorage backup/restore used by both runners
├── launchers/              # Windows batch launchers: dev, Android, installers and port cleanup
├── vite.config.js           # Vite configuration
├── tailwind.config.js       # Tailwind CSS configuration
└── package.json             # Node.js dependencies
```

## Customization

### Adding New Sounds

1. **Add Audio Files**: Place your audio files in `public/assets/` (supports .wav, .mp3, etc.)
2. **Add Icons**: Add SVG, PNG, JPG, or GIF icons to `public/assets/`
3. **Update Configuration**: Modify `src/data.json` with your new sound setup

### Sound Configuration Structure

```json
{
  "characters": [
    {
      "id": "char_1",
      "name": "Character Name",
      "sounds": [
        {
          "id": "s_1",
          "name": "Sound Name",
          "type": "Sound Type",
          "icon": "icon.svg",           // Icon filename
          "file": "sound.wav",           // Single audio file
          "files": [                     // Multiple audio files (optional)
            { "name": "sound1.wav", "url": "sound1.wav" },
            { "name": "sound2.wav", "url": "sound2.wav" }
          ],
          "randomPlay": true,           // Random selection from files array
          "color": "#hexcolor",         // Theme color
          "duration": 0,                // 0 = full file, >0 = timer in seconds
          "loop": false,                // Loop playback
          "fadeIn": 0,                  // Fade in duration (seconds)
          "fadeOut": 0,                 // Fade out duration (seconds)
          "glowEnabled": true,          // Enable glow effect
          "glowProminence": 0.5,        // Glow intensity (0-1)
          "volume": 0.6                 // Per-sound level, 0-1 (optional)
        }
      ]
    }
  ],
  "environmentSounds": [
    {
      "category": "Category Name",
      "sounds": [
        {
          "id": "env_1",
          "name": "Sound Name",
          "type": "Environment Type",
          "icon": "icon.svg",
          "file": "sound.wav",
          "color": "#10b981",
          "duration": 0,
          "loop": true,                 // Typically true for environmental sounds
          "fadeIn": 2.5,
          "fadeOut": 3.0,
          "volume": 1,                  // 1 = untouched by the master trim
          "isEnvironmental": true       // Mark as environmental sound
        }
      ]
    }
  ]
}
```

💡 `volume` is **optional and an absent field means 100%**, so existing boards need no migration and a redundant
`1` is never written. Because `0` is a legitimate level (a deliberately muted sound), it must be read with `??`
and never with `||` — `0 || 1` would silently un-mute a sound on the next save.

### Advanced Features

**Multiple Sound Files**: Add multiple audio files to a single sound button for random playback:
```json
{
  "files": [
    { "name": "spell1.wav", "url": "spell1.wav" },
    { "name": "spell2.wav", "url": "spell2.wav" },
    { "name": "spell3.wav", "url": "spell3.wav" }
  ],
  "randomPlay": true
}
```

**Custom Backgrounds**: The app supports custom background images through the settings interface.

**File Management**: Files are automatically managed with Tauri's file system plugin for desktop apps and localStorage for web compatibility.

## Development

### Available Scripts

- `npm run dev` - Start web development server
- `npm run tauri dev` - Start Tauri desktop development
- `npm run tauri android dev` - Run on a connected Android device or emulator
- `npm run tauri android build` - Build the Android APK
- `npm run build` - Build web version
- `npm run tauri build` - Build desktop application
- `npm run lint` - Run ESLint
- `npm run preview` - Preview production build

### Testing

End-to-end suites drive the real app over the Chrome DevTools Protocol and are run through PowerShell:

- `e2e/e2e-full.ps1` - Desktop and web phases
- `e2e/e2e-android.ps1` - Android emulator/device phase
- `e2e/check-coverage.mjs` - Static coverage check, no browser needed (`node e2e/check-coverage.mjs`)
- `launchers/kill-ports.bat` - Frees the ports and stray processes the suites use (run it first if a run fails to start)

There are two entrypoints, `e2e/e2e-full.mjs` (web + Windows) and `e2e/e2e-mobile.mjs` (Android). Both run the same shared specs from `e2e/specs/`, so most assertions are literally the same code on both platforms; only the gestures differ (a CDP mouse click vs `Input.dispatchTouchEvent`).

Both the desktop and Android runners snapshot `localStorage` before the suite and restore it afterwards, even if the app or the run crashes, so test data never overwrites your real characters and sounds.

Run a single phase with `-Phase web`, `-Phase win` or `-Phase android` (default is `all`). Pass `-Suite full|mobile` to pick the suite the phase runs.

`e2e/coverage.manifest.json` is the inventory of every suite and test id. `node e2e/check-coverage.mjs` fails if it drifts from the code, if a shared spec stops running on one of the two entrypoints, or if a retired file comes back. After adding or renaming a test, run `node e2e/check-coverage.mjs --update` to re-sync the id lists and review the diff.

> Do not create a file named `e2e/e2e-all.ps1`. It was the original combined runner and antivirus software on this machine permanently blocks that exact filename at the filesystem level. `e2e-full.ps1` (web + Windows, delegates Android) and `e2e-android.ps1` replaced it; `.gitignore` blocks the old name from coming back.

> The earlier `e2e-run.mjs`, `e2e-features.mjs` and `e2e-features.ps1` were retired on 2026-10-11, after everything unique in them was ported into shared specs. They are blocked in `.gitignore`; add a spec under `e2e/specs/` instead.

### Git Backup Scripts

- `npm run backup` - Manual backup commit
- `npm run backup-feature` - Feature backup commit
- `npm run status` - Check git status
- `npm run log` - View recent git log
- `npm run restore-last` - Restore last commit

## License

MIT License
