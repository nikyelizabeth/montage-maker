# QA-1.7.1 report
Agent: claude
Result: partial (one gate failing: health:check; no critical/high functional bug)

## Results (real output)
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `npm test`: tests 6861, pass 6849, fail 0, skipped 12 (duration 134 s).
- `npm run build`: `✓ built in 1.34s` (only the existing INEFFECTIVE_DYNAMIC_IMPORT warning for LiveWorkspace).
- `npm run audit:release`: `OK: none in dist/win-unpacked`; npm audit omit=dev: 1 low (katex, deferred to 5225), 0 high/critical; `OK: no high/critical production advisories`.
- `npm run bench:budgets`: `25 metrics, 5 unmeasured, 0 warning (warn-only profile), 0 failing`.
- `npm run journeys`: `58/58 checks passed`; J1 Musician 5 passing / 5 possible / 8 total.
- Loopback RTMP: `test/live-broadcast.test.ts` + `test/live-broadcast-tls.test.ts`: 15 tests, 15 pass, 0 skipped (includes "loopback: Go Live to a local RTMP listener and Stop" and RTMPS pinned-cert / untrusted-cert refusal).
- Skipped tests in the protected area were environment skips only (mm-vault.exe not built). I ran `npm run build:vault`, then `keyringVault` + `mmencKat`: 4 pass, 0 skipped. Nothing quarantined; no .skip on live/recording/privacy/credential tests.
- `npm run docs:map:check`: was stale; regenerated with `npm run docs:map` (2930 files), committed.
- `npm run health:check`: **FAILED**, 3 new serious regressions:
  - MediaPlayer.tsx::MediaPlayer#1 59 -> 63 (IMG-core-c)
  - App.tsx::appShellPages#1 = 40 (threshold 40)
  - LiveWorkspace.tsx::LiveWorkspace#1 = 40 (1.7.1 chat/schedule panels)
  Cycles 11 (baseline 11), boundary violations 2 (2), high-complexity 54 (56), duplication 0.87% (0.77%).

## Confirmations
- No default endpoints: grep of src for default RTMP ingest URLs / libobs finds only the `defaultEndpoint` automation-IPC helper (unrelated) and comments stating "no libobs". Go Live gated by explicit user action (test "no encoder starts without an explicit Go Live").
- Keys: tests assert nothing secret in argv and redacted errors; REVIEW-1.7.1 covered key handling.
- No libobs: OBS import parses user JSON only (obsImport.ts).
- Not run: hardware/real-platform streaming (no OWNER-PRESENT), qa:ui, native build (native not touched), BC-HW-owner matrix: untested.

## Decision
Health check is a QA gate ("no NEW serious regression"); I did not refresh the baseline. Filed `planning/queue/1300z1c-FIX-QA-1.7.1-health.md` and re-run `1300z2b-QA-1.7.1b.md`; PREP-1.7.1 now depends on QA-1.7.1b.

Follow-ups: FIX-QA-1.7.1-health, QA-1.7.1b.
