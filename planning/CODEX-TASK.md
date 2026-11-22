# Task

Status: done
Id: IX-AAF-licence
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude,cursor
Size: small
Overlap-ok: yes
Depends: IX-contract
Owns: docs/DEPENDENCIES.md (AAF row only); docs/spec/pro-ingest-interchange.md (AAF decision section); planning/roadmap/DEFERRED-FEATURES.md (if defer); src/shared/interchange/aaf.ts ONLY if licence-clean adopt; test/interchange-aaf.test.ts ONLY if adopt; planning/reports/IX-AAF-licence.md; capability/flag so UI does not advertise unsupported AAF
Must-not-touch: purchasing/signing agreements; GPL/AGPL AAF libs; CE OTIO/FCPXML/EDL rewrite; docs/help body (lane B owns help pages â€” only flag/capability here); docs/automation/exposed-commands.json; stable data; runner
Tests: npm run typecheck; if adopt: node --import ./test/ts-hooks.mjs --test test/interchange-aaf.test.ts; if defer: prove UI/capability does not advertise AAF
Patent: record licence facts only â€” no legal conclusions

# Goal
Decide **AAF where licensed** (old 4890): find a MIT/BSD/Apache (or LGPL dynamically linked/replaceable) library with evidence URL/version, or **defer** with DEFERRED-FEATURES row (reason, unblock, owner decision) and keep interface/capability off. UI must not advertise AAF when deferred. If adopt is large, split import/export follow-ups â€” do not compress I03-sized work.

# Acceptance
- Written decision in DEPENDENCIES.md + spec + report with licence evidence (or explicit deferral).
- Either fixture-backed import/export behind exchange contract, or capability flag proves no unsupported AAF is advertised.
- No GPL/AGPL; no purchase.

# Done when
Decision committed; tests or deferral evidence quoted; Status readyâ†’done.

# Checkpoints
1. Licence research from docs/legal/AAF-PROTOOLS-EVALUATION.md + registry terms. Done when adopt/defer drafted.
2. Implement adapter **or** deferral + capability flag. Done when acceptance met.
3. Typecheck + targeted tests (or defer proof); commit.

# Manager rules (1.8.2 Pro ingest / interchange / conform)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic); no OBS/libobs; AAF only where licence allows.
- Offload/eject never deletes source media.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.2.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Safest default if no clean library: defer + keep interface; never advertise.
- Large adopt â†’ follow-up tasks after this decision, not one mega task.
