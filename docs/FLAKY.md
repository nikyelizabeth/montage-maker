# Flaky-test register

Investigate on first observation; target repair within one release. **Never quarantine security, data-integrity, encryption, project-recovery or recording-safety tests.** Preserve logs and actual failures; isolated rerun alone never erases a full-suite failure.

| Test / fixture | First observed | Failure evidence | Owner | Root cause | Fix / target | Validation |
|---|---|---|---|---|---|---|

No unresolved flaky test is newly declared by this docs audit. The1.6.6 engine rebuild race was repaired in198af21 with a deterministic deferred-reply test; earlier native device-contention observations are in CODEX-LOG and require serialized reproduction if they recur. Latest engineering full suite:2192 passed,1 skipped,0 failed. A skip is not automatically a flaky quarantine; inspect its reason at the relevant gate.
