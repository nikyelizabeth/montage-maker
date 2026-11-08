Task: ADR-target-architecture
Result: done
Creator journeys: unchanged; documentation only, no passing workflow newly claimed.
Changes: 12 source-audited ADRs covering target areas/EN scaffolding/headless; PL-3 project-format skeleton; exact target copy/readiness section
Commits: 75aa9c8 Docs: target architecture ADR set (Codex)
Checks: inventory test test/qaFixes162b.test.ts: 9 passed, 0 failed; git diff --check passed. Addendum source/destination byte equality and expected unique planned rows asserted by task helper.
Codex decision: Categories apply to bounded current step; experiments and migrations remain separately gated. Existing renderer/media/audio/security/data paths retained; optional entitlements never constrain unrestricted operation. No runtime migration or new architecture.
In-app checks: none (docs only).
Manual checks needed: none for this documentation task.
