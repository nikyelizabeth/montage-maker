# Design: user profiles on one PC

Status: product decisions recorded 2026-11-01. Build after Phase D. Phase D work must not make it harder (see "Constraints for Phase D").

## Goal
Several people share one computer (and possibly one Windows login). Each person has a **profile** with their own projects, recent files, settings, Library, outputs, job queue and optional lock. Profiles can **share** projects and Library folders with each other. No online account or internet is needed (spec rule: the app works without accounts).

## Profiles and their data
- Each profile has its own data folder, laid out like today's: `%APPDATA%\Montage Maker Stable\profiles\<id>\…` (dev: `Montage Maker Dev\profiles\…`). It holds settings, `vault.json`, jobs, the session autosave, caches and the work folder. Most code needs no change because it already reads paths from the data folder.
- **Where a profile's data lives is the profile owner's choice**, hidden or not: the default location, any folder, or a removable drive. The slot or index stores only a folder id plus that location; for a hidden profile the location is inside its encrypted slot. A profile on a removable drive appears (or can be signed in to) only while the drive is connected; with the drive away, nothing of it remains on the PC except an indistinguishable slot. Moving a profile's data later uses a verified move, like the Library's existing move (copy, check, then switch), and never deletes the old copy until the new one checks out.
- Per-profile defaults: Library `Documents\Montage Maker Library\<name>`, outputs `Videos\Montage Maker\<name>`.
- Per-profile preferences: Quick/Advanced mode, interface scale, tooltips, tutorial progress, recent files.
- Every profile has a **display name** (shown) and a **username** (typed to sign in to a hidden profile; unique, case-insensitive).

## Signing in, signing out, running side by side
- **Each signed-in profile runs as its own app process** with its own data folder. Keys, decrypted caches, windows, undo history and jobs of one profile never share memory with another's.
- **Sign out** closes that profile's windows. If it has exports, conversions or splits running, the user chooses:
  - **keep my work running**: the process continues in the background with no windows and finishes the queue, then exits;
  - **pause and lock**: protected jobs pause and the keys are zeroed, as an app lock does today.
  Their project, autosave and queue are kept either way; signing back in resumes them.
- Another person can sign in while that work continues. Each process runs its own one-at-a-time queue, so two profiles' exports can run at once. Show this in the estimate ("another profile is exporting").
- **The picker** shows at start and after sign-out. It is skipped when there's one visible profile and "open automatically" is on. Locked profiles ask for their PIN/password, using the existing app-lock methods per profile, recovery included.
- Background work of a **hidden** profile must not reveal it: no named tray entry or notification shows while another profile is signed in.

## Visibility (per profile, chosen by its owner)
- **Always shown** in the picker (display name).
- **Shown for a while**: shown for a set time after its last use (default 7 days, adjustable), then hidden.
- **Hidden**: never listed. Sign in by typing username + password.
- Hiding changes only the listing. Lock, recovery, sharing and everything else work as before.

### Making hidden profiles hard to detect
1. **Fixed slots, not a list.** Profile entries live in `profiles.bin`: a fixed number of equal-size slots (e.g. 16). Visible profiles' slots hold their display name and folder id. A hidden profile's slot is encrypted with a key derived from its username + password (the keyring's KDF), so only that pair can find it. Empty slots are random bytes. Someone reading the file can't tell hidden slots from empty ones. A visible-only index may be kept for speed but never mentions hidden profiles.
2. **Random folder names for every profile**, never names. A few empty decoy folders are created up front, so the number of folders doesn't give away the number of profiles.
3. **A hidden profile requires a password** (no 4-digit PIN; SECURITY.md notes PINs can be tried offline) and turns on app-file encryption for its own data folder.
4. **No name leaks elsewhere:** the default output folder is inside the profile's encrypted Library or a location it picks (never `Videos\Montage Maker\<name>`); no Windows recent-files or jump-list entries; no named notifications or tray entries; process command lines use the random folder id only.
Items 3 and 4 are **privacy options any profile can turn on**, hidden or not, each on its own: require a password instead of a PIN, encrypt the profile's own app files, keep outputs out of name-labelled folders, skip Windows recent files and jump lists, and keep the name out of notifications. Choosing Hidden turns them all on and locks them on while hidden. Visible profiles still show their display name in the picker; their slot isn't secret.
5. **Honest wording** when choosing Hidden: it hides the profile from people using the app and from casual file browsing; someone with admin access to this Windows account can still see that Montage Maker data exists, and someone watching the machine while it's in use might notice activity.

## Admin
- The **first (original) profile is admin**.
- Admins can add, remove and rename profiles and make another profile admin.
- **Any profile can delete itself**, after confirming with its own PIN/password. The last admin can't delete itself while other profiles exist without first making someone else admin.
- **Becoming admin.** The admin chooses which route is allowed (a setting):
  1. **approval on the spot**: the user asks, and an admin signs in on that screen with their own PIN/password to approve;
  2. **from the admin's profile**: an admin grants it in profile management;
  3. both.
- Removing someone else's profile asks the admin to confirm with their own PIN/password, and says plainly what is deleted (their data folder, their private Library copies) and what is kept (items they shared). Encrypted data of a removed profile becomes unreadable.

## Sharing projects and Library folders
- A **shared area** sits outside any one profile: `…\profiles\shared\` for shared project files, plus shared Library folders.
- The owner shares a project or a Library folder with chosen profiles, or with all of them, as **view/use** or **edit**. Unsharing stops future access; copies others already exported stay theirs.
- **Unencrypted shared folders:** plain shared storage plus a membership list.
- **Encrypted shared folders/projects:** the folder key is wrapped once per member profile, so each member opens it with their own credentials. The keyring already supports several wraps per domain (password and recovery); this adds one wrap per member. Removing a member re-keys the folder if their copy of the key must stop working for new files.
- **Edit conflicts:** one editor at a time per shared project (a lock file naming the profile). Others open it read-only, or as a copy, until it's free.
- Each profile keeps its own private Library as now. Shared folders appear in each member's Library sidebar under "Shared".

## Migration
Existing data becomes the first profile (admin, display name "Me") **in place**, with nothing moved, so stable 1.2.0 data stays where it is. A downgrade still finds it. New profiles get new folders.

## Security notes
- Under one Windows login, profiles separate people casually unless a profile has a lock. Encryption keys are per profile, so locked profiles are protected at rest. DPAPI seals are tied to the Windows account, not the profile, so they add nothing between profiles. The UI must say this plainly.
- Admin powers never include reading another profile's encrypted data. They can only remove it.
- Different Windows logins are already fully separate today.

## Licensing (Phase E, open)
Free edition: probably **one profile** (to decide with Free/Pro). Pro: unlimited or a high limit. Enforcement goes through the central entitlement check. A license belongs to the installation/account, not a profile.

## Constraints for Phase D (so profiles stay easy)
- **D3 (windows):** no global state outside the data folder; every window belongs to the one profile its process runs. Don't assume a single app process on the machine. The single-instance lock must be per data folder.
- **D4/D5 (browser):** partitions, cookies, remembered sessions and saved passwords live inside the data folder (per profile), never in a shared location.
- **D10 (security):** lock, PIN policy, decoy access, auto-close and Argon2id settings are stored per data folder. Decoy access could later be a decoy profile. Keep unlock UI reusable for the profile picker and admin approval.
- **D11 (background):** hide/restore and background exports must work for a windowless process (the "keep my work running" sign-out). Notifications must be suppressible for hidden profiles.
- **D12 (updates):** the updater is per installation and must handle several running processes (ask all to close, or update on next start).
- **D8 (Library):** shared folders will need extra key wraps per member; keep wrap handling general.

## Still open
- Whether shared items count toward the Free edition's limits.
