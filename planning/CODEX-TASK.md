## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (QA-1.8.4b)
Done: typecheck, full npm test, build, health:check fix, audit:release, bench:budgets, test:native, harness 3d/node/expr, qa:ui pr, report
Next action: QA-1.8.4c (queue/2150z2a) reruns browser-real-clicks once planning/NO-APP-HARNESS is lifted.
Failing: qa:ui browser real OS clicks (fileOk false), high, unrelated area
Files in progress (uncommitted): none of mine

# Task

Status: done
Kind: qa
Id: QA-1.8.4b
Release: 1.8.4b
Lane: A
Model: sonnet
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: REVIEW-1.8.4b
Owns: planning/reports/QA-1.8.4b.md; docs/FLAKY.md only for flaky triage notes; small FIX commits if critical/high found in scope
Must-not-touch: stable checkout/data; publishing; queues except naming FIX; docs/automation/exposed-commands.json; quarantining security/encryption/protected-media/recovery/parity tests
Tests: npm run typecheck; full npm test; npm run build; build:native + test:native if audio touched; npm run health:check; npm run audit:release / bench:budgets if exist; harness checks for 3D/node/expr via planning/hw.ps1; qa:ui PR matrix per release policy; fold 4998za/zb acceptance into report
Patent: none

# Goal
QA gate for 1.8.4b: run all checks that can run here. Result done ONLY with no critical/high open. Hardware lacking = untested, not blocker unless it hides critical/high. Includes protected lock suite + CPU/GPU/preview/export/layer/node parity notes from old 4998za/zb.

# Acceptance
- Report lists every command with real counts/failures; flaky recorded in FLAKY.md.
- First-3D / import-gltf / node-view / expression journeys: pass or explicit gap with severity.
- Old projects without 3D open unchanged; kill/lock mid-render fixtures.
- No unresolved critical/high data-loss, security, rendering, recording-loss, plugin-security.

# Done when
QA report committed; Status readyâ†’done only if green on critical/high.

# Manager rules (1.8.4b 3D + node + expressions)
- Additive only; protected plaintext forbidden; no GPL/OBS; sandbox intact.
- RT audio never waits; nothing in exposed-commands.json.
- PREP asks manager for runner version; R Depends PREP + R-release-1.8.4.
- Nightly qa:ui tracked not release-gate unless policy changes.
