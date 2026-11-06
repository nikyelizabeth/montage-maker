# Flaky-test register

Investigate on first observation; target repair within one release. **Never quarantine security, data-integrity, encryption, project-recovery or recording-safety tests.** Preserve logs and actual failures; isolated rerun alone never erases a full-suite failure.

| Test / fixture | First observed | Failure evidence | Owner | Root cause | Fix / target | Validation |
|---|---|---|---|---|---|---|
| App harness `fresh.mjs` music-open session probe after unsupported future-message fixture |2026-11-06 D5 | One run timed out comparing `getSession().filePath` after the visible known controller project had loaded; full subsequent run passed29/29 incl actual save/reopen. The temporary200ms project-lock assertion also ran before async lock completion; replaced with condition polling and all privacy assertions retained. | App-harness/recovery maintainers | Session-probe cause not established; source audit confirms1s autosave debounce and swallowed IPC error remain existing behavior. No production data-loss inference from the helper timeout alone. | Diagnose probe/session ordering in queued1.6.7 RH-1/recovery QA; no quarantine or UI-only substitute for durable persistence proof. | Final D5 exact same open/save/reopen29/29; protected1109events/SysEx/unknown data and84file marker scan pass; final full2279pass/1skip. Prior failed probe retained in D5 report. |

The original docs audit declared no new flaky tests; the D5 observation above is now tracked separately. The1.6.6 engine rebuild race was repaired in198af21 with a deterministic deferred-reply test; earlier native device-contention observations are in CODEX-LOG and require serialized reproduction if they recur. A skip is not automatically a flaky quarantine; inspect its reason at the relevant gate.
