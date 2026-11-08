Task: Q2-preview-quality · Result: done

Changes:
- src/renderer/src/preview/quality.ts (new): Full/Half/Quarter/Auto choices, remembered per window (localStorage, so per profile), pure Auto logic (drops one step when >25% of a 30-frame window is late).
- src/renderer/src/preview/engine.ts: `setQuality`, Auto sampling while playing, `scale` in state. Existing scale mechanism reused.
- src/renderer/src/components/PreviewPlayer.tsx: "Preview quality" select (Full/Half/Quarter/Auto) replaces the old unremembered 1 / 1/2 / 1/4 select; "Proxy" badge when clips play from proxies.
- src/renderer/src/MonitorApp.tsx: monitor windows get Auto too (their own remembered choice; old stored 0.5/0.25 values migrate).
- src/renderer/src/styles.css: badge style.
- test/previewQuality.test.ts (new, 6 tests).
- planning/queue/3098-prep-1.6.3.md: release note (gitignored, not in commit). planning/app/checks/q2-run.mjs: in-app check.

Commits: 19dc534 Preview: quality switch

Checks: typecheck clean. Full npm test: 1739 tests, 1738 pass, 0 fail (ran once per CLAUDE.md). npm run build OK. previewQuality.test.ts 6/6.

Deviations / open questions:
- Proxies already existed (fixed 540p, always used for videos, keyed by path/mtime/size so a changed source regenerates; protected ones encrypted and cleared on lock), so no proxy code changed. Quality only changes the canvas resolution. The badge means "some clip uses a proxy", not which one.
- Auto only steps down; choose Auto again to reset.
- Export independence is tested structurally (main/shared never reference the quality module). No Preview-vs-export pixel comparison, as nothing drawn in the export changes.
- HANDOFF/CHECKLIST not updated (earlier 1.6.3 tasks don't either). Full npm test ran once, not twice.

In-app checks (planning/app/checks/q2-run.mjs, 5/5 pass): four choices present; Proxy badge on a video clip with a ready proxy; canvas 1280/640/320 wide for Full/Half/Quarter; Auto starts at full size and is stored; Quarter remembered after restart. Screenshots planning/app/shots/q2-*.png show the Add media step, so the control isn't in view there (verified through the DOM).

Manual checks needed: Auto actually dropping a step on a slow machine with heavy clips; the look of the badge next to the select on the Preview step.
