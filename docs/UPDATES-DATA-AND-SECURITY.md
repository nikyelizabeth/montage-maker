# Updates: data safety and security (requirements 2026-11-03 §7, §8, §10)

Source requirements: `docs/spec/2026-11-03-updates-safe-saving-requirements.md`.

## 1. Where user data lives, and why an update never touches it (§7)

An update only replaces the program folder. The installer is NSIS, per-user (`perMachine: false`), with
`deleteAppDataOnUninstall: false` (`package.json` → `build.nsis`), so neither updating nor uninstalling removes any of the data below.
A test (`test/updateDataSafety.test.ts`) pins `deleteAppDataOnUninstall` to `false`.

| Data | Location (Stable; Dev uses the `Montage Maker Dev` names) |
|---|---|
| Settings, workspace layouts, session, jobs, update preferences, security files (`settings*`, `session*`, `jobs*`, `updates.json`, `vault.json`, `security.json`) | `%APPDATA%\Montage Maker Stable\` (the profile's data folder; Dev: `%APPDATA%\Montage Maker Dev\`) |
| Profiles | Registry `%APPDATA%\Montage Maker Stable Profiles\`; each profile has its own data folder (profile 1 keeps the original folder above) |
| API credentials, saved passwords (`browser-passwords.bin`), AI chats (`assistant-chats.bin`) | Inside the profile's data folder, sealed (Windows protection and, when set, the app lock) |
| Browser data (cookies, site data) | Electron session storage inside the profile's data folder |
| Autosaves / recovery copies and project backups | `backups\` inside the profile's data folder |
| Projects | Wherever the user saved the project files (never inside the program folder) |
| Encrypted Libraries and Library | `Documents\Montage Maker Library` (Dev: `Montage Maker Dev Library`), or the folder chosen in Preferences |
| Exports | `Videos\Montage Maker` (Dev: `Montage Maker Dev`) or the chosen folder |
| Models (AI) | `%APPDATA%\Montage Maker Stable Models\`, shared by profiles |
| Caches (thumbnails, proxies, render cache) | `thumbs\`, `proxies\`, `render-cache\` inside the profile's data folder; scratch work in `%TEMP%\montage-maker-work-stable` |

Stable and Dev are separate everywhere: different app ids (`com.montagemaker.app` / `com.montagemaker.app.dev`), data folders
(`src/main/channel.ts`: `DATA_FOLDER`, `WORK_FOLDER`, `OUTPUT_FOLDER`), update channels (`latest` / `preview`) and installers
(`dist` / `dist-dev`). Neither reads the other's folders.

## 2. Data-format migrations (§7)

`src/main/dataMigration.ts` (tests: `test/updateDataSafety.test.ts`). Called once at start-up for the profile's data folder,
before anything is read.

- `data-version.json` in the data folder records the data format (`DATA_VERSION`, currently 1). A folder without the file is the baseline, 1.
- To change the data format: add a `DataMigration` to `DATA_MIGRATIONS` (`from`, `incompatible`, the `files` it may change/create/delete, `run`, `verify`) and raise `DATA_VERSION`.
- Before an `incompatible` migration the listed files are copied, with checksums, to `update-backup-v<from>-to-v<to>-<date>` inside the data folder. Then the migration runs and is verified.
- On any failure the files are restored exactly (files the migration created are removed), the version is **not** stamped (it is tried again at the next start), and a dialog shows the recovery message with the backup folder.
- If the restore itself cannot be verified, the message says so and how to copy the files back by hand. The backup folder is never deleted automatically.
- Data written by a newer build (`version` above `DATA_VERSION`) is left untouched and the app says so instead of opening it.
- Only plain file names inside the data folder are accepted (no `..`, no absolute paths).

Recovery by hand: close Montage Maker, open the backup folder named in the message, copy its files over the same-named files in the data folder, and delete `data-version.json` only if told to by support.

## 3. Security of updates (§8)

- Updates come only from the public GitHub release repository over HTTPS (`RELEASE_SOURCE` in `src/shared/updates.ts`; `build.publish` in `package.json` names the same one). A local `http://127.0.0.1` test feed is accepted only by a build run from a development folder (`isLocalTestFeed`), never by an installed build.
- electron-updater checks the downloaded file against the sha512 in the release's `latest.yml` / `preview.yml` and discards a mismatch; the app reports "failed its integrity check".
- A checksum only shows that the file was not damaged or swapped on the way; **it does not prove who published it.** The UI and these docs say so. Builds are not code-signed yet.
- Channel separation: Stable follows `latest` and offers only plain `x.y.z` releases that are not flagged prerelease/draft and not named like an unstable build; Dev follows `preview`. Downgrades are off (`allowDowngrade = false`).
- No token is ever bundled. `scripts/check-no-tokens.mjs` fails the build if a GitHub token (`ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_`) or a `token:` line in an update config appears in `out/`, `package.json` or the unpacked app. `npm run dist` / `dist:stable` run it before and after packaging; run it alone with `npm run check:tokens`. A `GH_TOKEN` is read only from the environment of the person releasing, and only with `--upload`.

### Code signing (prepared, disabled)

Nothing is signed until a certificate exists. What is needed:

1. A Windows code-signing certificate (an OV/EV certificate, or Azure Trusted Signing) issued to the publisher.
2. `node scripts/dist.mjs stable --sign` with `CSC_LINK` (certificate file path or base64), `CSC_KEY_PASSWORD` and `MM_PUBLISHER_NAME` (the certificate subject name) set in the releasing person's environment (never in a file in the repository).
3. With `--sign`, the build passes `win.signtoolOptions.publisherName` to electron-builder, which writes it into `app-update.yml`; electron-updater then also requires every downloaded installer to carry a valid signature from that publisher. This is the step that proves publisher identity.
4. Without `--sign`, every `CSC_*` variable is removed and auto-discovery is off, so a build is never signed by accident.
5. Then change `signed: false` in `UpdatesView` and the "not code-signed" wording in `UpdatesDialog.tsx`. Azure Trusted Signing uses `win.azureSignOptions` instead of `signtoolOptions` (add it to `dist.mjs` then).

## 4. First start after an update (§10)

- `UpdatePrefs` (`updates.json`) keeps `seenVersion` and the notes of the downloaded version (`pendingNotes`). On the first start of a newer installed version the "Montage Maker was updated to X" screen shows those notes once, then records the version. A fresh install records its version silently (no screen). Switch off with Preferences → Updates → "Show What's New after updating".
- It is requested only while the app is unlocked (`UpdateNotice` `unlocked`), so a locked app shows it after unlocking, and showing it never unlocks, decrypts or opens anything.
- Workspace and project restore follow the existing preferences; the screen is only an overlay.
- Existing users updating to the first version with this feature get no screen once (nothing to compare with).
