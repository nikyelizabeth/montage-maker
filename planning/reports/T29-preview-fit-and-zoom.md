Task: T29-preview-fit-and-zoom · Result: partial (code, unit tests and build done and committed; the in-app checks could not be run)

Copy of planning/REPORT.md. Summary:
- Commit b48cf5a "Preview: fit the whole picture by default, with zoom".
- New `src/renderer/src/preview/fit.ts` (pure fit/zoom maths) and `test/previewFit.test.ts`; `PreviewPlayer.tsx`, `styles.css` and `App.tsx` (`projectKey`) changed.
- typecheck clean; `npm test` 489/489 pass; build OK.
- In-app checks not run: `planning/app/start.ps1` could not find Electron at `%USERPROFILE%\Projects\montage-maker\node_modules\electron\dist\electron.exe`, and this worktree has no `node_modules/electron/dist`. The layout is unverified in the real app.
- Manual checks needed: fit at 1080p, 1440p and 720p for 16:9, vertical, 1:1 and 5120x1440; zoom at 50%, Fit and 200% against panel click, Add text, framing and layout editors; Ctrl+wheel, keys `+`/`-`/`0`, Space/middle-drag pan; focus mode and full screen; reset to Fit on project change.
