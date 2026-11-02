# Montage Maker: security model

What the app's locks and encryption protect, what they don't, how recovery works, and where unencrypted copies can exist. Written for users and for whoever works on the code next. The implementation history is in [HANDOFF.md](HANDOFF.md) (stages C1–C11).

Protection is optional. Without it the app works on ordinary files, as it always has.

## Three separate kinds of protection

| | Protects | Opened by | Doesn't protect |
|---|---|---|---|
| **App lock** (Settings → Security) | The app's window, and optionally the app's own files: settings, session autosave, job list, caches of file details | A PIN (4 digits) or password; optionally a master password, security questions or a recovery key | Your media and project files, finished videos, the Library |
| **Project password** (Project ▾ → Protect with password…) | One project file, its autosaves, backups and export job records | That project's password or its own recovery key | The media files the project uses (use "Collect external sources" to put encrypted copies in a protected folder) |
| **Library protection** (Library tab) | Encrypted copies of media kept in protected folders, or in the whole Library ("Everything encrypted"), with their names, titles, tags, thumbnails, sound outlines and preview copies | The shared password for protected folders, or a folder's own password; each with an optional recovery key | The original files you imported from (they stay where they were, unencrypted) |

These are independent. One password never opens another area: the app lock doesn't open protected folders or projects, the shared folder password doesn't open a folder that has its own password, and a project's password opens only that project. Opening an outer folder never opens a folder inside it that has its own password.

## How the encryption works

- **Keys.** Every protected area (the shared protected folders, each folder with its own password, the whole Library, each project) has its own random 256-bit key. The key is stored only "wrapped": encrypted with a key derived from the password (scrypt, with a cost measured on the computer when the password is set, about one second per attempt; the cost is stored with the wrap and checked when it's read) and, if you made one, separately with the recovery key. Wraps are tied to their area, so a wrap can't be moved to another area. Changing a password re-wraps the same key; the files don't need re-encrypting.
- **Files.** Media copies and caches use a chunked format (MMENC2): AES-256-GCM in 64 KiB chunks, a fresh key per file derived from the area key and a random file id, chunk numbers and an end marker inside each nonce, and an authenticated header. Changed, reordered, missing, truncated or appended chunks and chunks from other files are detected and refused. Smaller files (project files, indexes, the app's own files) use authenticated AES-256-GCM too.
- **Where keys live.** Only in the app's main process memory while an area is unlocked; never in files, never in the window's code, never in logs. Locking (or quitting) removes them. Node's own crypto may keep internal copies that the app can't clear.
- **The app lock** stores its key wrapped by the PIN/password (and the other unlock methods) in `vault.json`; the PIN and security-question wraps are also sealed with the Windows account (DPAPI). The file is replaced atomically and the previous version is kept as `vault.json.bak`; if `vault.json` is damaged the backup is used, and if both are damaged the app stays locked (it never starts without its lock) and says to restore the file from a backup of the data folder. See the limitations below about PINs.
- **Keys are kept by kind.** A Library area's key can only be used for that area and a project's key only for that project: a password is always checked against the area's own record, and a project file can't name a Library area or the app's key to borrow it.

## Recovery

- A **recovery key** is a long random code (about 140 bits) shown once when you create it. Copy or save it somewhere other than this computer. It opens only the area it was made for and lets you set a new password; it stays valid afterwards. Making a new recovery key replaces the old one.
- **Without a recovery key, a forgotten password cannot be recovered** by you, the app or anyone else. The app asks you to confirm that before continuing without one.
- The **app lock** can also have a master password and security questions. The optional "erase after too many wrong attempts" setting is off by default and is only in Settings → Security → Protection, never in setup.
- **Backups** of the Library (Library tab → back up…) copy everything byte for byte, still encrypted, with every area's password and recovery wraps; restoring needs the same passwords or recovery keys. Restores always go into a new folder and are checked file by file first.

## Locking

- **What locks:** the Lock button / Ctrl+L (the app lock, which also locks every protected area and project), "Lock" on a protected folder, "Lock project", and auto-lock after idle time or when the computer sleeps or the screen locks (Settings → Security and the Library's protection settings).
- **What locking does, in order:** the window stops playback and drops pictures, sound, preview copies and thumbnails of the area; running jobs that read the area pause (they can resume after unlocking); temporary decrypted copies of the area are deleted; then the keys are removed from memory. If jobs don't stop within 30 seconds, the keys are removed anyway.
- **While locked:** protected items, folders and their names are hidden (a neutral label such as "Protected folder 2" is shown), searches, collections and recent items skip them, and protected projects show only that they are locked.
- Idle and sleep auto-lock apply to protected folders and the app lock, not to projects; a project locks with "Lock project" or the app lock.

## Where unencrypted copies can exist

The encryption covers what is stored inside the Library and the protected files themselves. These are not covered:

1. **Your originals.** Importing into a protected folder makes an encrypted copy; the file you imported from is not changed, moved or deleted. Delete it yourself if you no longer want an unencrypted copy.
2. **Temporary decrypted copies while in use.** FFmpeg (exports, conversions, splits, preparation) can't read encrypted files, so the app writes temporary decrypted copies to a staging folder in your temp folder, restricted to your Windows account. An export or estimate sample that reads protected items, or a protected project, renders its pieces into a private folder for that job inside the same staging area instead of the shared render cache, so its pieces are never reused by other exports. All of these are deleted when the work finishes, fails, is paused or cancelled, when the area locks, and when the app quits (also when Windows signs out or shuts down). After a crash or power loss they are deleted at the next start. "Strict mode" (protection settings) refuses work that needs decrypted copies of protected Library items. Processes running as your Windows account, and administrators, can read these copies while they exist.
3. **Deleting is not secure erasure.** Removed copies, emptied "removed items", temporary copies and replaced files are deleted normally. On SSDs and with file system journals, deleted data can remain recoverable with special tools.
4. **Normal output files.** An export, conversion or split saved as a normal file (not only into an encrypted Library folder) is an ordinary, unencrypted video. The destination choices say so before you start.
5. **An unencrypted Library's index.** In an unencrypted (or mixed) Library, file paths, titles and tags of unencrypted items are stored in plain text, as they must be. Protected folders' contents are in their own encrypted index; the number of protected areas and their neutral labels are visible.
6. **Records outside a protected project.** The recent-projects list and some caches hold the project file's path; unencrypted copies and backups saved earlier keep what they had; export output names and folders are visible in the job list unless app encryption is on.
7. **Leftovers after encrypting an existing Library.** Switching to "Everything encrypted", or moving items into a protected folder, sets the old unencrypted copies aside with the removed items, and earlier plain copies of the Library's index stay in its `backups` folder. Both stay until you use "Empty removed items" (and delete old index copies), and Library backups and moves copy them. Empty removed items after encrypting if you don't want unencrypted copies kept.
8. **The app's own files** (settings, session, job list, file-details cache) are plain unless the app lock's encryption is turned on.
9. **Your display name** (`profile.json`, with the "Open automatically" choice) is always plain: the home page and unlock screen show it before unlocking. It holds no secret, is never logged or put into exports, and a wipe removes it. Choose a name you don't mind being readable on this computer.

## Saved Browser passwords (optional)
- Kept in `browser-passwords.bin` in the data folder, separate from settings, projects, the Library and backups. The file is sealed with your Windows account (DPAPI); while an app lock exists it is also encrypted with a key derived from the app lock's key, so it is unreadable while the app is locked and useless on another PC or Windows account. Nothing is saved without asking; filling needs your click and happens only on the exact website the password was saved for, never in embedded frames.
- Revealing or copying a password asks for your PIN/password (without an app lock there is nothing to ask for, so it takes one click). Clearing cookies or history never deletes passwords; Delete all does.
- Known limit (as in other browsers): a program running as your Windows account while the app is unlocked could read them, and a website's own scripts can read a field after it has been filled.

## Media saved from the Browser (optional)
- Downloads run in the app's main process through the Browser's own session, so sign-ins apply but cookies are never read, copied, logged or given to FFmpeg or the window; the page address is only the Referer (same site). Every request and redirect is refused if it is not http(s), carries credentials, or points at this computer or a local network (names are resolved and checked; a name that changes its answer between check and use is a known gap). Only direct files and unencrypted-key or AES-128 HLS streams are saved; DRM is refused.
- Addresses may hold signed tokens, so extraction jobs exist only in memory (nothing in `jobs.json`, no provenance in the Library yet) and are forgotten when the app locks; their messages show host and path only.
- Plaintext: the download is written to a `.part` file and kept as an ordinary file in the job's staging until it is saved. For an encrypted Library destination or a conversion the staging is the restricted per-job folder (allowed in strict mode); otherwise a folder under the app's temporary work folder. It is deleted when the job ends, fails permanently, is cancelled or removed; a crash can leave it until the next start's cleanup (restricted folders) or one day (work folder). Not secure erasure.
- Browser lock or app lock pauses/stops downloads at once. A Library-area lock pauses jobs saving into it and unfinished files start again.

## Limitations to know

- **PIN strength.** A 4-digit PIN has 10,000 possibilities. The retry limit and delays only apply inside the app; a program running as your Windows account could try all PINs against the app's key file offline. Use a password if you turn on the app's file encryption and care about other programs on the same account.
- **Same-account programs and administrators** can read whatever is decrypted while it's in use (temporary copies, the app's memory). Encryption protects data at rest: a lost or stolen disk or backup, or another Windows account.
- **Integrity across files.** Each encrypted file is authenticated, but an attacker who can write to the Library folder could swap encrypted files within one area or put back an older encrypted index; this can't reveal content but can confuse what's shown.
- **Locking during work.** Locking stops jobs and removes keys, but a decryption already running (a temporary copy being written, a check of an encrypted copy) finishes with its own per-file key before stopping, so it can take until that file is done.
- **Settings once unlocked.** While the app is unlocked, protection settings such as strict mode, auto-lock times and leaving the encrypted mode can be changed without entering a password again. Lock the app when you leave the computer.
- **The app's window is trusted.** The protections assume the app's own window code isn't compromised; it can ask the main process to open files and run jobs on any path you could choose yourself.
- **Settings in the Library file** (which folders are protected and how, strict mode, auto-lock) are checked for validity but are not signed: someone who can edit the Library folder could weaken settings for items added later, though not decrypt what is already encrypted.
- See [HANDOFF.md](HANDOFF.md) "Unresolved issues" for the per-stage list of untested paths and smaller limitations.
