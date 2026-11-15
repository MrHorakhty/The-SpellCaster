# Project State

🔒 CURRENT HOLDER: Codex — claimed 2026-11-15 20:47 — working on: whole-container sound priming and undo

Current handover for **The SpellCaster**. Read this with [AGENTS.md](AGENTS.md), which owns the
standing rules and definition of done. Its session finishing workflow runs once the subject is complete
(including required verification/hand-test), or on an explicit user request: commit intended changes,
push and verify, then audit/prune older backups while keeping the newest verified backup. It does not
run at intermediate checkpoints or on interruption; installing the rule is not a trigger. Keep current facts here; append past investigations to
[session history](docs/session-history.md). Do not append session logs or completed tasks to the open list.

The complete state file before this cleanup is preserved in
[the 2026-10-25 snapshot](docs/session-history.md#project-state-snapshot-2026-10-25),
including every old decision, measurement, correction and retired-file explanation.
That snapshot is historical and contains contradictions; current code, this handover and live specs take precedence.

## Settings and Android launcher

The user hand-tested and accepted desktop and Android Settings, including
keeping the mobile sidebar open after section selection and dismissing it
with an outside tap. Settings groups Theme, Controls and Profiles into
sidebar sections with tabs. See `src/SettingsTabs.jsx`, `src/App.jsx`
(Settings modal), and `src/SoundTargetPicker.jsx` (shared macro/hotkey
picker). Named custom swatches are profile-owned and travel in full bundles.
Profile import asks for mode after file selection.

`launchers/Run Android.bat` starts Vite as needed and maps emulator TCP 5173
for the current dev APK. On emulator-5554 the current debug package is
enabled; the older standalone package is disabled for user 0 with its data
retained. Final Android E2E booted and stopped Pixel_7. Test servers,
native app and CDP forwards closed. Start the emulator before using the
launcher again.

Final verification: ESLint 0 errors, 4 warnings (two baseline and two
duplicates from an archived capture), build and coverage exit 0, 47 suites
and 578 test IDs. All 15 Node checks exited 0. Android preflight 16/16 and
restore 23/23. Web 439/0/0 (exit 0), Windows 445/0/3 (exit 1 with expected
warnings), Android 435/0/3 (exit 1 with expected warnings). Windows
restored 26 keys from disk and eight uploads. Android restored 28 keys
from disk. Silhouette IP8/IP9 passed on all three platforms after the
harness awaited dismissal and an image ready for confirmation. The app's
icon preparation code remained unchanged. Evidence in `logs/keep/`
under `settings-final-*`.

Backups use the desktop's `The SpellCaster backups` folder, created if
missing. Pre-change backup 20261115-193821 verified 3,201 files. Final
verification capture: `logs/keep/settings-final-backup-20261115-202006.log`.

## Persistence and controls upgrade

### Completed and accepted

Atomic persistence: synchronous namespaced undo journal, recovery before reads/
writes, combined board autosave and transactional bundle commit/restore. Design
src/profileTransaction.js:18/43,src/profileStorage.js:363,src/profileBundle.js:878,
src/App.jsx:993/4617; docs/atomic-persistence.md. profileStorage57/57 includes22
new failure/recovery assertions. Shared F13–F16 include interrupted-journal and UI
quota failure/reload. No literal power-loss test or user UI test claimed for this
internal refactor.

Transfer scope: cross-container mouse/touch drag; staged picker destination
creation; both all-sounds and whole-wrapper move/copy; group duplication/bulk
sound transfer while groups remain top-level. User hand-tested the standalone
build and ACCEPTED on2026-11-03. Moves preserve sound IDs/hotkeys; copies mint fresh
recursive IDs and independent settings. Wrapper-ID collisions remap only wrapper
ID. Hierarchical record merge requires old-location tombstones/new-location sync
identity; playback IDs survive. This corrected the draft sync-ID promise without
changing the merge format. Code src/transfers.js:175,src/TransferDialog.jsx:4,
src/App.jsx:2932; docs/transfer-improvements.md. transfers80/80 and sharedTR1–TR25.

Final transfer platform evidence:
- Web417 PASS/0 FAIL/0 WARN(exit0),runner203013.
- Windows427/0/3(suite/runner1,expected WARN),runner205728,Explorer6900 verified.
  Original22keys matched FROM DISK(snapshot205734/disk210828),8uploads restored.
  Initial runner204549 had426/1/3(suite2/runner1),sole existingZ22 fade sampling
  failure(two descending steps). Unchanged retry observed3steps tozero and passed;
  root cause unconfirmed, no playback/threshold changes. Failure evidence retained.
- Android417/0/3(suite/runner1),runner211109. Original28keys matched FROM DISK after
  cold restart(snapshot211203/cold companion). Emulator/ADB mappings/dev tree cleaned.
- Picker/new-group form reviewed on desktop and Android, no horizontal overflow.
  Standalone release210903 PASS(exit0),40,758,272bytes,SHA256
  2AE1D483848ACF05BDB9F04AFFA7CDAB4DBBD17A92CC6321B5C4E85BC4F20CED.
  Review app was opened from Explorer and is now CLOSED(host process check).
  Evidence logs/keep/transfers-20261103/verification.md.

Atomic's earlier platform gates: web392/0/0(0),Windows402/0/3(1),Android392/0/3(1).
First Android attempt was interrupted by a Play WebView provider update (Activity-
Manager installPackageLI killed app4205); original28keys manually restored/cold
verified before unchanged successful retry. Evidence logs/keep/atomic-persistence-
20261103/verification.md. This was not an app assertion failure.

### Global shortcuts, macros and controls files

Windows-only Tauri global shortcut plugin2.3.2 remains pinned with Tauri2.11.5.
Hotkey schema3 reads1/2. Local/global dispatch shares sound and macro targets.
Profile switches, settings and editing fence native ownership. Windows recording
uses virtual keyCode and keeps Ctrl+Alt for AltGr. Code src/globalKeys.js:15,
src/globalShortcuts.js:5, src/useGlobalShortcuts.js:4, src/HotkeySettings.jsx.

Macros are profile-owned. Restart replaces pending steps and keeps playing audio.
Scheduler tracks timers and pending audio reads (src/macroScheduler.js:2,
src/useMacroRuns.js:5). Stop and profile changes fence outstanding reads
(src/playbackRequests.js:3, src/App.jsx). Settings provides edit/run/restart/cancel.
Full bundles format4 include macros and still import older bundles. Board Merge
remaps steps by source sync identity and preserves local hotkeys (src/profileMerge.js).
Controls files (.spellkeys) carry bindings, macros and sound identity references.
Merge preview preserves existing conflicting shortcuts. Confirm writes both
keys atomically (src/controlFile.js, src/ControlFileSettings.jsx, src/App.jsx).

Integrated verification, 2026-11-11:
- Lint0errors/4warnings (two existing source warnings, two archived duplicates),
  Vite build PASS, coverage47suites/576IDs (+MC1–MC9), exits0.
- Node15 all exit0: profileBundle55/55, profileStorage57/57, bundleGuard20/20,
  profile-key guardOK, fadeMath46/46, soundFiles32/32, iconPrep35/35,
  snapshotUploads19/19, androidReleaseSession19/19, hotkeys120/120,
  profileRecords43/43, webUploads48/48, transfers80/80, globalShortcuts51/51,
  macros13/13. Android tooling preflight16/16 and restore23/23, exits0.
- Focused browser controls9/0/0(exit0). Initial synthetic tap failed autoplay,
  then trusted taps verified actual overlapping audio and one delayed cue.
- Full web184255 437/0/0(exit0); Windows185454 443/0/3(exit1 expected WARN);
  Android190724 433/0/3(exit1 expected WARN). Explorer14168 was verified for Windows.
  Windows22 original keys matched from disk and8uploads restored. Android28 keys
  matched after a cold restart. No test app, emulator, ADB forwards or listeners
  5173/5183/5233/5238/9224/9225/9333/9343 remain. Both Windows intervals ended.
- Checkpoint Windows182854 ended early (327 observed PASS/3FAIL/0WARN, runner1)
  after a paused loop rewind and fixed-chord OS1409 conflict. Original22 keys and
  8uploads restored. Final run passed the loop check after paused seam resume,
  and registration/recovery after probing a free test chord. Evidence retained.
- Evidence logs/keep/controls-resume-20261111/. Release app.exe build184556 exit0,
  40965120bytes SHA256332CDCA37C3F86BEEA76E3257C431C8B90DEF05A355BF64FCE5EBBEADBF7DD89.

User hand-tested the integrated controls build on the normal Windows profile.
Global activation and saved registration worked across sessions. Windows consumed
Ctrl+A when registered globally. Macro restart left earlier audio playing, replayed
the first cue immediately and scheduled the delayed cue once. Native controls
export/import worked and persisted across relaunches.

### Profiles, storage and ownership

- Board keys are `profile:<id>:<key>`. Use `profileStorage.js` for reads, writes, removal **and enumeration**.
  Board keys include `ttrpg_characters`, **`ttrpg_environment` (singular)**, `ttrpg_groups`,
  `ttrpg_data_version`, the two `ttrpg_*_icon` keys, `boxSize`, `backgroundSettings`; legacy web `sound_file_*` keys migrate into IndexedDB.
- **Five global keys are intentional**: `spellcaster_profiles` (index), `localStorageMigrationCompleted`
  (device migration), `spellcaster_import_backups` (last 3 merge safety snapshots), and `spellcaster_import_notice`
  (read-and-removed after remount; an import may create its target profile). Keep the shared
  `KNOWN_KEYS` in `e2e/lib/page.mjs` current. `spellcaster_reorder_animation` is the fifth global key: an app-installation UI preference shared by profiles and excluded from bundles. The harness's `ttrpg_themes` seed is not an app storage feature.
- Profile switching is a **full remount**, preventing old auto-save effects from writing into the next profile.
  New/adopted/imported profiles must be stamped with **`DATA_VERSION = '3'`** from birth.
  A version mismatch **repairs forward, never resets**; casually bumping it affects every profile.
- Native uploads live in `AppData/uploads/<profileId>/`; browser uploads are profile-scoped IndexedDB Blobs.
  Never share/hardlink blobs across profiles. Account for object-URL caches during profile switch.
- There are **five sound-container shapes**: characters, environments, group categories, group characters,
  and vestigial `groups[].sounds`. Use the shared walkers. Group normalization migrates a legacy top-level
  array into a Default category and returns `sounds: []`; a manually seeded legacy array will not survive reload.
- Categories have no ID: their name (`category`) is their identity. Names can collide across groups.
- Cross-slice writes are **not atomic**. Auto-save effect declaration order (characters → environments → groups),
  not setter-call order, controls persistence. Quota failures can leave a partial transfer; preserve the visible save-error banner.
- `addSound` is an explicit property allowlist; `updateSound` spreads. Every new field needs both paths checked.
- Copies share file references, not duplicated bytes. Cleanup must check all other owners, including siblings
  in the same container. Audio removal in the editor releases bytes **on Save**, not on row removal or Cancel.
  Exclude only the edited sound for that check; exclude a whole container only when deleting that container.
- Real sound deletion requires confirmation. Transfer removal is the scoped half of a **silent move**;
  do not merge these paths. Copies append to the destination and get “(copy)” names unique within that destination.

### Icon preparation — shipped and user accepted 2026-10-27

- Sound-icon upload only: three opt-in choices, no default — Use as-is / Crop to square / Make silhouette.
  Selections/previews stay temporary; Confirm awaits successful storage before updating the editor.
  Save commits the reference and removes an old upload only if no other sound refers to it. Cancel keeps the saved sound.
  No persisted sound fields were added; iconDisplayName continues to mark uploaded provenance for bundles.
- Use-as-is preserves exact bytes/type. Crop makes a 256px PNG with original colours. Silhouette uses border-median
  distance, Otsu/smoothstep and four-neighbour components ≥2% of the largest, neutral RGB 106 and 20px padding.
  Respect existing alpha; transparent borders reuse it. A valid empty result is still confirmable; no quality gate.
- Crop draws a persistent canvas from one decoded File; no decode/PNG encode during gestures, no preview unmount
  or dialog-height jump. Encode only on Confirm. Dimmed crop exclusions plus a 48px card-size result preview.
  Zoom 100–800% shares one state across slider, buttons, wheel/pinch and keyboard. No inherited card drag/prime behavior.
- Weak per-File cache handles StrictMode replay. Silhouette output is reused after Back and URLs revoked on unmount.
  Initial silhouette generation still performs pixel processing/encoding; user observed and accepted the mobile wait.
  Desktop synthetic segmentation median 45.87 → 6.38 ms (7.19×), 17 masks unchanged; no phone multiplier promised.
- Code: src/iconPrep.js:71 (segmentation), :130 (decode cache), :152 (crop drawing), :161 (wrapper);
  src/IconPrepDialog.jsx:4; App.jsx:3115 (confirm) / :3169 (strict storage). ICON IP0–28 and iconPrep 35/35 cover it.
- Two 256px example inputs cost 18,448 bytes. Shipped icons were not reprocessed; the user retains the batch pipeline as a separate personal tool; the former scripts/ copy is removed. Group-nested sound icon loading/tinting is fixed and user accepted (see top). Existing-icon editing, gradient
  removal, classifiers, algorithm-tuning controls and bulk conversion remain outside this feature.
- Complete design and measurements: docs/session-history.md, “Accepted icon preparation: final design archive”.
  ICON_PREP_SPEC.md is retired and ignored; do not resurrect it. Coverage manifest spec is null.

### Per-sound volume

- Effective level = **master × sound trim**. Normalize 0–1 and preserve a legitimate zero (`?? 1`, never `|| 1`).
- Live rescaling must preserve fade progress and update `audio._baseVolume`; loop re-entry reads it back.
  `rescaleAudioTarget` is shared by master and per-sound changes.
- Card slider movement updates local draft + live audio; persist once on commit to avoid synchronous
  whole-board JSON writes on every pointermove.
- The volume row is a **sibling** of the card, not a child; it does not inherit card play/drag/prime handlers.
  Card radius remains 12 px independently of box size. Cards are `div[role=button]`, not native buttons.

### Sound priming

- Priming is **one-shot, session-only**, consumed by the next trigger. No persisted key or bundle content.
  Saved named layers (“Model B”) were **rejected by the user**; do not reintroduce them.
- `primedRef` is authoritative: read and clear synchronously before any await to prevent double-consumption.
  React state drives display. Every card/keyboard/future hotkey trigger goes through `playWithPrimes`.
  A `_primeGroup` token lets Stop stop the complete triggered group.
- Desktop right-click / mobile 500 ms hold prime a card; 10 px movement cancels; fired flash lasts 2,000 ms.
  Touch `contextmenu` must not toggle again; arm holds only for button 0; swallow exactly the release click
  and reset its suppression on each new press. Priming is disabled in edit mode.
- Prime All adds every live sound in the selected container and preserves existing primes. The user requested removal of the whole-group action. Undo walks prior queues one action at a time, including Clear all, and expires on playback or profile remount. Offsets, sticky priming and priming from a hotkey picker remain out of scope.
- The user accepted repeated undo, mobile section shortcuts, and Settings tab memory and sidebar movement on 2026-11-15. Prime Group was then removed on all platforms. Android card size now defaults to 90% for a profile without a valid saved value; saved card size and master volume behavior are preserved. Pre-change backup 20261115-231430 verified 3350/3350 included files. Lint passed with 0 errors and 4 warnings, build and coverage exited 0 (47 suites, 587 IDs), all 15 Node checks exited 0, Android preflight passed 9/9 and restore 23/23. Web E2E started; native gates and latest hand-test are pending.
- Latest web E2E passed 443/0/0 (exit 0). Windows E2E from Explorer PID 17204 passed 449/0/3 (exit 1, expected warnings); profile restoration from disk and eight restored uploads verified. Foreground interval ended. Android is running. Latest evidence is in `logs/keep/android-size-20261115/`.
- Updated Windows hand-test build passed (exit 0; 40,969,728 bytes; SHA-256 8E7DF37CFDEE5D75CE9A406E89AD8F8586FAA17E4653D1F90C19875F90D8F701) at `src-tauri/target/release/app.exe`.
- Latest Android first run recorded 439/1/3 (suite exit 2, runner exit 1); Q19 verified default 90% and saved 120%. IP9 silhouette preview did not become ready. The unchanged retry passed Q19 and IP9, but failed IP20/IP21 in the icon suite, 438/2/3 (suite exit 2, runner exit 1). Both runs restored and verified all 28 original keys from disk after cold restart. Android gate remains open; held changes are uncommitted pending Android verification and latest hand-test.
- Latest handover backup 20261116-000948 verified 3385/3385 included files (exit 0); confirmed the Git-backed runner was excluded.
- User accepted the latest changes on 2026-11-16 and explicitly requested commit, push, and prune. Theme inspection found a saved legacy `Ocean` value before and after E2E restoration; selecting a theme corrected the appearance. Theme normalization is deferred.
- Checkpoint verification: Android launch 002122 was blocked by the existing project Vite server on 5173 and was interrupted before seeding. With user approval the server was stopped, the test-owned 5183 reverse cleared, and the existing 5173 reverse preserved. Retry 002734 verified Q19 again but failed IP4/IP5/IP0 (silhouette result absent), 414 PASS / 3 FAIL / 3 WARN (suite exit 2, runner exit 1). All 33 original keys matched from disk after cold restart. No listeners remained on 5173/5183/9224/9225; the runner left the pre-existing emulator running. Android verification remains open and the claim stays active. Evidence is in `logs/keep/android-size-20261115/`.
- Checkpoint `b55b2bc` pushed and verified on `origin/mobile-support`. Keeper `ttrpg-soundboard-backup-20261116-004150` verified 3394/3394 included files (162.9 MB, exit 0); all hashes rechecked after pruning. Six older backups removed and 68 differing file entries preserved under `logs/keep/priming-prune-20261116-004300/`. Backups 20261115-202006 and 20261115-204801 were retained because an unreadable runner prevented completing their audits.
- Follow-up backup 20261115-220012 verified 3306/3306 included files. Mobile rail lists children of the current section and remembers selections per group. Settings remembers its last tab during the app session, starts on General after remount, and shares the navigation drawer animation.
- Follow-up checks passed: lint 0 errors/4 warnings, build and coverage exit 0 (47 suites/586 IDs), all 15 Node checks exit 0, preflight 9/9 and restore 23/23. P37 and Q15 now assert multiple undo steps; Q17 and Q18 cover mobile rail selection and Settings behavior. Initial web ran 411/32/0 (suite exit 2, runner exit 1) because hotkey specs assumed Settings opened directly to Hotkeys. Both specs now explicitly select Hotkeys. Shared fade and transfer specs now use the mobile drawer to change board sections. Web retry is in progress; initial evidence is in `logs/keep/priming-feedback-20261115/`.
- Follow-up web retry passed 443/0/0 (exit 0). Windows from Explorer PID 17204 passed 449/0/3 (exit 1, expected warnings), confirmed 26 keys from disk and restored 8 uploads. Windows foreground interval ended. Android first run recorded 425/3/3 (suite exit 2, runner exit 1) and proved Q15–Q18. Restored the mobile edit rail Add Group shortcut and updated two obsolete top-level rail assertions to verify child shortcuts and selection. Lint 0 errors/4 warnings, build and coverage exit 0 after the mobile-only correction. Android retry passed 439/0/3 (exit 1, expected warnings) and verified all 28 original keys from disk after a cold restart. Test listeners 5173/5183/9224/9225 cleared. Evidence is in `logs/keep/priming-feedback-20261115/`. Changes remain uncommitted pending the follow-up hand-test.
- Refreshed standalone Windows build succeeded (exit 0, 40,969,728 bytes, SHA-256 9965E8A5F0C1C3684D1962634DE728DA761B5708A9628E070F00D81F9F54A85C); use this build for the follow-up hand-test after Windows E2E restoration.
- Follow-up handover backup 20261115-230711 verified 3348/3348 included files (exit 0); confirmed the Git-backed runner was excluded.
- Pre-change backup 20261115-204801 verified 3266/3266 files. The Android hardware keyboard check remains open because no external keyboard is available.
- Backup 20261115-205134 verified 3267/3267 included files with `e2e/e2e-full.ps1` absent as required. The runner is tracked and its blob matches `origin/mobile-support`. Use the working-tree runner for web and Windows E2E.
- The first priming verification registered P35–P38 and Q15–Q16. Full web E2E passed 443/0/0 (exit 0), including P35–P38.
- Windows E2E from Explorer PID 17204 initially recorded 448/1/3 (suite exit 2, runner exit 1). New P35–P38 all passed. P20 press-and-hold played the sound and did not prime it; cause unconfirmed. The unchanged retry passed P20 and finished 449/0/3 (suite and runner exit 1, expected warnings). The original 26 keys matched from disk, 8 uploads were restored, and the foreground interval ended.
- The first Android priming run passed 437/0/3 (exit 1, expected warnings), including Q15/Q16 and the existing touch long-press case. All 28 original keys matched from disk after cold restart. Evidence is in `logs/keep/priming-20261115/`.
- Handover backup 20261115-214541 verified 3304/3304 included files, runner excluded, exit 0. No test app, emulator, or listeners on 5173/5183/9224/9225 remained.

### Fades, files and export/import

- File entries own `fadeIn`, `fadeOut`, `playUntil`; sound-level duration/fades are retired.
  Legacy shared fades migrate to **every** file. `playUntil = 0` means whole file;
  audible end is capped at the measured length. With looping, Play Until is the loop point.
- Fade-in runs at every seam; fade-out ramps into it. The rewind uses a **50 ms watchdog**, not
  `timeupdate` (~4 Hz), to avoid naturally ending/pausing before a short loop rewinds.
- One red state: combined fades meet/exceed audible end. The timeline shows ramps, plateau, unplayed tail and stop marker.
  Unknown metadata stays “Measuring…” until a real audio error; do not mislabel slow loading as unmeasurable.
- Number boxes must not carry HTML `min`, `max` or `step`: off-grid fade values otherwise silently block form submission.
  Keep the percentage boxes readable with `.no-spin`.
- Legacy `file` gets synthesized only when `files[]` is empty. Deduplicate by file identity;
  once a modern list is saved, drop the legacy field instead of accumulating duplicate rows.
- **Provenance is copied, never invented**: audio `storedName` and icon `iconDisplayName` mark uploads.
  Bundled assets have no upload marker and must not be copied into bundles.
  On load, the exact older bad markers are repaired only against the shipped audio/icon catalogue;
  unknown/missing user uploads remain uploads. See `soundFiles.js:32`, `:38` and `App.jsx:2203`.
- Icon recolouring happens at render time and preserves lightness/alpha; it cannot remove an opaque background.
  Upload-time icon preparation addresses this with an opt-in silhouette; user accepted 2026-10-27.
- The fade-edit export defect is fixed and **user accepted** (2026-10-25). FADE14/15 cover saving edits and
  repairing affected profiles; native phases perform actual export. The user's current board also exported
  and parsed in memory: **366,906 bytes / 19 sounds / 7 uploaded files / format 1**.
- `.spellcaster` is a plain zip with manifest/checksums, content-hash dedupe, uploaded files and profile settings.
  Current format3 offers New profile / Merge on native and browser builds. Merge snapshots metadata first;
  every import writes blobs before committing keys. Replace was removed. Missing exports refuse an incomplete bundle;
  unresolved imported sounds are dropped and reported. Custom background images and priming do not travel.
- The per-file import report survives remount via the global one-shot notice. A separate progress dialog was
  declined by the user. The picker has **no timeout**; steps after it have a 30 s bound + Stop waiting.
  A timeout/cancel stops waiting, not native work; never promise that nothing was written.
- Desktop picker paths need the **single-file** `grant_path` runtime grant; siblings must remain denied.
  Never replace it with blanket `fs:scope: ["**"]`. Android uses `content://` SAF URIs directly.
  Desktop picker cancel resolves null; Android rejects with a cancel message. Handle both.
- Pass **Uint8Array**, never Array, to native `writeFile`; desktop otherwise stringifies bytes without failing.
  Keep read-back size/PK-magic validation. `fs:default` already includes read-dir; stat is not granted,
  so deletion confirmation counts files. `fs:allow-remove-dir` does not exist in the investigated plugin version:
  delete files individually; `fs:allow-rename` is granted.
- Register plugins/commands in **both Rust entry points**, plus required capabilities
  (`dialog:allow-save` / `dialog:allow-open`). `platform()` is synchronous.
  A “plugin not found” on Android can also mean a stale APK; verify actual install/build freshness first.
- Restore starter sounds is a **merge**, not a wipe: shipped ordering restored, user sounds/icons preserved,
  groups untouched, idempotent and scoped to the active profile.

## Test harnesses

- `e2e/e2e-full.ps1 -Phase web|win -Suite full`; `e2e/e2e-android.ps1 -Suite mobile`.
  Entry points: `e2e-full.mjs` / `e2e-mobile.mjs`; 14 shared specs plus `e2e/lib/` plumbing.
  Old `run` / `features` suite flags are retired.
- Coverage has **suite and feature registries**. Register new work as planned when starting;
  shipped features need coverage or an explicit visible gap. After test-ID edits run
  `node e2e/check-coverage.mjs --update` and review the ID diff. Check used prefixes before choosing new ones.
  Add new Node checks to AGENTS gate 5 in the same change.
- Run all ten Node checks, even if one fails. Browser specs cannot cover a never-settling post-picker promise
  or a cancel after completion; `bundleGuard.check` supplies that coverage.
- **Windows tests touch the user's real storage and uploads**, shared by installed/dev app.
  Runner snapshots uploads before launch, restores afterward, gracefully closes WebView2, restarts
  and compares the store **from disk**. A page-level “restored” log is not disk persistence.
  Upload snapshots must abort safely on failure. Unmarked empty/missing/corrupt snapshots refuse restore (exit 4).
  New snapshots have a `.state.json` sidecar recording original absence/existence and file count; validated
  empty snapshots restore the original empty/absent state. `snapshotUploads.check.mjs` covers 19 cases.
  `uploads/p_guardprobe/` is an inert restore-test fixture, not a real profile or recovered user content.
- Durable Windows snapshots: `%LOCALAPPDATA%/opencode/e2e-snapshots/` (newest 2 uploads / 5 localStorage).
  Android snapshots stay in `%TEMP%/opencode/`, because they protect an emulator, not the real Windows store.
  Runner/snapshot errors: storage mismatch 5, reload failure 6, snapshot comparison mismatch 7; CDP loss is fatal.
- Preserve desktop inline D/M fixture dependencies. Shared block follows inline tests; platform W leads,
  scroll follows the small-board inline tests, playback precedes fade, profiles precede bundle/refcount,
  reset runs last. Use self-seeding specs, `reloadPage`/post-reload helpers and `awaitBoard`, not fixed paint sleeps.
- `bundle.mjs` must not click native export/import picker buttons; immutable IPC hooks prevent stubbing them.
  It drives the actual bundle/file operations below the picker. Pickers are human-tested.
- Profile tests: creation already switches/remounts; active rows lack Switch; select rows by ID, not name;
  stub confirm in the same expression as clicking; remove every profile the spec creates.
- CDP `element.click()` is not a playback user gesture: use trusted mouse/touch input.
  A live fixture must stay registered in `audioElementsRef`; `paused === false` alone does not prove liveness.
  Bring headed Edge to front before injected input. Define helpers again after reload.
  Parenthesize whole ternaries before converting boolean conditions to PASS/FAIL; other statuses count as WARN.
- Mobile scroller differs from desktop; find the nearest actually scrolling card ancestor.
  Keyboard (Y) and split-view (L) are deliberately not mobile coverage gaps.

## Verification gates

Commands and reporting rules live in [AGENTS.md](AGENTS.md). The table below preserves historical release-helper verification; current Android-runner verification is in the Android E2E restoration section above.

| Gate | Release follow-up result | Exit |
|---|---|---|
| Final backup | `…-20261028-011044`, VERIFY OK 265/265 files, 40.8 MB; final notes postdate keeper | 0 |
| Lint | 0 errors / 3 accepted warnings | 0 |
| Build | Success; existing ineffective-dynamic-import warning | 0 |
| Coverage | 42 suites / 422 registered IDs; 26/26 implemented features covered; one planned, no gaps | 0 |
| Node checks | profileBundle 46/46; profileStorage 32/32; bundleGuard 20/20; profile keys OK; fadeMath 46/46; soundFiles 32/32; iconPrep 35/35; snapshotUploads 19/19 | Each 0 |
| Web E2E | **290 PASS / 0 FAIL / 0 WARN**; `e2e-run-20261028-004702.log` | 0 |
| Windows E2E | **307 PASS / 0 FAIL / 3 baseline WARN**, restore restart-verified; `e2e-run-20261028-005309.log` | 1 |
| Android E2E | **297 PASS / 0 FAIL / 3 baseline WARN**; `e2e-android-20261028-010009.log`; 30 keys restored and verified | 1 |
| User verification | Signed APK generated by user; package/signature verified (apksigner 0). No app UI feature changed; no additional UI hand-test required | PASS |

Focused ICON: **28 PASS / 0 FAIL**, exit 0. IP23–28 cover the reported regressions: slider synchronization,
stable canvas/dialog dimensions, zero encode/decode during slider gestures, card-size preview/dimmed crop frame,
and reusing decoded/prepared images. Pixel-loop optimization matched 17 old masks exactly; desktop median
45.87 → 6.38 ms on the same synthetic 512px workload, not a claim about phone speed.
Native G5/G6b/G7b warnings remain expected; **0 FAIL** is the healthy signal.

## Operational warnings and known environment facts

- Use UTF-8 explicitly when reading/writing. Older PowerShell BOM-less defaults corrupted Unicode in App.jsx.
  Prefer edit tools or explicit `ReadAllText`/UTF-8 `WriteAllText`; do not bulk round-trip source through default
  Get-Content/Set-Content. Check diffs and encoding after edits. BAT working files must remain CRLF.
- Native dev commands watch indefinitely: launch hidden/detached and inspect logs.
  Desktop user launch: `Run Tauri.bat`; web: `Run.bat`; `Build.bat` builds web.
  `Build Android.bat` builds/reinstalls/runs; `Run Android.bat` opens the installed app and starts Vite if needed.
  Both are tracked root scripts; do not use the retired generated `Run App.bat`.
- Android dev apps need Vite alive on **5173**. A standalone `tauri android build --debug` instead bundles assets.
  The E2E runner uses `--host 127.0.0.1` and ADB reverse **5173/5183** for frontend/HMR.
  It preserves compatible existing mappings and removes only mappings it creates. Avoid `--host 10.0.2.2`:
  that address exists inside the emulator, cannot bind Windows HMR, and stalls the CLI frontend probe.
  No VPN or persistent environment changes were made.
- **Codex MSIX virtualization can invalidate Windows native test results.** Its child processes may see
  profile directories canonicalized into `OpenAI.Codex.../LocalCache/Roaming` while the AppData scope resolves
  to ordinary Roaming. This caused permission errors and icon/bundle failures; normal user BAT launch worked.
  Run the gate from the existing Explorer desktop object (`Shell.Application.Windows().FindWindowSW`
  with SWC_DESKTOP=8, then `Document.Application.ShellExecute`), hidden. A newly instantiated Shell.Application
  alone still inherited package context. Do not widen app permissions to mask this environment problem.
- Last recorded toolchain: Rust 1.97.1; Android SDK `%LOCALAPPDATA%/Android/Sdk`, NDK `30.0.16138531`,
  Android Studio JBR 21. AVDs: Pixel_7, Pixel_Tablet, Small_Phone; runner uses Pixel_7.
  Treat historical version numbers as recorded environment, not fresh probes.
- Desktop CDP: **9224** with `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9224 --remote-allow-origins=*`.
  Android runner: **9225**; manual examples used 9223. Forward
  `webview_devtools_remote_<actual-app-pid>`, never assume emulator serial is the socket suffix.
- Raw `Page.reload`/mobile storage seeding is unreliable; use runner reload helpers or a cold start.
  For screenshots use `adb shell screencap -p /sdcard/x.png` + `adb pull`;
  PowerShell binary piping of `adb exec-out screencap` can corrupt PNGs.
- Native dialogs are Win32 `#32770` windows; a hidden app may not be foreground.
  Manual probes should locate PID/class rather than rely on focus. Android `read_file` path is an argument;
  `write_file` passes an encoded path header and binary body.
- Mixed-encoding E2E logs may require reading bytes as Latin-1 and removing NULs; bound output to avoid
  printing audio data-URLs. Open active logs with read/write sharing.
- CMD pitfalls: unescaped `)` in a parenthesized echo ends the block; quoted executable paths inside
  `for /f` command capture can fail (redirect to a temp file); quoted file paths need `usebackq`.
  Verify by running the script, not by quoting theory.
- The real Windows localStorage is under `%LOCALAPPDATA%/com.thespellcaster.mrhorakhty/EBWebView/Default/Local Storage/leveldb/`.
  Never substitute a fixture snapshot for the user's board.
- Raw LevelDB byte searches cannot prove missing profile data: values can be Snappy-compressed,
  and readable fragments need not belong to the preceding key. Preserve raw storage before investigation.
- The 2026-10-11/13 board-loss incident is historical, not the current board.
  Its profile structure was not recoverable from E2E fixtures; the old uploads and copy-outs were later
  explicitly deleted by the user, who held source files elsewhere. Do not claim those copies still exist.
  A copy-out is not a restore into the app. Full inventory/evidence remain in session history.
- Old Desktop emulator/tauri logs (~30 KB, 2026-08-31) were deliberately kept by the user.
  They are diagnostic records, not backup folders or an outstanding cleanup decision.

## Backups

- **Keeper: …-20261101-230139,1763/1763 files,108.1MB,VERIFY OK(exit0).** Two older backups removed after verified push/content audit;30 differing entries preserved at logs/keep/remove-replace-prune-20261101-230258/. Exactly1 backup remains;all1763 keeper hashes rechecked. Final bookkeeping postdates keeper.

- **Release-workflow recovery archive**: `%LOCALAPPDATA%/opencode/backup-prune-history/preserved-before-prune-bd219b9-20261028-release.zip`.
  26 differing older versions / 11 unique contents, all entries round-trip/hash verified.
  SHA256 `2e56a8e66272e1ef6429844667c92942293c0a935040ab158ae724b5ed38a4a6`.
  Adjacent audit-before-prune/prune-result JSON files and audit script retain complete inventories,
  Git-tracked/working-tree membership and final verification. Keep all recovery archives.
- **Studio-sync recovery archive**: `%LOCALAPPDATA%/opencode/backup-prune-history/preserved-before-prune-9c2dfcf-20261027-studio.zip`,
  two differing doc versions, all ZIP entries verified; SHA256
  `ef38d09d5b5354f8211391dbb90acd9a57d0910804fb95e4dd75d3df1804c111`.
  Docs commit `9c2dfcf` was pushed/remote-verified before removing one older backup.
- **Rename recovery archive**: `%LOCALAPPDATA%/opencode/backup-prune-history/preserved-before-prune-6805cef-20261027.zip`.
  38 older versions / 19 distinct contents; all ZIP entries round-trip/hash verified.
  SHA256 `33983ee80b948c818da517c2e36e9d3ba81a119433aeebe9a058db7898e00d1e`.
  Adjacent `audit-before-prune-6805cef-20261027.json` and `prune-result-6805cef-20261027.json`
  retain inventories, Git/working-tree membership, remote SHA and final folder inventory. Keep this archive.
- Use **`backup-project.ps1`**, never bare robocopy. It copies + verifies + repairs, prints exclusions/counts,
  and enforces the 180 MB ceiling. Run before code edits and at completion; full rules are in AGENTS.
- Includes source/docs/tests and `public/assets`; excludes node_modules, dist, .git, target and gen.
  **gen is not wholly regenerable**: backups omit 50 tracked Android files, including MainActivity.
  Git/pushed copies protect them; do not put new hand-maintained files only in generated/ignored locations.
- `public/assets` has **73 tracked files (52 audio / 21 images)**, ~29 MB. They were clone/build-verified after
  the ignore fix `ba57282`. Runtime user uploads are not tracked. User's shipped-content budget is under 100 MB.
- Bitdefender can quarantine `e2e/e2e-full.ps1` from backup folders even after a successful copy.
  The repo e2e folder is excluded from scanning; OneDrive is not (user declined a broad exclusion).
  Verify/repair mitigates this; it does not stop later quarantine. A write-lock can precede removal.
  Never resurrect the hard-blocked filename `e2e-all.ps1`.
- Correct OneDrive desktop path must be constructed as
  `'C:\Users\emire\OneDrive\Masa' + [char]0x00FC + 'st' + [char]0x00FC`;
  do not type/guess accented characters or use capital Ü. Count hidden files with `-Force`.
- Backups accumulate; prune only after verified push. Keep the newest.
  Before later pruning, compare **git tracked paths ∪ working-tree paths**, including untracked files;
  preserve backup-only orphans first. Check what remains after a failed deletion. Sort backup names, not OneDrive mtimes.
  Take the final backup before pruning; do not create another just for the prune's documentation.
- **Personal-tool/research recovery archive**: `%LOCALAPPDATA%/opencode/backup-prune-history/personal-pipeline-cleanup-3f2d84c-20261027-220711/preserved-before-prune.zip`
  (**24,094,933 bytes**), SHA256 `66cc21785cb754ff76d44f6177c51a8828af761ce93eefdf6e2897aa887cc904`.
  **23 distinct contents / 42 references**, including all **18 retired scripts/ paths** (23,438,950 bytes).
  Objects and manifest round-trip/hash verified before pruning. The manifest maps names to objects for restoration
  outside the app. Adjacent audit-before-prune.json / prune-result.json retain full inventories and evidence.
  Two old backups removed (132,131,353 logical file-content bytes). Keep this archive as research/tool recovery.
- **Icon-work recovery archive**: `%LOCALAPPDATA%/opencode/backup-prune-history/icon-prep-4b37c6c-20261027-211228/preserved-before-prune.zip`
  (**2,800,327 bytes**), SHA256 `1fd70c1817ab53c61df8e959931eb8dfb5b3a5fed93760ed0c9fd67aad5249cc`.
  Holds **36 distinct contents / 58 historical references**, including the retired spec (the sole backup-only path).
  Every ZIP object and manifest round-trip/hash verified. Adjacent audit-before-prune.json / prune-result.json record
  the path union, all file hashes, remote verification and final inventory. Removed file contents total 462,165,302 bytes
  (~440.76 MiB); this byte summary was corrected from stored per-file lengths after Measure-Object returned zero for
  ordered dictionaries. Counts, content preservation and SHA256 deletion guards were unaffected. Keep this archive.
- **Preserved older versions**: `%LOCALAPPDATA%/opencode/backup-prune-history/preserved-before-prune-8eda985.zip`
  (2,702,716 bytes). It holds 23 distinct file contents representing 38 older versions; `manifest.json`
  maps original folder/path to each `objects/<sha256>` entry. All entries round-trip/hash verified.
  ZIP SHA256: `9036930ba1b369e1e6816288f743069b141d766de2824323f83e285d36312951`.
  Adjacent `audit-before-prune-8eda985.json` and `prune-result-8eda985.json` retain the complete audit.
  The audit found zero path orphans; it conservatively preserved changed versions instead of relying on
  incomplete local historical Git objects. Do not delete this recovery archive as ordinary backup clutter.
- Raw pre-fade-repair user storage + uploads: `%LOCALAPPDATA%/opencode/e2e-snapshots/pre-fade-repair-20261025-195722`,
  **25 SHA256-verified files**. Keep it as the rollback point preceding startup normalization.
  It is separate from project backups and ordinary runner retention.

## Retired files

- HOTKEYS_SPEC.md: hotkeys shipped and user accepted2026-11-01. Design docs/hotkeys.md; historical spec preserved in docs/session-history.md. Deleted/ignored; tests remain registered.

Keep these retired; .gitignore guards tracked replacements where applicable.
Detailed designs, decisions and inventories are preserved in session history and the pre-cleanup snapshot.

| Retired | Replacement / retained knowledge |
|---|---|
| `launchers/Launch Opencode - ttrpg soundboard.bat` | Personal tool launcher retired by user on2026-11-03; it changed to the project directory and invoked `opencode`. No replacement requested. |
| `opencode-summary.md` | Agent-neutral `PROJECT_STATE.md`; AGENTS owns the cooperative claim protocol. |
| `e2e/e2e-all.ps1`, `e2e-all.ps1.new` | Current full/Android runners; AV-blocked name. |
| `e2e/e2e-run.mjs`, `e2e/e2e-features.mjs`, `e2e/e2e-features.ps1` | Shared platform/scroll/playback specs; unique coverage was ported **before deletion**. Repeat that audit for future test retirement. |
| Generated `src-tauri/gen/android/Run App.bat` | Root Build Android / Run Android scripts. Old generated path stays ignored. |
| `MOVE_COPY_SOUND_SPEC.md` | Shipped behavior above; full design in history (`f7f316e`). |
| `PER_SOUND_VOLUME_SPEC.md`, `SOUND_PRIMING_SPEC.md` | Current sections above; complete prose at `git show c60a355:<file>`. Their manifest `spec` fields are null; deleting a named spec without updating the registry fails coverage. |
| `ICON_PREP_SPEC.md` | User accepted 2026-10-27; complete final design archived in session history; modules/tests own the shipped behavior. |
| `RESTORE_DEFAULTS_SPEC.md`, `ICON_FEATURE_SPEC.md` | Shipped starter-merge and icon behavior; implementation/history retain design. |
| `TESTING_REPORT.md`, `TESTING_REPORT_FOLLOWUP.md`, `EDGE_TO_EDGE_REPORT.md` | Resolved audit records in git/history. |
| Old Android Java paths under `com/mrhorakhty/` (app and buildSrc) | Renamed to `com/thespellcaster/mrhorakhty/`; three tracked files moved; old paths ignored. |
| Personal `/scripts/` folder | Removed at user request 2026-10-27; app has no dependency. User keeps pipeline elsewhere; measurements/design in session history and verified recovery archive. |
| Untracked `scripts/Sound Normalizer/` | Deleted at user's request; playback volume trim supplies the wanted behavior. Do not resurrect a duplicate loudness key/feature without a new design. User retained source copies. |

The claim on line 3 is cooperative, not a mutex. Re-read before every write, never silently take another agent's
claim, release only when complete, and leave it in place on interruption. Follow AGENTS for the full protocol.
