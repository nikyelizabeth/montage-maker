# Montage Maker — Stable Automatic Updates & Safe Project Saving

Improve Montage Maker's existing update system using these requirements. Inspect and reuse the current Electron updater, project-saving, autosave, recovery, and multi-profile infrastructure. Do not create competing systems or interrupt active development work.

## 1. Automatic update checks

- Check for updates shortly after startup and every **30 minutes** while the application is running.
- Allow manual checks through Help → Check for Updates.
- Enable automatic checks by default, with an option to disable them.
- Prevent duplicate requests across timers and multiple user profiles.
- Handle offline operation, rate limits, and network errors with sensible backoff.
- Keep checks lightweight and nonintrusive.

## 2. Stable releases only

The production application must only offer published, stable releases.

Exclude alpha, beta, preview, release-candidate, draft, and development builds. Never offer an older or equal version.

Preserve the separate development environment for internal testing, but never present unstable releases to normal Stable users.

## 3. Update notifications and downloads

When a stable update is available, show a discreet in-app notification containing:

- Version number
- Release date
- Summary of changes
- View What's New
- Download Update
- Remind Me Later

Support optional automatic background downloads, disabled by default.

Show download progress, support cancellation, and verify downloaded update integrity.

## 4. Safe project-saving workflow

**The primary goal is to prevent accidental loss of work.**

When the user chooses to install an update, check whether the current project has unsaved changes.

If unsaved changes exist, display:

**Save your project before updating?**

Montage Maker needs to restart to install the update.

Primary actions:

- **Save Project & Update** — Primary, visually emphasized
- **Cancel** — Keeps the application open and preserves work

Secondary action:

- **Save As…** — Allows saving to another location before installing

Advanced action:

- **Update Without Saving…** — Less prominent, requiring an additional explicit confirmation explaining that unsaved changes may be lost

Never default to discarding unsaved work.

### Save Project & Update

1. Save through the existing project-saving system.
2. If the project has never been saved, open Save As.
3. Preserve project encryption and authentication requirements.
4. Wait until saving completes.
5. Verify successful persistence.
6. Recheck all installation blockers.
7. Restart and install only when safe.

If saving fails or is canceled, do not restart.

### Update Without Saving

This action must never be the default.

Require a separate confirmation warning about losing unsaved changes.

Preserve recovery data where possible and never bypass active-job or security protections.

## 5. Optional automatic save

Add:

**☐ Automatically save my project before installing updates**

Default: Off.

When enabled:

- Save the current project automatically before installation.
- Use the existing save implementation.
- Open Save As when no destination exists.
- Respect protected-project authentication.
- Wait for confirmed save success.
- Stop the update if saving fails.

Automatic saving does not authorize automatically restarting the application while the user is working.

## 6. Installation and background-job safety

After download verification, offer:

- Restart & Install Now
- Install When I Close Montage Maker
- Later

Never force installation while:

- An export is active.
- A Library operation is busy.
- A conversion or enhancement job is running.
- Unsaved changes remain unresolved.
- Another profile has active work that prevents safe shutdown.

Coordinate installation across all active profiles.

If installation is blocked, explain why and allow the user to install later.

## 7. Preserve user data

Updates must retain projects, autosaves, encrypted Libraries, profiles, API credentials, AI conversations, browser data, workspace layouts, settings, models, and caches.

Use appropriate backups before incompatible data migrations.

Provide recovery procedures for failed migrations.

Keep Stable and Development data separate.

## 8. Security

Continue using the existing verified updater.

- Use trusted HTTPS release sources.
- Verify downloaded update hashes.
- Reject invalid downloads.
- Never bundle GitHub authentication tokens.
- Maintain strict Stable/Development channel separation.
- Prepare code signing for public releases.

Do not claim checksums alone prove publisher identity.

## 9. Update settings

Add or refine Preferences → Updates:

- Automatically check for updates — On
- Check interval — 30 minutes
- Stable releases only — Enforced
- Automatically download updates — Off
- Automatically save before installation — Off
- Install on safe application close — Off
- Show update notifications — On
- Show What's New after updating — On

Show the installed version, last successful check, update availability, download progress, and installation readiness.

## 10. First launch after update

Show an optional What's New screen once per newly installed version.

Restore the user's workspace and project according to existing preferences.

Do not automatically unlock encrypted or protected content.

## 11. Public 1.0 transition

I may eventually relaunch Montage Maker as public version 1.0.0 despite higher development version numbers.

Preserve correct update-version ordering and design an explicit migration path from existing development builds rather than forcing a normal updater downgrade.

## 12. Verification

Test:

- Startup and 30-minute checks
- Stable-only filtering
- Network failures
- Duplicate check prevention
- Download progress and integrity
- Saving before installation
- Save As
- Automatic saving
- Failed or canceled saves
- Update Without Saving confirmation
- Active jobs
- Multiple profiles
- Encryption
- Data preservation
- Restart and installation
- First-run release notes

Run typecheck, automated tests, production build, and an actual installed-version update test using isolated data.

Report what was implemented, verified, and still requires testing.

## Final objective

Make updates convenient, safe, and nearly effortless.

**Never discard unsaved work by default. Never interrupt active jobs. Never install a preview release into a Stable installation.**

The recommended experience is:

**Update Available → Download → Save Project & Update → Safe Restart → Updated Application.**