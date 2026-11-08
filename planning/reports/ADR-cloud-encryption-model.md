Task: ADR-cloud-encryption-model
Result: done
Creator journeys: unchanged; future design only.
Changes: docs/adr/2026-11-06-cloud-processing-encryption-model.md; docs/spec/architecture-readiness.md and planning mirror Web readiness summary. Three modes, scoped key hierarchy/recovery, minimal encrypted job bundles, fail-closed worker verification, consent/lock/lease lifecycle, per-mode capabilities, threat model/residual risks, exact UI wording and owner cost questions.
Commits: 8a4a484 Docs: ADR cloud processing and encryption model (Codex)
Checks: inventory suite 9 passed/0 failed; git diff --check passed. Reviewed against RH-3 and Web readiness. No runtime or vendor capability verification claimed; this is an ADR, not implementation.
Codex decision: never release long-lived profile/project keys to a worker. Attestation is a future required policy check where selected; no silent ordinary-server fallback, plaintext spill or claim of provable remote forgetting. Browser delivery compromise and metadata leakage remain explicit risks. No provider selected or service purchased.
In-app checks: none (docs only).
Next: reconciliation audit 3412j.
