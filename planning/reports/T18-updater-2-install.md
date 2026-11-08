Task: T18-updater-2-install · Result: partial (everything implemented and committed in da0e883; `npm run dist` could not be run)

Copy of planning/REPORT.md (see that file for the full report).

Summary:
- Download (progress, cancel) and Restart to install with confirmation; install refused while a job runs, the Library is busy, or the project has unsaved changes; install-on-quit is off by default, per run.
- Release pipeline: `--upload` plus `GH_TOKEN` required to upload; installer renamed `Montage-Maker-Setup-<version>.exe`; `docs/RELEASING.md` added.
- typecheck clean; 484/484 tests; build ok. `npm run dist` was refused by the permission mode three times, so app-update.yml / preview.yml / installer name are unverified.
