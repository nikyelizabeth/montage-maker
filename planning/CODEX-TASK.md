## STATE (updated 2026-11-18T05:10:00Z by cursor)
Last commit: (pending this session — about to commit)
Done: mixer.css tokens; design-tokens PASS; qa:ui pr 724/2/5 blocking 0 (music visual 0); 11 music baselines refreshed; full npm test 5877/5867/0 fail/10 skip; build ok; report + queue-hold gallery polish
Next action: commit then stop
Failing: none for this task (gallery medium → queue-hold/3801z2c)
Files in progress (uncommitted): mixer.css; 11 music baselines; report; queue-hold; CODEX-TASK/LOG

# Task
Status: done
Model: sonnet
Agents: claude-opus,cursor
Id: FIX-QA-1.6.13-mixer-tokens-music
Release: 1.6.13
Lane: A
Size: small
Depends: QA-1.6.13
Owns: src/renderer/src/components/music/mixer.css; test/ui/baselines/ for reviewed music (and optional gallery) refreshes only; planning/reports/
Must-not-touch: native/; encryption/key vault; runner/release scripts; unrelated CSS
Patent: none known
Tests: typecheck; npm run qa:ui (pr) after fix; targeted visual self-check; full npm test once before last commit
Cursor-suitable: yes

# Goal
Clear the QA-1.6.13 blocking high (raw design tokens in mixer.css) and the music-panel visual diffs that share the same strip/meter chrome region, so PREP-1.6.13 can proceed.

## Checkpoints
1. **High â€” design tokens.** Replace `font-size: 9px` on `.mx-xmeter-lab` with a shared token (e.g. `var(--font-xs)` or the closest existing meter label token). Remove the raw `#232633` fallback from `.mx-xmeter-bar` (`var(--surface-3, var(--panel-3, #232633))` â†’ token-only, no hex). Done when: `npm run qa:ui -- --static` shows design-tokens pass (0 raw colour / 0 raw fontSize in mixer.css).
2. **Medium â€” music visuals.** Region x217-687 y77-138 (and @150 equivalents) is the music chrome/strip area after 1.6.13 mixer extras. Compare harness shots to the intentional UI; if the change is deliberate, refresh **only** the failing music baselines in the same commit as the CSS fix (never blind-refresh). Gallery 0.20â€“0.21% rows are optional polish â€” refresh only if the same commit clearly owns them, else leave for queue-hold. Done when: `npm run qa:ui` (pr) has **0 high** and music visual fails are 0 (or only documented residual mediums moved to queue-hold).
3. **Report.** Update or add `planning/reports/FIX-QA-1.6.13-mixer-tokens-music.md` with before/after counts; Agent/Result. Done when: Result done|partial with quoted qa:ui summary.

## Manager decisions
- Prefer token reuse over growing the raw-controls/colour allowlist (allowlist must never grow per CURRENT-RULES Â§6).
- Do not start PREP-1.6.13 until this FIX lands and qa:ui pr has 0 blocking high.

## Binding rules (every task)
- Follow planning/CURRENT-RULES.md. Never quarantine security/encryption/recovery/recording-safety tests.
- Commit: `1.6.13 ui: FIX-QA-1.6.13-mixer-tokens-music ... (<Agent>)`.
