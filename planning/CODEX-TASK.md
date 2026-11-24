## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (AI-routing-ui)
Done: cp1 prefs, cp2 UI, cp3 command + CloudClient, cp4 MAP/tests/build
Next action: none (task done; report planning/reports/AI-routing-ui.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: AI-routing-ui
Release: 1.8.10
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: AI-routing
Owns: src/renderer/src/components/OnlineAssistantSettings.tsx (routing section only); prefs persistence for an additive optional route table; src/shared/commands.ts (held AI routing prefs entry); src/main/ai/cloud.ts call-site only to call resolveRoute (never weaken consent or allowsProtected); test/aiRouting*.test.ts; docs/spec/ai-routing.md; docs/MAP.md; planning/reports/AI-routing-ui.md
Must-not-touch: docs/automation/exposed-commands.json; new IPC namespaces (routing:*); stable checkout/data; runner scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/aiRouting*.test.ts test/cloud*.test.ts; qaUi set from AGENT-PROMPT item 8; full npm test + build before last commit

# Goal
Wire `src/shared/assistant/routing.ts` (done, tested) into prefs, settings UI and the CloudClient call-site.

# Checkpoints
1. Persist the route table as an additive optional prefs field (unknown fields kept). Done when a round-trip test passes and a corrupt table falls back to empty.
2. UI rows per task: Local only badge for local-only tasks, cloud opt-in, provider/model pick, first-use cost/privacy review (acceptReview) before first cloud send; shared components, all themes, keyboard, labels, 12px text. Done when component tests and qaUi pass.
3. Held AI registry command (Ctrl K) opening the routing section; CloudClient ask/run calls resolveRoute and refuses without failover. Done when fixtures pass with consent still via CloudClient.
4. MAP regenerate, full npm test + build, commit.

# Manager decisions
- Local-only task list and refusal semantics are fixed in routing.ts; do not change them.
