# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E9-fix
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-DAW-E9-review
Owns: planning/reports/UIREVIEW-DAW-E9-fix.md, planning/queue-hold (one polish file only), planning/app/shots/daw-e9-*
Must-not-touch: src/, native/, docs/ (review only), any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the FIX-DAW-E9-review changes to Music Studio › Clip tab › Stretch & pitch. This is the LAST review round (review-loop cap): any remaining differences go to ONE polish file in planning/queue-hold, never a new fix task in queue/.

## Read first
planning/reports/UIREVIEW-DAW-E9.md (original findings M1–M4, L1–L5), planning/reports/FIX-DAW-E9-review.md, src/renderer/src/components/music/ClipStretchControls.tsx, docs/help/music/time-stretch.md.

## Checkpoints
1. Re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs` (after `npm run build`). Done when: real output quoted, `pass: true`, `inView: true`, `labelsOk: true`, 7 themes listed, `bigOk: true`.
2. Read all shots: planning/app/shots/daw-e9-stretch.png, daw-e9-stretch-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, daw-e9-stretch-focus-mirage-1366x768.png, daw-e9-stretch-mirage-1440x900.png, docs/help/music/images/clip-stretch.png, and planning/designs/concept/MainV3.png. Done when: difference/usability table (element | expected | app | difference | severity) covers M1–M4, L2, L3 as fixed / not fixed, plus anything new.
3. Check usability, not only looks: input + Apply together at 1366x768, heading clarity, "Remove stretch" meaning, disabled Apply contrast per theme, focus ring, help text truthful vs image, a11y (labels, role=alert/status). Done when: each is a row in the table.
4. Verdict PASS/FAIL. On remaining high/medium: write ONE polish file planning/queue-hold/35801c-FIX-DAW-E9-polish.md (full headers) — not in queue/. Write planning/reports/UIREVIEW-DAW-E9-fix.md + CODEX-REPORT.md, CODEX-LOG line, commit (`git add -f` planning files), Status done.

## Manager decisions (already made)
- Shared `TextField`/`Select` stay; L1 (migrating older Clip NumberFields) is not in this round.
- "Remove stretch" is the chosen label; `insp-clip-stretch-reset` testid kept.
- Group uses the existing shared `InspectorGroup` (collapsible `.inspector-group`), open by default for the audioClip kind; its open/closed choice is remembered per user (existing behaviour).
- The app does not auto-scroll to the group; the check scrolls the heading to the top (task allowed either). A reviewer may propose auto-reveal as polish only.
- Ctrl K command and warp-marker UI stay in 3580b (L4, L5).
- No change to DSP, render path, model, undo or cache.
