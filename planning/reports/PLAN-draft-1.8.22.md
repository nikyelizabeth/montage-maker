# PLAN-draft-1.8.22

Agent: codex
Result: done
Journey status: unchanged/unverified (planning only). Targets J2 stream -> post-stream highlights -> vertical clips, J1 Music/live-to-edit and J7 recorded live class. No newly passing app stage claimed.

Output: planning/roadmap/drafts/1.8.22/00-overview.md; 35 DRAFT tasks numbered 568001..568035 (31 implementation/support plus sonnet REVIEW/QA/prep/runner release), task-index.json, source-acceptance.txt/json (36 full source snapshots and byte hashes), inventory-acceptance.csv (six exact original rows). Every task has full headers, three numbered concrete done-when checkpoints, dependencies, models, source acceptance, security/platform/help rules and future develop commit rule.

What/why: preserve LS-4 routing/reactive visuals/live-to-edit/multi-angle sync/optional OBS/SRT/local multistream/dual aspect/NDI; ARCH-3 time-indexed analysis/MIDI/shared automation; PW-8 Production timeline/cue lists/OSC/MIDI/song triggers/Art-Net/sACN/panic/rehearsal; PF2-9 playlists/transitions/displays/backup/Music sync/kiosk; LV-5 VOD/chapters/highlights/vertical review; LV-15 off-default moderated commands/polls. PQ-8 first, dedicated debt/flags/T03/help/onboarding/i18n/demo, real screenshot/tutorial and all mandatory release gates included. No feature omitted by split proposal.

Audit: branch lane-b, HEAD cd6c1ef; git log develop..lane-b returned no output. Entry dirty paths planning/CODEX-LOG.md and planning/CODEX-TASK.md untouched and not committed. Read PLAN5680, map/licensing/readiness/programme, named source addenda, MAP, relevant inventory/debt/flags and preceding Live draft reports; static src/test search for liveStudio, obs-websocket, multistream, Art-Net, sACN found no matches. Inventory says planned/no implementation evidence. Existing sceneCapture/preview capture/music analysis/timebase/MIDI capture are reuse candidates, not proof of finished Live engine/writer. Activation must audit actual completed predecessor reports, exact symbols/test paths and scoped approval evidence. An exploratory guessed src/shared/featureFlags.ts path did not exist; actual flag register read from docs/FLAGS.md, no code change made.

Readiness check: I04 shared colour transforms depend on E03/E06; T03 cross-studio journeys/rollback/soaks explicit. Reuse existing dedicated Live process/capture writer/guard/shared clock/shader-layout/credential broker/encrypted Library/jobs, never a new engine/process. G-CAPTURE/E05/I06 and applicable G-TEXT/G-DOCS/G-DATA/G-MIGRATE/G-MEDIA/G-GPU scoped gates remain mandatory; no generic roadmap or prototype approval inference. S1 keyed profile stores, S2 actual outputs plus recipes, S3 realistic protected/hidden/decoy/large/incomplete-recording restore fixtures preserved. Extension constraints recorded in overview because readiness source outside Owns: bounded output sinks, one-clock stable-id cue adapters, explicit hardware enable/rehearsal/panic, budgeted outputs and encrypted review packages; CPU/offline fallback, no real-time 32K claim.

Codex decisions: preserve all acceptance and propose three useful slices (Music/live-to-edit and transports; Production timeline/show/performance; post-stream review/platform interaction) because 31 tasks exceeds ~15. Each activated slice needs its own refresh/support/review/QA/prep/release. No map, queue or version changed; activation reconciles PLAN override slots and licensing-split numbering by milestone. Explicit draft numbering 568001 follows Lane B task. Current Lane B user/prompt rules override stale moved-to-develop footer; no switch/merge/rebase. Required report/STATE/status/log are explicit bookkeeping exceptions to draft-only ownership. Independent architecture/security/release reviews are scheduled future gates, not approvals obtained here. No delegation needed for draft-only planning.

Licensing/maintenance: no vendor terms/support claims asserted as current; official dated checks assigned to execution. NDI redistribution/attribution/trademark/Android exclusion, OBS/SRT/FFmpeg/OSC/Art-Net/sACN/API terms/models/assets flagged. No libobs/unapproved GPL/AGPL or licence assumption, purchase/account/install/legal conclusion. Blocked adapter preserves interface and adds DEFERRED-FEATURES reason/unblock/owner decision at activation; no new actual licence deferral determined here. No codecs/build/default change. PQ-8 within majors plus dated support/advisory audit and separate major plans. Debt local to opened seams only; earlier D-001..007 not excuse for broad refactor, D-005 path safety mandatory, flexible debt capacity and safe flag retirement retained.

Actual validation output:

```text
WROTE 31 implementation/support tasks + 4 gates + overview; 36 complete source snapshots; 6 exact inventory rows
PASS: 35 unique tasks; full headers; 3 numbered done-when checkpoints each; numbering 568001..568035; acyclic dependencies; REVIEW covers all 31 implementation/support tasks
PASS: 36 full source bodies and byte hashes; 6 exact inventory rows; 36 Markdown files; required QA commands and runner release metadata
PASS: lane-b; tracked dirty paths remain only pre-existing CODEX-LOG.md and CODEX-TASK.md; no tracked draft/product/queue changes
```

Planning structural checks used Python; temporary generator/validator removed after verification. No assertion failure. Initial guessed draft directory was absent (created within Owns), guessed Capture addendum filename absent (correct ADDENDUM-CAPTURE discovered/read). Oversized exploratory read output truncated; smaller targeted reads recovered relevant requirements; complete original sources retained and hash checked.

Tests: none required, planning only. No product typecheck/full/native/build/hardware/harness/screenshot run or claimed. Future QA requires actual audit:release, bench:budgets, health:check, qa:ui, journeys, native/full/build, fixed-seed RH-1 restore/crash, network/RT/key-leak/parity/soak and platform artifact evidence. Missing future scripts cannot waive gates; physical/provider checks stay separate and untested until run. No source/contracts changed, so MAP regeneration inapplicable.

Commits/Output SHA: none; HEAD remains cd6c1ef. All deliverables and Lane B bookkeeping are ignored planning files; task forbids any tracked-file edit, so no force-add/commit. No queue promotion/follow-up creation, map edit, stable data access, publication or external message.

Follow-up: Lane A activation refreshes actual prerequisites/scoped gates, narrows exact Owns/tests, reconciles proposed split/unpublished numbering and preserves every criterion before queue promotion. Draft scope complete; Status done; one task only, stop.
