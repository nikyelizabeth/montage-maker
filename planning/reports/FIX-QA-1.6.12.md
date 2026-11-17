# FIX-QA-1.6.12
Agent: cursor
Result: partial (token lint + baselines closed; health needs manager `--update`; browser real-clicks ENVIRONMENT-BLOCKED)

## What / why
Close blocking findings from `planning/reports/QA-1.6.12.md` so QA-1.6.12 can be re-run cleanly.

## Commits
- `b7a6d44b6` — design-token lint (cp1)
- `837fc586e` — 36 settings/profile/browser qa:ui baselines (cp2)

## Checkpoint 1 — design-token lint
Replaced raw `fontSize` / hex fallbacks / false-positive `#185` comment matches in the 7 listed files:
- LyricsHost / lyricsPanel → `var(--font-*)`
- MenuBarBindings / Arrangement → comment wording (`issue 185`) so the hex colour regex no longer fires
- SamplePencil → resolve `--panel-2` / `--border` / `--accent` via `getComputedStyle` (canvas cannot take `var()`)
- sourceMonitor.css / trimMode.css → `var(--font-xs)`

Evidence:
```
design:check: OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)
npm run typecheck → clean
node --import ./test/ts-hooks.mjs --test test/samplePencil.test.ts test/lyrics.test.ts
ℹ tests 16 / pass 16 / fail 0
```

## Checkpoint 2 — visual diffs (settings / profile / browser)
Reviewed baseline vs current shots + diff overlays:

| Surface | Diff (mirage 1366@100) | Cause | Action |
|---|---|---|---|
| settings | 13.34% (dialog body + rail) | Deliberate SettingsV1 / hardware-setup shell (Run setup wizard, section copy, rail) | Refresh baselines |
| profile | 3.86% (dialog chrome) | Same Settings shell chrome on Profiles pane | Refresh baselines |
| browser | 1.30% strip x712–1183 y118–149 | Deliberate REACH toolbar: Media / Save to Library / Send to project | Refresh baselines |

Refreshed **only** the 36 pr-matrix rows (settings|profile|browser × mirage|light|hc × 1366@100|1366@150|1920@100|1920@150). Verified all 36 match current shots at tolerance 8. No other baselines touched (so `restore-baselines.mjs` had nothing accidental to revert).

## Checkpoint 3 — health:check
Re-ran `npm run health:check` (verbatim summary):
```
Health check vs baseline: 10 cycles (baseline 7), 2 boundary violations (baseline 2), 47 high-complexity functions (baseline 54), duplication 0.82% (baseline 0.46%).
… 20 new serious regression(s). If intentional, review and run: node scripts/health/check.mjs --update
```

### New cycles (4)
1. `store/matchFrameApply.ts` ↔ `matchFrameRegister.ts` ↔ `sourceMonitor.ts`
2. Large `src/shared/*` cycle (background/convert/estimate/exportFormats/…/workspacePreset — 35 files)
3. `music/mixerSnapshotModel.ts` ↔ `music/model.ts`
4. `offlineHelp.ts` ↔ `offlineHelpPages.generated.ts`

### Complexity (16 rows)
| Symbol | Note |
|---|---|
| `audioProtocol.requiredVersion` = 70 | NEW (example “small” split — **outside Owns**) |
| `TimelineView.onDrop` = 50 | NEW (example “small” split — **outside Owns**) |
| `ProfileManagerDialog` 51→57 | grew |
| `TimelineView.current` 48→49 | grew |
| `applyLyricOp` = 49 | NEW |
| `ClipInspector` 47→48 | grew |
| `validateMixRefs` 44→48 | grew |
| `validateRenderRequest` = 47 | NEW |
| `sectionToGraph` = 46 | NEW |
| `PluginBrowser` = 45 | NEW |
| `validateSectionTracks` = 45 | NEW |
| `BurnDataDiscDialog` = 44 | NEW |
| `kindProblem` = 42 | NEW |
| `validateTrack` = 41 | NEW |
| `validateSection` = 41 | NEW |
| `Arrangement` = 40 | NEW (in Owns; at threshold only) |

**Decision:** Did **not** run `--update` (task: never silently). Did **not** split `requiredVersion` / `onDrop` — those paths are outside this task’s `Owns:`. Propose manager-reviewed `node scripts/health/check.mjs --update` after accepting the cycles/complexity as intentional growth from 1.6.12 features, **or** a follow-up Owns that includes those modules for small extracts.

## Browser real-clicks (ENVIRONMENT-BLOCKED investigation)
Manager asked why exit 1 when printed flags look true. Root cause in `planning/app/shots/browser-real-clicks-summary.json`:

- Printed flags (`menusOk`, `fileOk`, `pageOk`, … `shotsOk`) are **true**
- Overall `ok` is **false** because `steps.bookmarkMenus.ok === false`
- Specifically `"onBar": false` after 3 `Add to bookmarks bar` attempts (`barDiag.api` shows Second page still `bar: false`)

So the driver is correctly failing a real sub-check that the truncated qa:ui detail string omitted. Still ENVIRONMENT-BLOCKED for private drafts (Bitdefender / OS-click flakiness); must pass before any public release. No code change in this task.

## Checkpoint 4 — qa:ui re-run
Verbatim:
```
Checks: 731 | pass 725 | fail 1 | untested 5 | blocking 1
FAIL [high] driver: browser real OS clicks … ok: false
qa:ui: FAIL (pass 725, fail 1, untested 5, blocking 1) -> planning/reports/qa-ui-1.6.11.md
```
Was 688 pass / 38 fail / 24 blocking. Remaining blocking fail is ENVIRONMENT-BLOCKED browser real-clicks only (design-tokens + settings/profile/browser visuals cleared).

Full `npm test` before last commit:
```
ℹ tests 5759
ℹ pass 5749
ℹ fail 0
ℹ skipped 10
```

Re-queued: `planning/queue-gated/3716b-QA-1.6.12.md` (Status: ready).

## Follow-ups
- Manager: approve health `--update` or queue a split task with Owns covering `audioProtocol.ts`, `TimelineView.tsx`, matchFrame/sourceMonitor cycle, shared cycle, mixerSnapshotModel, offlineHelp
- Gated QA-1.6.12 re-run (nightly + packaged key-vault)

## Manager: delete
- `planning/app/shots/qa-ui/settings-mirage-diff-overlay.png`
- `planning/app/shots/qa-ui/browser-mirage-1366x768-diff-100.png`
- `planning/app/shots/qa-ui/profile-mirage-1366x768-diff-100.png`

## UI self-review
Token/CSS changes are invisible at dialog layout scale (font tokens map 10→11 xs, 11→xs, 12→sm, 13→md). Baseline refresh is deliberate SettingsV1 + browser toolbar evidence, not a regression hide.
