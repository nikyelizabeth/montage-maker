# Task
Status: ready
Model: sonnet
Agents: cursor,claude-opus
Id: FIX-QA-1.6.13-gallery-visual-polish
Release: 1.6.13
Lane: A
Size: small
Depends: FIX-QA-1.6.13-mixer-tokens-music
Owns: test/ui/baselines/gallery-mirage-1366x768@100.png; test/ui/baselines/gallery-hc-1366x768@100.png; planning/reports/
Must-not-touch: native/; mixer.css; unrelated baselines; runner/release scripts
Patent: none known
Tests: npm run qa:ui (pr) after reviewed refresh; typecheck if any code; full npm test once before last commit if baselines-only skip full suite and quote prior
Cursor-suitable: yes

# Goal
Clear residual QA-1.6.13 gallery visual mediums (0.20–0.21%) left after FIX-QA-1.6.13-mixer-tokens-music. Optional polish; does not block PREP for the mixer-tokens high (already cleared).

## Checkpoints
1. **Review.** Compare `planning/app/shots/qa-ui/gallery-mirage-1366x768@100.png` and `gallery-hc-1366x768@100.png` to baselines in region x16-1362 y129-647. Done when: report states intentional vs noise with a short UI self-review table.
2. **Refresh or hold.** If deliberate and owned, refresh only those two baselines and re-run `npm run qa:ui` until gallery visual fails are 0. If noise/unrelated, leave baselines and close with Result partial + reason. Done when: either 0 gallery fails or documented deferral.
3. **Report.** `planning/reports/FIX-QA-1.6.13-gallery-visual-polish.md` with Agent/Result and quoted qa:ui summary.

## Manager decisions
- Do not blind-refresh. Prefer leave alone if the diff is sub-threshold flicker.
- Allowlist must never grow.

## Binding rules (every task)
- Follow planning/CURRENT-RULES.md.
- Commit: `1.6.13 ui: FIX-QA-1.6.13-gallery-visual-polish ... (<Agent>)`.
