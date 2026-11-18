## STATE (updated 2026-11-18T07:00:00Z by cursor)
Last commit: (pending this) 1.6.13 ui: FIX-QA-1.6.13-nightly-baselines — 35 music baselines + report (cursor)
Done: review; refresh 35 intentional music nightly baselines; gallery leave-to-hold; nightly re-run intentional transport mediums cleared; report written
Next action: commit owned baselines+report+STATE/log; then restore-baselines for unrelated dirt; stop
Failing: residual menu-bar flicker (~0.25%) across many surfaces left alone (not intentional); gallery 15 → hold
Files in progress (uncommitted): 35× test/ui/baselines/music-*.png; planning/reports/FIX-QA-1.6.13-nightly-baselines.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md

# Task
Status: done
Model: sonnet
Agents: cursor,claude-opus
Id: FIX-QA-1.6.13-nightly-baselines
Release: 1.6.13
Lane: A
Size: small
Depends: QA-1.6.13-rerun
Owns: test/ui/baselines/music-*.png; test/ui/baselines/gallery-*.png; planning/reports/; planning/app/shots/qa-ui/ (review only)
Must-not-touch: native/; mixer.css; product code; unrelated baselines; runner/release scripts
Patent: none known
Tests: npm run qa:ui -- --matrix=nightly after reviewed refresh (or targeted --only rows if the harness supports); typecheck if any code; full npm test once before last commit if baselines-only skip full suite and quote prior QA
Cursor-suitable: yes

# Goal
Clear residual QA-1.6.13 **nightly** visual mediums (blocking 0 already; does not block private-draft PREP). After FIX-QA-1.6.13-mixer-tokens-music refreshed pr mirage/light/hc music baselines, nightly still fails on non-pr music themes and ultrawide 3440 music/gallery.

Quoted nightly summary (QA-1.6.13-rerun):
```
Result: PASS (no critical/high failure)
Checks: 2873 | pass 2818 | fail 50 | untested 5 | blocking 0
Mode: full (nightly matrix)
```

## Checkpoints
1. **Review.** Compare failing nightly music rows (studio/hardware/gray/pink/hc-light Ã— 1366/1920; mirage+themes Ã— 3440) and gallery 3440/extra-theme rows to actuals in the transport/gallery regions from `planning/reports/qa-ui-1.6.12.md` failure table. Done when: report UI self-review table says intentional chrome drift vs noise for each group.
2. **Refresh owned rows only.** If deliberate (same 1.6.13 transport icon/chrome as pr music refresh), copy only those failing baselines from `planning/app/shots/qa-ui/` â†’ `test/ui/baselines/`. Never blanket `--update`. Re-run nightly (or equivalent) until those mediums are 0 or remaining noise is documented. Done when: music nightly mediums 0 for reviewed intentional rows, or Result partial with cause.
3. **Gallery.** Prefer coordinating with queue-hold `3801z2c-FIX-QA-1.6.13-gallery-visual-polish` (pr mirage/hc 1366@100). Extend refresh only if the same intentional diff appears on studio/hardware/gray/pink/hc-light/3440. Done when: gallery plan stated (refresh vs leave vs leave-to-hold).
4. **Report.** `planning/reports/FIX-QA-1.6.13-nightly-baselines.md` with Agent/Result and quoted qa:ui summary.

## Manager decisions
- Do not blind-refresh. Prefer leave alone if sub-threshold flicker.
- Allowlist must never grow.
- Private-draft PREP may proceed without this (QA Result done; blocking 0).

## Binding rules (every task)
- Follow planning/CURRENT-RULES.md.
- Commit: `1.6.13 ui: FIX-QA-1.6.13-nightly-baselines ... (<Agent>)`.
