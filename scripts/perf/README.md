# UX launch and project-open baseline

After `npm run build`, run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-speed-budgets.mjs
npm run perf:budgets -- planning/app/shots/ux-speed-results.json --profile uxSpeed
```

The check owns the hardware lock, uses a new TEMP profile, completes setup outside the timing window, then launches three new Electron processes on that profile at 1440x900. All runs have warm OS caches; this is not a post-reboot cold-cache benchmark. The first run is the first measured launch on the prepared profile; the next two are warm restarts. The Home endpoint is an enabled Create command, no blocking dialog, and two animation frames; the File menu is then exercised to verify an attached handler. Any profile tile is clicked automatically. Polling and CDP attachment are included in process-to-Home time.

Project timing starts when the visible File > Open action is clicked, with the existing isolated test hook answering the dialog. It ends when the distinct run-specific media identity appears in the renderer, the Home view is gone, a canvas exists, no dialog blocks editing, and two animation frames finish. This measures editor availability for a one-photo video-only project, not decoded-preview readiness or a large project. Each run uses a different identity so a restored session cannot give a false success.

`planning/app/shots/ux-speed-baseline.json` records all runs, machine, profile, viewport, and maxima; `ux-speed-results.json` is the flat comparator input. Home and project screenshots are saved for all three runs. Graceful window closure avoids injecting a crash-recovery dialog into the next measurement; all child trees are stopped in finally. Unexpected dialogs fail the check instead of being dismissed inside the measured interval.

Compare only the same machine, viewport, fixture, and endpoints. The `uxSpeed` budget profile is separate from older general startup metrics whose readiness conditions differ. A pre-change speedup and post-reboot cold-cache time remain unmeasured. Never update a baseline merely to make a regression pass; record the cause and preserve prior measurements.
