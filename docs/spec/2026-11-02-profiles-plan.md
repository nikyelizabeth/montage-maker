# User profiles build plan (tasks P0-P15)

Status: plan, senior-reviewed (section 11; section 10 "Changes from the senior review" is binding and overrides earlier sections where they differ). No feature code yet.
Source: owner decision 2026-11-02 21:59 (build profiles now, after the Timeline/Storyboard/Media plan `2026-11-02-tsm-plan.md` and its rechecks, then release, then AI work). Requirements: `2026-11-02-timeline-storyboard-media-profiles-requirements.md` Part 4 (sections 13-18). Product decisions: `2026-11-01-user-profiles-design.md` (owner decisions) and its audit addendum of 2026-11-02. Security background: `docs/SECURITY.md`, `2026-11-02-d10-security-design.md`.
Hard rules carried in: no cloud accounts, no licensing as a prerequisite, Stable 1.2.0 data is never touched (CLAUDE.md), admins can never read another profile's encrypted data, decoy credentials never unlock real data.

## 0. Architecture review (what exists and what it means for profiles)

### 0.1 The isolation unit is the data folder (already true)
- `src/main/index.ts:307`: `app.setPath('userData', MONTAGE_USER_DATA || %APPDATA%\<DATA_FOLDER>)`, where `DATA_FOLDER` is `Montage Maker Stable` or `Montage Maker Dev` (`channel.ts:13`). `setDataDir`, `configureAudit`, settings, `vault.json` (+ `.bak`, `vault.pre-argon2.json`), `security-log.bin`, jobs, the session autosave, `browser-passwords.bin`, the Chromium partition `persist:browser` (cookies, history), Crashpad, caches (`metaCache`, thumbs, proxies, frame strips) all live under it. One data folder = one profile worth of state. Tests already prove it (`MONTAGE_USER_DATA`).
- Not inside the data folder today (must become per profile): the Library root (`Documents\Montage Maker Library` / `... Dev Library`, `library/service.ts:44-50`, `libraryDir()` from a setting), default outputs (`Videos\Montage Maker`), the decrypted staging folder in the Windows temp folder ("restricted to your Windows account", SECURITY.md item 2) and its crash cleanup, the app's temporary work folder (`work.ts`), proxies/strips if they use the shared temp, `app.addRecentDocument`/jump lists, tray (`background.ts`), notifications, `profile.json`'s single `Profile {displayName, autoOpen}` (`profile.ts`), the wipe, and the global single-instance lock (`index.ts:318`). Section 1 turns this into an audit table that task P1 completes with exact `file:line` evidence before any change.
- Electron derives the single-instance lock from the user-data path, so once each profile process sets its own userData the lock becomes per profile with no extra work. The existing global lock then only protects the picker role (section 2.2). P3 proves this with a test (two isolated dirs, both start) before relying on it.

### 0.2 Security building blocks that are reused, not rebuilt
- Keyring/vault: key wrapped by PIN/password (Argon2id, parameters stored and authenticated with the wrap), optional master password, security questions, recovery key; wrong-try counters, "password after a while", erase policy, section locks, decoy (`decoy.ts`, a session in which the real key is never loaded). All per data folder, so all per profile for free.
- Keyring supports several wraps per domain (password + recovery). Sharing adds wraps for members (section 5), it does not need a new primitive for the symmetric part.
- `writeAtomic` (atomic.ts) and the `.bak` convention for every registry file.
- Jobs (D11): one-at-a-time queue per process, saved job list per data folder, hide/restore and background run, tray shows only a count, none while locked, protected jobs pause on lock ("no background key authorization exists yet").
- Updater (D12): electron-updater, per installation, `work()` hook reports jobs/library busy for the "wait for work" prompt, `beforeInstall` flushes the window. Written for one process.

### 0.3 What does not exist (the build)
Registry of profiles, picker, launcher/handoff between processes, profile manager, admin model, visibility and hidden slots, per-profile Library/outputs/staging roots, sharing, cross-process coordination (updates, staging cleanup, estimate note), migration of the existing data, limit hook, threat-model text.

## 1. Per-profile path and global-state audit (to be completed in P1, evidence per row)

| Item | Today | Rule after profiles |
|---|---|---|
| userData | one folder per channel | one folder per profile; profile 1 = the existing folder, untouched |
| single-instance lock | global per channel (`index.ts:318`) | per userData (Electron) for profile processes; a separate lock for the picker role |
| Library root | `libraryDir()` default Documents\Montage Maker Library | per profile setting; profile 1 keeps its location; new profiles default as in 3.3 |
| Outputs | Videos\Montage Maker | per profile; privacy option keeps it out of name-labelled folders |
| Decrypted staging / work / proxies / render cache in %TEMP% | shared names, crash cleanup "at next start" | subfolder keyed by the profile's random folder id; cleanup deletes only its own subfolder and never another live profile's (hazard H1) |
| Tray, toasts, taskbar | one set, count only | per process; none at all for hidden profiles |
| Recent files | `settings.ui.recent` + possible `addRecentDocument` | in-profile list only; Windows list skipped when the privacy option is on |
| Wipe | removes `profile.json` and data | per profile |
| Logs, security log, audit | per data folder, content-free | unchanged; profile display name never logged, folder id only |
| Updater prefs | `readAppJson('updates')` per data folder | install-wide check state shared (section 6.3); per-profile preference allowed |
| Command line | project file argument | never carries a secret or a name; folder id only |

### 1a. Audit evidence (P1, 2026-11-02, checked against code)
- userData: `index.ts` (`setRole(parseRole(process.argv))` then `app.setPath('userData', MONTAGE_USER_DATA || userDataFor(...))`); legacy role = `appData\<DATA_FOLDER>` unchanged (golden test).
- Single-instance lock: `index.ts` `lockEnabled()` (`profileContext.ts`): on unless `MONTAGE_USER_DATA` is set and `MM_ENABLE_LOCK` is not `1`. Electron keys it by userData, so each role has its own lock.
- Work / staging / proxies: everything goes through `work.ts` `workRoot()` (extract `extract.ts:1147`, `library/access.ts:109` staging, `library/outputs.ts:42`, `estimate.ts`, `jobs.ts`, `index.ts` setup/storage/scan exclusion). Now `os.tmpdir()/<WORK_FOLDER>[-<folderId>|-picker]`: a sibling folder per role, so legacy cleanup (`cleanStaleWork`, own root only) cannot reach another profile's folder.
- Odd one out: `ffmpeg.ts` long filter-graph files used `os.tmpdir()/montage-maker-work` (not the channel folder, never cleaned). Legacy keeps that path; profile roles use `montage-maker-work-<folderId>`.
- Render cache: `storage.ts:17` is under the data folder (already per profile). Library root, outputs, recents, tray, AUMID, updater prefs: unchanged in P1 (later tasks per the table).
- Cross-profile cleanup: `sweepDeadProfileWork(tmp, base, ownId, isAlive)` removes only other folders whose owner is dead; not wired until P3.

## 2. Process model

### 2.1 Roles
One executable, three roles chosen at start by arguments (parsed before `app.setPath`):
1. **Legacy/profile role** `MontageMaker.exe` with no role flag, no registry present: exactly today's behaviour (profile 1's folder, global-style lock). A user who never adds a profile never runs any profile code path (decision 1).
2. **Picker role** (`--mm-picker`): reads the registry, shows the picker (and nothing else), authenticates, then launches or reaches a profile process and exits.
3. **Profile role** (`--mm-profile=<folderId>` plus a handoff pipe name): `userData` = that profile's folder; everything is as today, one profile per process.

### 2.2 Launch and handoff
- Starting the app with a registry present starts the picker. If exactly one visible profile exists and "open automatically" is on (and no hidden profile can exist to be typed), the picker skips its window and goes straight to launching.
- The picker creates a one-shot named pipe with a random name and passes only `--mm-profile=<folderId> --mm-handoff=<pipeName>` (and the project path argument if one was given). Nothing secret or identifying (no name, no location of a hidden profile, no password) is ever put on the command line or in the environment, because any process of the same Windows account can read both.
- The child connects to the pipe and reads a small JSON message: the folder location (needed for hidden profiles, whose location is inside the encrypted slot), the entered secret kind and value (PIN/password) so that the child verifies it against its own vault (the picker proves nothing; the child decides), the project path. The child answers over the pipe with ok/failed; the picker zeroes its copy and exits.
- If a process already owns that userData, Electron delivers `second-instance` with the new argv to it. The running process reads the pipe name from that argv and fetches the message the same way. A running, unlocked, windowless profile ("kept running") re-attaches to a window only after its own vault confirms the secret.
- File association (double-click a `.json` project): launches the exe, which becomes the picker; the project path travels through the handoff to the chosen profile. It is never sent to a profile without that profile's sign-in.
- Sign-out in a profile process: closes the windows, applies the chosen job policy (section 4.1), starts a picker, and either exits or lingers windowless until its queue is done.

### 2.3 The registry (`profiles.bin`) and where it lives
- Location: a sibling of the channel's data folder, `%APPDATA%\Montage Maker Stable Profiles\` (dev: `Montage Maker Dev Profiles\`). The existing data folder (profile 1) is not modified by creating it, so a downgrade to 1.2.0 still opens profile 1 as before and an interrupted migration needs no repair of profile 1. (This departs from the design doc's `...\profiles\<id>` under the data folder; the reason is that nesting other people's folders inside profile 1's folder would put them into profile 1's wipe, backups and file scans. Recorded as decision 2.)
- Profile folders: `<registry root>\<random 16-hex>\`. The default location is that; the owner may choose any folder or a removable drive (the location is stored in the visible entry, or inside the encrypted slot for a hidden profile). A few empty decoy folders are created at the first profile.
- `profiles.bin`: fixed number of equal-size slots (16). A visible slot holds `{id, displayName, avatarRef, location, isAdmin, visibility, lastUsed, usernameHash}` in the clear, authenticated as a whole by a registry MAC derived from nothing secret (tamper detection only, not secrecy). A hidden slot is AES-256-GCM under a key derived (Argon2id) from `username + password`; unused slots are random bytes. One derivation per attempt, trial-decrypt all slots, constant work whatever the answer (no timing signal for existence).
- Writes: read-modify-write under an exclusive lock file `profiles.lock` (pid + start time, stale takeover), atomic replace plus `profiles.bin.bak`, a monotonic counter, so two processes cannot lose each other's update.
- A visible-only index (`profiles.index.json`) may exist for speed and never mentions a hidden profile.

## 3. Profiles, admin, visibility

### 3.1 Data per profile
Everything in 14 of the requirements: home and recents, projects and autosaves, Library and collections, media metadata and indexing, settings, workspace layouts, Browser sessions/history/cookies/saved credentials, jobs and history, security settings, recovery credentials, Adult Mode preferences and providers. All sit under the profile's own userData, plus its Library and outputs roots. The Browser partition name stays `persist:browser` because the userData differs per process (no shared Chromium profile).

### 3.2 Names, username, avatar
- `displayName` (1-40, shown), `username` (typed to sign in to a hidden profile; unique case-insensitively across visible profiles at creation; a hidden profile cannot see whether a username is taken, so uniqueness is by derivation: a clash only means the slot already decrypts, the create flow checks that and says "choose another").
- Avatar: optional, a small image (max 128x128, 24 KB, PNG/JPEG re-encoded at import) stored in the visible slot area of the registry; never for hidden profiles.

### 3.3 Locations and defaults
Visible profile: Library `Documents\Montage Maker Profiles\<display name>\Library`, outputs `Videos\Montage Maker Profiles\<display name>`. With the privacy option "keep outputs out of name-labelled folders", or hidden: Library and outputs under the profile's own data folder (random id), nothing named. Profile 1 keeps its existing locations (nothing moves, nothing is copied).

### 3.4 Admin model
- Profile 1 ("Me") is admin. Admin can add, rename, remove profiles and grant or revoke admin. Anyone can delete their own profile after confirming with their own credential. The last admin cannot delete itself while other profiles exist.
- Becoming admin: setting chooses approval on the spot (an admin enters their credential on the picker), from the admin's profile, or both (default both).
- Admin approval needs an admin credential. Once a second profile exists, the admin profile must have a PIN/password (the create flow requires setting one first). With no lock there is nothing to approve with; that is stated in the UI.
- Removing someone else's profile: admin confirms with own credential, the dialog lists what is deleted (their data folder, their private Library copies and outputs inside that folder) and what is kept (shared items, files outside the folder). Encrypted data of a removed profile becomes unreadable (keys go with the folder).
- Admins cannot see, list or manage hidden profiles. A hidden profile can only delete itself.
- Admin flags are in the clear registry: anyone who can write the file can flip them (threat model 9). They gate UI and removal; they never gate decryption.

### 3.5 Visibility
- Always shown; shown for a time after last use (default 7 days) then treated as hidden for listing; hidden. Switching a profile to Hidden turns on the privacy options listed in the design (password not PIN, app-file encryption, outputs out of name folders, no Windows recent/jump lists, no names in notifications/tray) and locks them on; any profile may turn any of them on separately.
- Moving visible to hidden re-writes the slot (visible entry replaced by random bytes, hidden slot written) in one registry transaction; moving back reverses it. Both need the profile's own credential.
- "Shown for a time" expiry is evaluated on the picker start from `lastUsed` stored in the visible slot; once expired, the slot is converted to a hidden slot only if a username+password exists (otherwise the profile stays listed and the UI says it cannot expire without a password; decision 5).
- Honest wording from the design stays in the UI.

### 3.6 No hidden-profile traces (checklist the P7 tests enforce)
Recents (Windows and in-app), jump lists, notifications, tray, taskbar thumbnail names and window titles (title is "Montage Maker" only for hidden), crash dumps and logs (content-free; folder id only), command lines (folder id and pipe name only), environment, temp subfolder names (random id), output names, the registry itself (random bytes), the install-wide update state (no per-profile fields), the run registry (section 6.1, opaque entries). Anything left over goes into the threat model.

### 3.7 Decoy
Decoy credentials exist per profile as today. At the picker a decoy credential of profile A starts A's decoy session (A's process, real key never loaded). Decoy never unlocks, lists or touches any other profile. A hidden profile's decoy is reachable only after its username+password found its slot, so wrong credentials look identical to "no such profile".

## 4. Switching, running work, sign-out

### 4.1 Sign-out policy (owner decision: jobs keep running while another user signs in)
- On sign-out with running work the user chooses: keep running or pause and lock.
- Unprotected jobs: keep running windowless, as that profile's own process; the process exits when the queue is done.
- Protected jobs (read protected media or a protected project): default is pause and lock (keys zeroed, staging deleted), because a kept-running protected job needs the key in memory and decrypted staging files for the whole job. The user can pick keep running after an explicit warning that names exactly that; this is the owner's "no exposure of decrypted content" line held by default (decision 6).
- The profile's windows close, undo history is dropped, the autosave and queue stay. Unsaved changes: same save/discard prompt as closing the app; discarding keeps the autosave for the next sign-in.
- Detached windows belong to the process and close with it. Browser sessions stay in the profile's partition; downloads in flight continue only under "keep running", otherwise they stop (extraction jobs are not saved across restarts today).
- Tray/toast: a kept-running visible profile shows the count-only tray entry as today; a hidden profile shows nothing, ever; completion notices are queued in its job history for the next sign-in.

### 4.2 Resource caps
A running profile process costs an Electron process tree (a few hundred MB). Default cap: 4 live profile processes; picking a fifth explains which to close. Settable by an admin (decision 7). The estimate dialog shows "another profile is exporting" from the run registry (6.1) without naming it.

## 5. Sharing

### 5.1 Model
`<registry root>\shared\` holds shared project files and shared Library folders plus `shared.idx` (plain JSON, atomic): per item `{itemId, ownerId, kind, members:[{profileId, mode: view|edit}], encrypted, wraps}`. Members are visible profiles only; a hidden profile can take part only by importing a grant file it created itself (decision 8, built last, may be deferred).

### 5.2 Unencrypted shares
Plain shared storage plus the membership list. Revoke = remove the member entry; copies others exported stay theirs. The list is advisory under one Windows login (threat model).

### 5.3 Encrypted shares: how a member gets a key without a shared password
The existing wraps are password-wrapped (symmetric). To give a member access without them typing the owner's secret, every profile that has any lock gets an X25519 key pair (`profile-id.key`), the private key wrapped under the profile's own app-lock key, the public key in the visible slot. The owner wraps the folder key to the member's public key (ephemeral X25519 + HKDF + AES-GCM, domain-separated, wrap bound to `itemId` and member id) and stores it in `shared.idx`. A member profile unwraps with its private key when signed in and unlocked. Revoke = delete that wrap and re-key the area for new files (old files stay readable with the old key by anyone who kept it, said plainly). A profile with no lock cannot receive encrypted shares (UI says set a password first).
This is new cryptographic design: the first step of P9 is a written design reviewed by `senior-engineer` before any code.

### 5.4 Editing
One editor per shared project: a lock file in the shared area naming profile id, pid, start time, heartbeat (stale after 60 s, taken over safely). Others open read-only or as a copy. Library shared folders use the Library's own concurrency rules; edit members are serialized by the same lock for index writes.

### 5.5 Copy between profiles
Copy-out/import of assets goes through an explicit export bundle (a file the owner saves and the other imports), never by reading another profile's folder. Nothing shares browser credentials, keys, or the whole Library silently.

## 6. Cross-process coordination (no shared secrets, no identities)

### 6.1 Run registry
`%LOCALAPPDATA%\Montage Maker <channel>\run\<random>.run` (one per live process; content: pid, start time, `{role, jobsRunning}`; no profile id or name). Used for: the process cap, "another profile is exporting", updater coordination. Stale entries are detected by pid+start time.

### 6.2 Cleanup hazards (H1)
Every startup cleanup (staging, work, render cache, partial files) is scoped to the profile's own subfolder; the global "delete leftover restricted folders" logic is rewritten to never touch a folder whose run entry or lock file is live.

### 6.3 Updates
Installer needs all instances closed. The updater check state is install-wide; the "restart to install" action: reads the run registry, shows "N profile windows/processes will be closed" with job counts, refuses while any process reports running jobs unless the user confirms, asks each process to close through its own pipe (every process listens on a pipe named by its run entry; the message is only "close"), then runs `quitAndInstall`. A hidden profile's process is closed without naming it. If a process does not close within 30 s the installer prompt is shown with the same text as today.

## 7. Migration of the existing install (requirement 18)

Principle: nothing moves and nothing is rewritten in the existing data folder except additive files, so stable 1.2.0 data stays where it is, encryption/recovery (vault, wraps, library keys) are byte-identical, no media is copied, and rollback is "delete what migration added".

1. **Lazy adoption** (decision 1). Migration runs only when the user first chooses "Add profile" (or Settings > Profiles > Set up). Before that, behaviour is today's.
2. **Preflight** (no writes): the data folder is not in use by another live process; free disk space for the small backup; `vault.json` readable (or its `.bak`); existing Library and outputs paths resolve; registry root writable. Any failure: stop, nothing changed, message with the cause.
3. **Backup**: copy of the small, critical files only (vault.json, .bak, vault.pre-argon2.json if any, settings, profile.json, security-log.bin, library settings file, jobs list) into `<registry root>\migration-backup-<timestamp>\` with a manifest of sha256 per file. Media and the Library are never copied. The user is told the folder and can also make a full backup first with the Library's backup function (offered, not required).
4. **State file** `migration.json` in the registry root: `started -> registry-written -> profile-meta-written -> verified -> done`; every step atomic. Startup finding any state other than `done` runs recovery: verify with the manifest and either complete (if all steps up to a point are valid) or roll back.
5. **Steps**: create the registry with profile 1 as slot 0 (visible, admin, display name from `profile.json` or "Me", folder = the existing data folder path, random id assigned), add `profile-meta.json` beside `profile.json` in the data folder (id, admin, visibility; ignored by 1.2.0), create decoy folders. The `profile.json` Profile object is read, not changed. No setting of the Library or outputs location is changed.
6. **Verify**: re-read the registry, check slot 0 decrypts/validates, start-time check that the profile process can open the same vault (a dry unlock-free read of the vault header and a hash comparison of every backed-up file against the live file). Any mismatch: rollback.
7. **Rollback**: remove registry files, `profile-meta.json`, restore any backed-up file whose hash changed, mark `rolled-back`; the app starts in legacy mode. The migration backup folder is kept until the user deletes it.
8. **Downgrade**: 1.2.0 ignores unknown files and opens the data folder as before; profile 1's data is unchanged. (Documented limit: after profile 2 exists, 1.2.0 can only reach profile 1.)
9. **Stable/Dev**: separate registry roots per channel, separate migration state, separate AppUserModelIds; a Dev build never reads the Stable registry. A test asserts the two roots are different and that opening one never creates files in the other.
10. **Updates**: `electron-updater` is unaffected (same install location, same app id). The 1.3.0 build with an old data folder and no registry runs in legacy mode; no data format change until the user opts in.
11. **Validation**: fixtures built by tests under `%TEMP%` in real shapes (plain; app-lock with PIN; app-file encryption with password and recovery; decoy; Library with protected folders and a project password), migrated, then each opened through the profile role and compared (unlock works, recovery key works, decoy works, Library items readable, recents kept, settings kept). Fault injection at every state-file step (kill, truncated registry, locked file, full disk) must end in either `done` or `rolled-back` with fixture bytes unchanged. No real user data is touched; the owner runs the final check on a copy of their own Dev data, and on Stable only after release with their own backup (not by this project).

## 8. Free-edition limit hook (no licensing built)
`shared/entitlements.ts` exports `profileLimit(): number` (returns `Infinity` now) and `canCreateProfile(visibleCount): {ok:true}|{ok:false, reason}`. Create, import and "become hidden" all call it. Existing profiles beyond a lower limit stay usable and removable (a lapsed license must never lock data); only creation is blocked. Whether shared items count toward limits stays open (design doc). Licensing belongs to the installation, not a profile.

## 9. Threat model note (goes into SECURITY.md in P13)
Covered by profile isolation: another person using the app on the same Windows login who has no credentials (locked profiles: encrypted at rest with per-profile keys, process isolation, no shared caches or Browser state); casual browsing of folders and the picker (random folder names, fixed slots); a lost disk or backup (for profiles that use app-file encryption and passwords); admin overreach (admins cannot decrypt, only delete).
Not covered: any program or person running as the same Windows account while a profile is unlocked (memory, staging copies, keystrokes); Windows administrators; the OS (file dialogs' recent-file MRUs, Prefetch, thumbnail cache, pagefile, hibernation, crash dumps); someone watching the machine (Task Manager shows Montage Maker processes, a hidden profile's activity can be noticed); tampering with unsigned registry fields (admin flags, visibility) by someone with write access (they stop UI mistakes, not attackers); offline guessing of a 4-8 digit PIN (hence hidden requires a password); anyone with the Windows account password / DPAPI (seals are per account, add nothing between profiles); shared (non-encrypted) items; copies a member already exported; a hidden profile existing at all is detectable by an admin-level examiner (folder exists, slots high-entropy, process runs). Different Windows logins remain the real separation and the UI says so.

## 10. Changes from the senior review (binding; overrides sections 0-9 where they differ)
1. **No secret crosses between processes.** Section 2.2's handoff of PIN/password is dropped. The picker only selects a profile id; the profile process shows its own lock screen and verifies the secret itself. Visible profiles: the picker passes `--mm-profile=<folderId>` only (location read from the registry by the child). Hidden profiles (username+password typed in the picker, needed to find the slot): the picker hands over only the folder location and the slot key material the child needs, through an inherited stdio pipe or a child-created named pipe with an explicit owner-only DACL and a random nonce; the channel is chosen by the P0 spike (stdin of a GUI Electron exe on Windows is unproven). Already-running case: `requestSingleInstanceLock(additionalData)` and the `second-instance` additionalData argument, never argv.
2. **The picker has its own userData** (under the registry root, `picker-data\`), never profile 1's folder, so profile 1 stays untouched and the picker's lock cannot collide with profile 1's.
3. **Liveness and locks use a per-process named pipe bound as the first instance** (dies with the process), not pid/start-time lock files (Node cannot take exclusive handles; stale takeover is racy). Applies to `profiles.lock` (registry write mutex), the run registry (section 6.1: the pipe name is the liveness oracle, entries are just pipe names), the edit lock of shared projects, and staging cleanup. The data folder also gets a second guard inside it (the folder's own pipe/mutex name derived from its folder id), because Electron's lock is keyed by the path string and a junction, 8.3 name, case change or drive-letter change (removable drives) can defeat it.
4. **Staging/work cleanup (H1) moves to the first stage**: `os.tmpdir()/montage-maker-work` (`work.ts:10`, `ffmpeg.ts:34`) and the restricted staging folders are keyed by folder id and cleanup removes only the process's own subfolder (and only folders whose owner pipe is dead), before any second process can exist.
5. **One install-wide updater owner.** `autoInstallOnAppQuit` (`updateCheck.ts:162,195`) is forced off whenever the run registry shows other live processes; quit-of-one-profile never launches the installer. Only one process checks/downloads at a time (pipe-guarded shared updater cache). The "restart to install" flow of 6.3 stays. Version skew: a windowless old-version process that outlives an update is asked to close by the same flow; a process that finds a newer install on next sign-in restarts itself.
6. **Hidden-slot crypto is a written design reviewed before the registry is built (P2 first step).** Required content: per-file random salt and Argon2id parameters in the header; fresh nonce on every rewrite; every sign-in (visible too) rewrites the file so mtime reveals nothing; `.bak`, `profiles.index.json` and NTFS history must not keep old visible bytes after visible-to-hidden (re-randomize/overwrite the bak, no index entry ever, index regenerated); a hidden profile's process holds its slot key in memory for `lastUsed`/location updates and zeroes it on lock; converting an existing named Library/outputs to hidden means a verified move into the data folder (or refusal), never silent; **profile 1 (well-known path) cannot be made truly hidden**: Hidden is refused for it ("Hide from the list" only, stated honestly) unless the user first moves its data to a new profile (out of scope).
7. **Cross-process export semaphore** (recommendation 1): heavy jobs (export, conversion, split) take a machine-wide token via a named-pipe lock, default one at a time across profiles; the user may allow two (decision 11). The estimate shows "another profile is exporting" and the queue waits instead of starting a parallel ffmpeg/NVENC. Replaces the "two exports can run at once" line in the design doc.
8. **Per-profile AppUserModelId** (`com.montagemaker.app.<folderId-hash>`) for profile processes, or jump lists and `addRecentDocument` disabled outright (default: disabled for everyone in profile mode); notifications and taskbar grouping are keyed by AUMID. Window titles are the neutral "Montage Maker" for hidden profiles; the command line only carries the folder id.
9. **Removable/moved profile folders lose DPAPI-sealed parts** (PIN/question wraps, Browser passwords): stated in the UI when choosing a location; password or master/recovery unlock still works; handled by the existing "wrap missing" path.
10. **Migration preflight** must not count the migrating process itself as "in use": it uses the pipe liveness check and ignores its own pipe.
11. **Test caveat**: the single-instance lock is skipped under `MONTAGE_USER_DATA` (`index.ts:318`). P0/P3 must test the lock with real paths (no env override) in a throwaway folder, and add an env switch that enables the lock for isolated test dirs.
12. Task order changed: P0 spike first; H1 cleanup and the updater guard land before the launcher; the slot-crypto review precedes the registry.

## 11. Senior-engineer review (2026-11-02, once)
Verdict: proceed with changes. Blockers: (1) secret passed through a discoverable pipe, (2) picker without its own userData, (3) racy pid/lock-file liveness, (4) auto-install on quit with several processes, (5) hidden-slot format unreviewed. Ranked recommendations: export semaphore; per-profile AUMID or no jump lists; second guard inside the data folder; DPAPI loss on moved folders; check extractProxy's loopback port is not surfaced (per process, fine). Checked correct: Electron's lock is keyed by userData on Windows and `setPath` runs before the lock (`index.ts:307/318`). All of it is applied in section 10.

## 12. Decisions for the owner (defaults chosen; continue unless told otherwise)
1. Migration is lazy: nothing changes for anyone who never adds a profile. (Alternative: adopt automatically at the first launch of the profiles build.)
2. Other profiles live in a sibling folder (`Montage Maker Stable Profiles`), not inside profile 1's folder; profile 1 stays where it is.
3. New profiles' Library/outputs default under `Documents\Montage Maker Profiles\<name>` and `Videos\Montage Maker Profiles\<name>`; privacy options and hidden profiles keep them inside their own data folder.
4. Once a second profile exists the admin profile must have a PIN/password.
5. "Shown for a while" expiry only works for profiles with a username and password; others stay listed.
6. Sign-out: protected jobs default to pause and lock; keep running is an explicit warned choice. Unprotected jobs keep running.
7. At most 4 live profile processes at a time (admin can change).
8. Sharing with a hidden profile is not offered in lists; it needs the hidden user's own grant file (last task, may be cut).
9. Avatars: tiny re-encoded image, visible profiles only.
10. Sharing mode is per item: view/use or edit; folder-level for Library, file-level for projects.
11. Heavy jobs run one at a time across all profiles (an admin may allow two).
12. Profile 1 cannot be made truly hidden (only dropped from the list); hidden profiles are new profiles.

## 13. Task breakdown
Each task is one Sonnet session. Unless stated, a task runs `npm run typecheck` and the test files for its change and commits once; stage-end tasks run full `npm test` + `npm run build` and real in-app checks with screenshots (planning/app/shots/) looked at by eye. HANDOFF "Exact next step"/CHECKLIST updated only when a step completes. No task needs Opus. Builds start after the Timeline/Storyboard/Media plan and its rechecks, and the release.

### Stage P1 - Foundations (no visible feature)
- **P0** Spike (measured, records numbers here): (a) handoff channel for the hidden-profile case: inherited stdio vs child-created pipe with DACL, from the packaged-style Electron exe on Windows; (b) per-process pipe as liveness/lock oracle, race test with two processes; (c) real-path single-instance test (no env override) and the junction/8.3/case bypass of Electron's lock; (d) `requestSingleInstanceLock(additionalData)` delivery. Output: chosen primitives and a tiny `main/ipcLock.ts` prototype with tests.
- **P1** Path and global-state audit made real: complete section 1 with `file:line` evidence, then `main/profileContext.ts` (role parsing before `setPath`, folder id, registry root, picker userData), per-folder-id staging/work/render-cache subfolders with own-folder-only cleanup (H1), env switch to enable the lock in isolated dirs. No behaviour change in legacy mode (golden test: legacy paths identical). Tests: path table, cleanup never touches a live other folder.
- **P2** Written hidden-slot/registry crypto design (section 10.6) then `shared/profiles.ts` + `main/profileRegistry.ts`: `profiles.bin` fixed slots, visible/hidden/empty slots, Argon2id slot key, constant-work lookup, rewrite-on-every-use, bak handling, mutex via P0 primitive, decoy folders, username/display rules, avatar limits. `senior-engineer` reviews the written design only (not the code). Tests: round trips, wrong password indistinguishable from no slot (same work, same error), tamper detection, concurrent writers, visible-to-hidden leaves no old bytes, 16 slots full.
- **P3** Updater and cross-process guards: run registry (pipe names), `autoInstallOnAppQuit` forced off with other live processes, one updater owner, close-all flow, export semaphore, process cap; wired to the existing `work()` hook. Tests with fake processes. 
- **P4 (stage-end)** Verification: full `npm test`, `npm run build`; in-app: legacy start unchanged (screenshots), two isolated real-path instances both start, lock bypass attempt refused, cleanup of one does not delete the other's staging. HANDOFF/CHECKLIST.

### Stage P2 - Launcher, migration, picker, manager
- **P5** Launcher and picker role: `--mm-picker`, picker userData, handoff per 10.1, file-association routing, per-profile AUMID, no jump lists, sign-out starts the picker, "open automatically", windowless keep-running process. Tests: handoff protocol with fakes; secret never in argv/env (test scans the spawn arguments).
- **P6** Migration (section 7): preflight, backup+manifest, `migration.json` state machine, adopt, verify, rollback, startup recovery, fixtures, fault injection at every step, Stable/Dev root separation test. Lazy trigger from a stub "Set up profiles" entry. Tests as section 7.11. `qa-engineer` not used here (stage end covers it).
- **P7** Picker UI + sign-out flow: visible profiles with avatar, reuse of the app-lock UI per profile (inside the profile process), default profile, keep-running vs pause-and-lock dialog (protected-jobs warning), unsaved-changes prompt, estimate note "another profile is exporting". Tests: policy table (job kinds x choice).
- **P8** Profile Manager: create (random folder, location choice incl. removable drive and DPAPI note), rename, display name, avatar, username, change authentication, delete self, admin ops (grant/revoke, approval on the spot via an admin credential in the picker/admin's process, remove other with confirmation text), last-admin rule, admin PIN requirement, `entitlements.profileLimit` hook. Tests: admin rules table, limit hook, confirmation texts.
- **P9 (stage-end)** Verification: full tests/build; in-app with isolated dirs: migrate a fixture, add a second profile, sign in/out, keep-running export while the other signs in (neutral tray), admin approval, delete self, screenshots by eye. HANDOFF/CHECKLIST.

### Stage P3 - Visibility and sharing
- **P10** Visibility and privacy options: always / for a while / hidden, hidden create and username+password sign-in, five privacy options, profile 1 hide-from-list only, 3.6 no-trace tests (scans of recents, tray, titles, logs, command lines, registry bytes). Tests: expiry rules, indistinguishability, trace scan.
- **P11** Sharing design review first (written, `senior-engineer`, X25519 wraps, revocation re-key, grants, hidden-member grant file), then shared area + `shared.idx`, unencrypted shares, membership, view/edit, edit lock via pipe oracle, shared projects. Tests: permission matrix, revoke, concurrent editor.
- **P12** Shared Library folders: per-member wraps, re-key on revoke, "Shared" sidebar, export bundle for copy between profiles, unlock behaviour for members, no silent sharing of credentials/keys. Tests: member opens, revoked member cannot open new files, folder key never written plain.
- **P13 (stage-end)** Verification: full tests/build; in-app: hidden profile create/sign-in, share and revoke between two profiles, screenshots. HANDOFF/CHECKLIST.

### Stage P4 - Close-out
- **P14** Docs and threat model: SECURITY.md section from 9 (covered / not covered), Help/Tutorial text for profiles, honest hidden-profile wording, HANDOFF, CHECKLIST, unresolved list.
- **P15 (final)** Full `npm test` + `npm run build` + in-app smoke; **`qa-engineer`** over the whole stage (test output, changed files, acceptance lists, screenshots) and a security pass by **`senior-engineer`** (registry crypto, handoff, sharing, migration, cleanup). Fix blockers, record deferred risks. "Exact next step" returns to the next roadmap item (AI assistant).

## 13a. P0 spike results (measured 2026-11-02, Windows 11, repo Electron, `electron.exe` not packaged; scripts `planning/app/checks/p0-main.js`, `p0-drive.mjs`)
- **(a) Handoff channel.** Piped stdin to an `electron.exe` child: **nothing arrives** (GUI-subsystem exe; `data` never fires), so inherited stdio is not a usable channel. A child-created named pipe works: the child `net.listen`s on a random `\\.\pipe\<24 hex>` name, the parent connects, sends a line and gets the ack in about 62 ms. Node cannot set a DACL on the pipe (Windows default descriptor applies; `GetAccessControl` on pipes fails with error 87, so the SDDL was not read). **Chosen:** child-created pipe with a 96-bit random name passed in argv (the name is not a secret-bearing value by itself), one-shot (server closes after the first accepted line), the secret travels only over the pipe. Residual risk: another process of the same user could connect first if it learns the name; mitigated by the random name, one-shot use and the parent verifying the ack. Not measured: a custom DACL (would need a native module).
- **(b) Pipe as liveness/lock oracle.** `main/ipcLock.ts`: `net.listen({path, exclusive:true})` on a per-profile pipe. Test (`test/ipcLock.test.ts`): two real processes race, exactly one wins; the owner killed hard frees the name within the poll (OS removes the pipe); connect = alive. No stale-lock takeover needed.
- **(c) Real-path single-instance lock (no `MONTAGE_USER_DATA`).** First instance holds `requestSingleInstanceLock`. Second instance refused (`got:false`) for: same path (1 ms), upper-case path (1 ms), 8.3 short path `...\PROFIL~1` (about 5.1 s), junction to the folder (about 5.0 s), trailing backslash (about 5.0 s), `.` segment (1 ms). **No bypass found**; the slow cases fail only after Chromium's 5 s notify timeout and **do not deliver `additionalData`** to the owner. After the owner is killed hard, the next instance gets the lock. Chromium logs "Lock file can not be created" in the refused cases (harmless). **Decision:** keep Electron's lock as the first line, and add the `ipcLock` pipe (named from the canonical folder id, not the path string) as the authoritative check, so path spelling can never matter.
- **(d) `requestSingleInstanceLock(additionalData)`.** Delivered to the owner's `second-instance` event for the same-spelling and case variants (objects survive intact, e.g. `{from, secretLike}`); not delivered for the 5 s-timeout variants. Therefore **additionalData is a convenience for the common case only; anything that must arrive (open-file, close-all) goes over the ipcLock pipe**.

## 13b. Changes during build
- **P2 (registry):** details in `2026-11-02-profiles-registry-crypto-design.md` (with its review). Differences from sections 2.3/3/10: the hidden region is **256 separate small slots** and each hidden profile is stored in **3 copies** (collision protection), not 16 shared "equal-size" slots; visible slots are 36 KB each (room for the 24 KB avatar); `profiles.bin.bak` is a copy of the same generation and **every** write scrubs the old files (no separate scrub mode); there is no `profiles.index.json`; the registry lock is the `ipcLock` pipe (name from the registry folder); the registry-level floor for a hidden profile is a password of 8+ characters and a username of 3-32 (product default, UI may be stricter); the visible `usernameHash` is SHA-256 of salt+username (uniqueness check only). Strip-only TypeScript: no constructor parameter properties.
- **P3 (cross-process guards):** new `main/runRegistry.ts`. Run registry = a folder of `<pipe name>.run` empty files (`%LOCALAPPDATA%\<data folder>\run`, in isolated runs `<MONTAGE_USER_DATA>\run`); each process owns the pipe, and readers ask it `state` (`{role, jobsRunning}`), delete entries whose pipe is dead. Pipe names are scoped by channel (`runChannel`; an isolated folder gets a hash of its path so test runs never meet real instances). The `ipcLock` data-folder guard `mm-data-<id|legacy|picker>-<scope>` is now taken at start-up when the lock is enabled (a second process on the same folder exits) and `sweepDeadProfileWork` is wired at start-up using it. Updater: optional deps `others / closeOthers / acquireOwner` on the checker (absent or zero others = behaviour unchanged); `acquireOwner` is a pipe, held only during a check or a download; `autoInstallOnAppQuit` is forced off while other processes are alive (`syncQuitInstall`, every 5 s and before quitting); `install(unsaved, confirmOthers)` refuses while another process runs jobs, asks for confirmation (`InstallResult.others` = counts only) and closes the others through their pipes (30 s wait) before `quitAndInstall`. Export semaphore: `jobs.ts` `setJobGate`, one heavy-job token (`acquireHeavyToken`, slots 1 or 2) taken before a job runs and released in the job's `finally`; a job that cannot get it stays queued and retries every 3 s. Process cap: `canStartProfile` only (the launcher, P5, uses it). Not done: the UI for the restart confirmation and for "another profile is exporting" (P7), the admin setting for the cap and for two heavy jobs (P8); `updates:install` already accepts the confirmation flag.

- **P4 (stage-end verification):** no code change. Note for later tests: in isolated runs (`MONTAGE_USER_DATA`) the guard and run-registry scope is a hash of the data folder (`runChannel`), so instances on different isolated folders do not see each other and the dead-profile sweep would treat them as dead; the cross-process checks (sweep keeps live folders, same-id second process refused) must use real paths (`planning/app/checks/p4-sweep.mjs`, dev registry root with throwaway ids). Junction and trailing-backslash spellings are refused by Electron's own lock only after its 5 s timeout.

## 14. Acceptance (whole plan)
A user who never adds a profile sees no change; migration leaves Stable data untouched and is reversible; no profile's data, keys, Browser state, staging or caches are reachable by another profile's process; hidden profiles leave none of the traces in 3.6; admins cannot decrypt; jobs of a signed-out profile keep running as that profile; updates cannot start while any profile has running work; every claim in 9 matches the shipped behaviour.
