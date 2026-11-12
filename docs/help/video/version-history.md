# Version history: name a version or go back to an earlier one
Montage Maker keeps earlier versions of each saved project: one at every save (kept for a short while), one an hour, and any version you name yourself. You can go back to any of them. Going back never loses the work you have now: it is kept as a new version first.

## Use it
1. Save the project, then choose File → Version history…
2. To keep the project as it is now, type a name (for example "before the new intro") and choose "Save version". Named versions are never removed automatically.
3. To go back, find the version by its date, time and name, choose "Restore…", then confirm with "Restore". The current project is saved as a "Before a restore" version first, then replaced by the one you chose, and the project reopens.
4. Changed your mind? Open Version history again and restore the "Before a restore" version.

![Version history dialog with a named version and automatic versions](images/ux-version-history.png)
*Montage Maker 1.6.9 development build, fixture project.*

## Shortcuts
None. Use the File menu or the command search (Ctrl K, type "version").

## Limits and troubleshooting
- A project must be saved to a file first. Unsaved projects have no versions.
- If the project has unsaved changes, save it first; Version history asks you to, so the current work is kept.
- Versions of encrypted projects stay encrypted and are listed as "encrypted". The project must be unlocked.
- Versions are copies of the project file only. They do not contain your media files.
- The number of automatic versions kept follows "Automatic backups to keep" in Edit → Preferences…. Named versions and "Before a restore" versions are never pruned automatically.
- "Restore from backup…" (File menu) still exists; it saves an older backup as a separate new file instead of replacing the project.

## Interface levels
The dialog is the same in every mode.

## Evidence
Release 1.6.9 development: `test/snapshots.test.ts` (10), `test/snapshotWiring.test.ts` (4), `test/commands.test.ts`, harness check `planning/app/checks/ux-version-history.mjs` (4/4 passed).
