# IX-AAF-licence

Agent: Claude
Result: done

## Decision: DEFER AAF (capability stays off)
- No licence-clean AAF library was verifiable: all of AAF SDK (custom Public Source License), pyaaf2 (Python runtime not shipped), a TS port, and Avid PTSL (account + agreement) have unverified licences in `docs/legal/AAF-PROTOOLS-EVALUATION.md`. This task allows no network research or purchases, so the safest option (defer, keep interface, never advertise) applies. Licence facts only; no legal conclusion.
- Codex decision: defer rather than adopt TS port (option C) — highest risk (Pro Tools strictness), untestable here (no Pro Tools / Media Composer).

## Changes
- `docs/spec/pro-ingest-interchange.md`: AAF decision section (deferred, evidence, unblock).
- `docs/DEPENDENCIES.md`: "AAF (not adopted)" row.
- `planning/roadmap/DEFERRED-FEATURES.md`: AAF row marked deferred by this task (Owner decision: licence).
- `test/interchange-aaf-deferred.test.ts`: proves `.aaf` is not a recognised format and never imports as a timeline. UI/help already do not advertise AAF (grep of `src` shows no AAF feature; help says AAF not available).

## Tests
- `node --import ./test/ts-hooks.mjs --test test/interchange-aaf-deferred.test.ts`: tests 1, pass 1, fail 0.
- `npm run typecheck`: clean.

## Follow-ups
None queued: unblocking needs the owner's licence review plus an outside Pro Tools spike (see DEFERRED-FEATURES).
