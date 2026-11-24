## STATE (updated 2026-11-23 by Claude)
Last commit: see CODEX-LOG.md AI-routing line
Done: cp1 audit, cp2 policy module routing.ts + test/aiRouting.test.ts
Next action: follow-up queue/2450a10b-AI-routing-ui.md (persistence, UI, command, CloudClient call-site)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: AI-routing
Release: 1.8.10
Lane: A
Model: sonnet
Agents: claude,cursor
Size: medium
Overlap-ok: yes
Depends: AI-contract
Owns: src/shared/assistant/providers.ts (extend capability / per-task route table only â€” never a second registry); src/shared/assistant/** routing helpers (new as needed); src/renderer prefs / AI routing UI under existing LocalAi / provider settings surfaces only; src/shared/commands.ts registry entries for routing prefs; test/aiRouting*.test.ts (new); docs/spec/ai-routing.md (implement against); docs/MAP.md if regenerated; planning/reports/AI-routing.md
Must-not-touch: morph/songwriting/continuity/quick-action UI files (other AI-*); docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; rebuilding CloudClient/registry; weakening allowsProtected; decoy channels
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/aiRouting*.test.ts (and existing cloud/provider tests that cover caps); test/ui/qaUi.test.ts before finishing (UI); full npm test + build before final if last A commit of stage for this Id
Patent: record routing notes in report

# Goal
Ship **per-task AI routing**: task-type â†’ local/cloud/provider/model policy with cost/privacy review before use, extending the shipped capability matrix (`requireCapability`). Fold drafts 520004â€“520005 + hold 5205. Do **not** rebuild the provider registry (5203 greenfield is obsolete).

# Acceptance
- Per-task route table validated; unsupported tasks refuse without silent failover.
- UI shows local-only / cloud opt-in / cost-or-privacy review before first cloud use for that task.
- Keys remain in OS credential storage; no bundled API keys; protected paths still blocked by `allowsProtected`.
- Registry commands (Ctrl K); shared tokens/components; all themes; menu row preserved.
- Nothing in exposed-commands.json; decoy unchanged.
- Must pass test/ui/qaUi.test.ts before finishing.

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for routing closed.

# Checkpoints
1. Audit AI-contract + providers.ts + cloud UI. Done when patch plan named.
2. Implement route policy + UI + tests. Done when acceptance fixtures pass.
3. Typecheck + targeted tests + qaUi; MAP; commit.

# Manager rules (1.8.10 Advanced AI)
- Binding: planning/replan/1.8.10-common-rules.md.
- Opt-in network only; no paid services; no GPL/AGPL; nothing in exposed-commands.json.
- PREP version = next after 1.8.9 (ask manager if unclear); R Depends PREP + R-release-1.8.9.

# Manager decisions
- Merge routing-policy + routing-ui into one Id; treat AI-P registry as shipped prerequisite, not this taskâ€™s rebuild.

## Manager notes
- Apply must-fix items from planning/reports/AI-contract.md (approve-with-changes). No network call or model download without opt-in; protected media never uploaded. Shared ui components; run test/ui/qaUi.test.ts before finishing.
