## STATE (updated 2026-11-19T18:15-08:00 by cursor)
Last commit: (pending this commit) 1.6.16 ui: FIX-QA-1.6.16-design-tokens-burnin
Done: cp1 design-tokens allow comments + design:check OK; typecheck OK; qa:ui pr blocking 0 (design-tokens pass); full npm test 6135/0 fail; report
Next action: none — Status done after commit
Failing: none
Files in progress (uncommitted): Owns only for this commit; entry dirty shots/queue/reports/Testing/vendor left uncommitted

# Task
Status: done
Model: sonnet
Agents: claude-opus,cursor
Id: FIX-QA-1.6.16-design-tokens-burnin
Release: 1.6.16
Lane: A
Size: small
Depends: QA-1.6.16
Overlap-ok: yes (manager 17:57)
Owns: src/renderer/src/preview/engine.ts; scripts/design-check-allowlist.json; planning/reports/FIX-QA-1.6.16-design-tokens-burnin.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md
Must-not-touch: native/; encryption/key vault; runner/release scripts; unrelated UI; blind baseline refreshes
Patent: none known
Tests: npm run design:check (or qa:ui lint stage); typecheck; npm run qa:ui (pr) — blocking 0 on design-tokens row; full npm test once before last commit
Cursor-suitable: yes
Output: (filled after commit)


# Goal
Clear the QA-1.6.16 blocking **high** `design-tokens: raw colours / font sizes within allowlist` failure on `src/renderer/src/preview/engine.ts` (2 raw colour, allowed 0), introduced by preview burn-in draw (`drawBurnIn` stroke/fill `rgba(0,0,0,â€¦)` / `rgba(255,255,255,â€¦)` matching export burn-in). So QA-1.6.16-rerun / PREP can proceed for private drafts.

## Evidence (QA-1.6.16)
From `planning/reports/qa-ui-1.6.15.md` (package still 1.6.15) after FIX-REVIEW / FIX-UIREVIEW for burn-in:
- high | fail | lint | design-tokens | `src/renderer/src/preview/engine.ts 2 raw colour (allowed 0)`
- Checks: 731 | pass 722 | fail 4 | untested 5 | **blocking 2** (other high = browser real OS clicks ENVIRONMENT â€” Google interstitial / OS-click env; allowed for drafts per task text)

Lines ~843â€“844 in `drawBurnIn`: canvas 2d stroke (black) + fill (white) with burn-in opacity â€” same look as export burn-in text, not UI chrome. Nearby `#000000` already uses `design-check-allow`.

## Checkpoints
1. **High â€” design tokens.** Make `engine.ts` pass the design-tokens allowlist (prefer `// design-check-allow: â€¦` on the two canvas burn-in colour lines with a one-line reason that they match export burn-in; only bump `scripts/design-check-allowlist.json` if a comment is wrong for the checker). Done when: `npm run design:check` clean (or qa:ui lint design-tokens **pass**) and `npm run qa:ui` (pr) has **blocking 0** excluding ENVIRONMENT-BLOCKED browser-clicks (quote report summary).
2. **Report.** `planning/reports/FIX-QA-1.6.16-design-tokens-burnin.md` with Agent/Result and quoted checks. Status done.

## Manager decisions
- Queue prefix `0200z2b` sorts after QA-1.6.16 gate files and before `0200z2z` rerun / `0200z3` PREP.
- No product-code change in the QA task itself (QA Owns reports/benchmarks/queue only).
- Gallery mediums stay on existing hold `3801z2c` / `3716a6` â€” not this task.
- Browser real-clicks remain ENVIRONMENT for private drafts (Google interstitial observed 2026-11-19; Bitdefender class).

## Binding rules
- Follow planning/CURRENT-RULES.md. Never quarantine security/encryption/recovery/recording-safety tests.
- Commit: `1.6.16 ui: FIX-QA-1.6.16-design-tokens-burnin ... (<Agent>)`.
