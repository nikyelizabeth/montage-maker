# Restore a project from an automatic backup
Montage Maker keeps recent copies of each project every time you save. If a project gets damaged or you saved something you did not want, you can bring an older copy back as a new file. Your current project file is never overwritten.

## Use it
1. Open the saved project, then choose File → Restore from backup…
2. Pick the backup by its date, time and size, then choose "Restore as copy…".
3. Confirm with "Create copy". A new project file with "(restored)" in its name is saved beside the original.
4. Open the restored copy from File → Open. Compare it with the original before deciding which to keep.

To change how many backups are kept, open Edit → Preferences… and set "Automatic backups to keep" (1 to 50, default 10). Recent daily copies are also kept.

![Restore from backup dialog listing one backup](images/pq2-restore-dialog.png)
*Montage Maker 1.6.7 development build, fixture project with one backup.*

![Preferences with the automatic backups control](images/pq2-prefs-backups.png)
*The Preferences control for how many automatic backups to keep.*

## Shortcuts
None. Use the File menu or the command search.

## Limits and troubleshooting
- A project must be saved to a file first. Unsaved projects have no backups.
- Backups are taken at most every few minutes, so a burst of saves makes one backup.
- Backups of encrypted projects stay encrypted and are listed as "encrypted". Restoring needs the profile unlocked.
- "No backups yet" means the project has not been saved over an existing file yet. Save it a few more times.
- A project made by a newer Montage Maker is never changed by this version. See docs/DOWNGRADE.md.
- Backups are copies of the project file only. They do not contain your media files.

## Interface levels
The dialog and the preference are the same in every mode.

## Evidence
Release 1.6.7 development, check `planning/app/checks/codex-restore-backup.mjs` (4/4 passed), `npm run drill:restore` for the restore content-hash drill.
