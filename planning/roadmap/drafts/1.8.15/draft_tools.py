from pathlib import Path
import hashlib, json, re, subprocess

ROOT = Path.cwd()
OUT = ROOT / 'planning/roadmap/drafts/1.8.15'
SOURCES = ['planning/queue/5400-PLAN-1.8.15.md', 'planning/roadmap/RELEASE-MAP.md', 'planning/roadmap/DECISION-2026-11-06-licensing-split.md', 'planning/roadmap/ARCHITECTURE-READINESS.md', 'planning/roadmap/ARCHITECTURE-PROGRAMME.md', 'docs/MAP.md']
SOURCES += ['planning/roadmap/' + x for x in '''ADDENDUM-CREATOR-JOURNEYS-2026-11-06.txt
ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt
ADDENDUM-HELP-AND-CODECS-2026-11-06.txt
ADDENDUM-MAINTAINABILITY-2026-11-06.txt
ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt
ADDENDUM-QUALITY-BENCHMARKS-2026-11-06.txt
ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt
ADDENDUM-REVIEW-HARDENING-2026-11-06.txt
ADDENDUM-SUITE-PRINCIPLES-2026-11-06.txt
ADDENDUM-UX-SYSTEM-2026-11-06.txt
ADDENDUM-WORKSPACES-2026-11-04.txt
DECISIONS-2026-11-04.txt
DIRECTIVE-2026-11-04.txt
OWNER-BREADTH-FIRST-2026-11-06.txt
OWNER-RELEASE-CADENCE-2026-11-05.txt
OWNER-REORDER-2026-11-06.txt
ADDENDUM-MUSIC-EXTRAS-2026-11-06.txt'''.splitlines()]

def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('w', encoding='utf-8', newline='\n') as f:
        f.write(text)

# Number, area, model, paths, dependencies, goal, executable acceptance.
ROWS = [
('001','PQ8-refresh','sonnet','package.json, package-lock.json, existing native dependency pins, docs/DEPENDENCIES.md, docs/CODEC-LICENSING.md, notices','external: preceding Extreme resolution release QA done',
 'FIRST implementation: refresh public-registry dependencies within current majors and inspect dated Electron/Chromium, Node, JUCE, FFmpeg/libvips and inference-runtime support/security status (PQ-8/MT-6).',
 'Lockfile/pin diff and changed licence inventory agree; npm audit --omit=dev, npm run audit:release, full npm test, npm run typecheck, npm run build and affected native suites have real output. Reachable critical/high findings are resolved before release. Near-EOL major upgrades become separately bounded tasks before REVIEW, never silent major updates or changes to export defaults.'),
('002','evidence-triage','haiku','planning/reports/1.8.15-evidence.md, planning/roadmap/tasks/1.8.15-findings.md','STAB2-PQ8-refresh',
 'Collect actual upstream QA/reports, logs, crash diagnostics, owner/tester feedback, benchmark gaps, docs gaps and introduced TODO/FIXME; prioritize data loss/security/recording, then performance, tests, UX and docs. No fabricated bugs.',
 'A deduplicated ledger covers milestones Advanced timeline through Extreme resolution, including ingest/conform, variations, immersive, post-production and localization omitted by stale scope shorthand. Each row names source path/line or issue URL, reproduction, severity, affected journey stage, existing proof, owning task and disposition. Inventory latest available and missing reports explicitly; compare against previous stabilization. Every open critical/high has a pre-gate fix and retest dependency; if fewer than three real bugs exist, retain a short tests/docs stabilization without inventing features.'),
('003','restore-isolation','sonnet','existing project/recovery/media-access implementation implicated by reproduced finding, matching test fixtures, docs/DOWNGRADE.md','STAB2-evidence-triage',
 'Harden one reproduced project save/restore or profile-isolation failure using the existing contracts; otherwise add only missing regression evidence. T03/S1/S2/S3 and RH-1 take priority.',
 'Disposable regular/protected/hidden/decoy Combined fixtures preserve all workspace content, actual derived outputs AND recipes through save/reopen and rolling/pre-migration restore. Kill at write/verify/swap, disk-full and corrupted/missing-asset cases leave originals safe; unknown fields retained, newer files unmodified/refused, encrypted pre-migration backups retained >=30 days, Private Browsing creates no identifying backups. Cross-profile names/keys/cache equality and plaintext scans pass; no policy changes.'),
('004','timeline-text-variants','haiku','audited existing timeline/caption/variation operation and UI files, matching tests/help','STAB2-restore-isolation',
 'Resolve one evidence-backed existing edit/undo/sync defect across timeline, multicam, conform, captions, take stacks or linked/language variants; keep ordinary operations and common clock authoritative.',
 'A real J4 ingest/sync/multicam/title/delivery or J2/J3 caption/clip fixture reproduces the chosen failure before the fix and passes afterward through undo/redo, save/close/reopen and actual export. Rational/VFR timing, source timecode/reel/hash, language inheritance/override flags and unrelated tracks remain intact. Shared TextSpec only; no new editing feature or migration. Escalate to sonnet and scoped gate for migration/security/recording risks.'),
('005','audio-live-safety','sonnet','audited existing audio/Live/capture integration implicated by finding, native tests if affected, docs/help','STAB2-restore-isolation',
 'Resolve one reproduced existing audio/Live recording, plugin or lifecycle regression; otherwise close a concrete missing safety test. Cover Auto Montage/music expansion, immersive and post-production paths only when already shipped.',
 'Real J1/J3 and J2/J7 fixtures verify synchronized audio/video after switching studios, cancellation, device loss, host crash, disk-full and restart; recordings playable to the documented failure window. Ten-minute RT soak and affected native/protocol tests pass with no new waits/disk/locks/allocation on RT thread. Plugin isolation, network-off/broker grants and protected built-in/sandbox policy preserved (RH-2); video-only never starts audio service. Hardware wrapper required; no architecture change.'),
('006','visual-colour-parity','sonnet','audited existing shared colour/effects/TextSpec/Image/AI adapters, parity tests and help','STAB2-restore-isolation',
 'Harden one reproduced existing visual-output regression across Image design, AI derived assets and shared transforms; audit I04 integration with recorded E03/E06 evidence, without replacing an engine.',
 'Measured source/preview/export comparisons use existing approved tolerances for colour/HDR/alpha/bit depth, text layout and tile seams; compare same fixture/backend with prior run, CPU fallback and device-loss/cancel where supported. Original sources unchanged; AI actual outputs plus recipe/model/seed/licence survive restore. No weights downloaded or cloud upload without current permission/licence; absent E03/E06/adoption approval keeps existing path. 16K/32K testing only for capabilities actually approved/shipped, always offline/proxy and memory-preflight bounded.'),
('007','delivery-job-resilience','sonnet','audited existing jobs/render/export/publishing adapters and tests, docs/help','STAB2-timeline-text-variants, STAB2-audio-live-safety, STAB2-visual-colour-parity',
 'Fix one reproduced existing export/publishing interruption, QC or metadata-privacy regression using current job and media access services.',
 'Real J4 deliverables/J5 batch privacy fixture tests queue cancel/retry/resume, interrupted output and authentication expiry without duplication, source mutation or premature success. Actual frame/audio QC, captions/loudness/channel/metadata checks pass. Protected temporary/derived outputs remain encrypted and profile scoped; tokens redacted, external inputs constrained, per-job protected cloud consent/RH-3 modes unchanged. No new provider, codec, renderer or cloud security policy; format/licence-sensitive adapters retain explicit deferrals.'),
('008','scale-budgets','haiku','existing benchmark/journey fixtures and tooling, docs/benchmarks, one measured existing bottleneck','STAB2-delivery-job-resilience',
 'Run SP-1/UX-9 scale regressions and correct one measured bottleneck within existing architecture; no speculative refactor or invented targets.',
 'Record hardware/app/backend/fixture hashes and before/after time/resources for 100000+ assets, 2000 clips, 200 tracks, 200-layer 100MP image and 500-page document, plus startup/open/save, preview/export, RT xruns, live drops and installer size. Compare low/mid/high including CPU-only/integrated GPU where available against committed budgets and previous same-studio benchmark; missing hardware is untested. Priority remains RT audio > live/record > interaction > preview > export > optional AI, no security/correctness trade. npm run bench:budgets blocks unexplained regressions; no baseline reset to hide them.'),
('009','test-debt-flags','haiku','docs/DEBT.md, docs/FLAGS.md, docs/FLAKY.md, bounded existing tests and implicated helper','STAB2-evidence-triage',
 'Repair one observed flaky failure or evidenced relevant debt item, and audit temporary flags whose recorded retirement conditions are met (MT-1/3/4).',
 'Ledger cites exact debt/flag/flaky id and failing-then-passing command output with root cause and stable repeated reproduction; no blanket retries/timeouts or quarantine. Security/integrity/encryption/recovery/recording/parity tests remain enforced. Removal requires gate/compatibility evidence and never removes a recovery fallback; absent eligible debt is documented with reason, not replaced by speculative cleanup. New serious boundary/health regressions fail npm run health:check.'),
('010','consistency-accessibility','haiku','audited existing shared UI affected by evidenced papercut, docs/spec/ux-guidelines.md only if clarification needed, tests/help','STAB2-delivery-job-resilience',
 'Audit SP-2/SP-3 and UX-1..12 across existing studios; fix one observed gesture, keyboard, focus or misleading state defect with shared components.',
 'Harness demonstrates selection, drag/cancel, Inspector/reset, shared shortcuts/undo names, compare/revert/relink and workspace navigation using real fixtures. Quick/Standard/Pro switch preserves content and modified Pro data; attached/detached/narrow windows at 100/150/200% DPI, light/dark, reduced-motion and actual screen-reader checks recorded per available OS. Written reason plus QA for any studio variant. No new UI feature or second component system; real screenshots and matching help required.'),
('011','PQ3-i18n','haiku','existing i18n catalogues and audited changed user-message files, locale tests','STAB2-test-debt-flags, STAB2-consistency-accessibility',
 'Extract remaining user strings in this release touched surfaces using the existing i18n layer (PQ-3); preserve existing localization/RTL behavior.',
 'Changed-file string ratchet passes with ICU plurals/placeholders and locale-aware sizes/dates/durations; no concatenated sentences. Real pseudo-locale plus existing RTL harness on changed dialogs/notifications shows no clipped controls/focus loss or incorrect time direction. Logical CSS and main-process messages covered; do not buy translations or claim new language coverage.'),
('012','PQ4-help-onboarding','haiku','docs/help, docs/journeys, existing onboarding/help links and focused harness checks','STAB2-PQ3-i18n',
 'Update onboarding and help for every corrected existing behavior, including truthful recovery/limitations and journey tutorials (PQ-4/HD-1..5).',
 'docs/help/COVERAGE.md maps every changed visible feature to tested behavior and current real harness screenshots; links/F1/context help/search work offline, including protected profile. Existing affected journey tutorials updated using saved fixtures; any newly possible stage has a truthful tutorial and passing real save/reopen run. Welcome remains skippable and Help > Welcome accessible; no invented feature screenshots or competitor text.'),
('013','PQ7-demo','haiku','existing demo project/assets and manifests, Help Whats-new linkage, demo tests','STAB2-PQ4-help-onboarding',
 'Refresh a small licence-clean release demo demonstrating reliability improvements through existing journeys, reachable from Help > What\'s new (PQ-7).',
 'Generated/bundled source licences and hashes are inventoried; demo opens as a copy, edits/saves/reopens and exports successfully without account/network/model download. Original template remains unchanged, no personal/protected data included, limitations match actual shipped capability and release notes.'),
('014','health-review','sonnet','docs/HEALTH.md, docs/DEBT.md, docs/FLAGS.md, docs/FLAKY.md, docs/DEVELOPER-GUIDE.md, measured benchmark/journey reports','STAB2-scale-budgets, STAB2-test-debt-flags, STAB2-PQ7-demo',
 'Before REVIEW, perform MT-7/8/HI/ME whole-suite health review, T03 soaks/rollback, disaster recovery and human-build reproducibility check.',
 'Journey status first: passing/possible/total for J1-J7. Five health indicators carry trends from previous release (reliability, performance, maintainability, test health, operational independence), health:metrics, budgets, boundary/debt/flags/flaky/migration progress, diagnosis/build/CI trends and whole-suite QB rerun with versions/real metrics. Restore encrypted projects/Libraries/databases/media/packages/plugin state/previous app after interruption/corruption/missing assets; compare hashes. Clean isolated checkout following DEVELOPER-GUIDE builds/debugs/tests/recovery without agent-only knowledge. Record clean-build logs and DR results; recommend extra stabilization only with measured regression evidence for owner, never create a new release/engine automatically.'),
('033','REVIEW-1.8.15','sonnet','planning/reports/REVIEW-1.8.15.md, bounded reviewed fixes and their tests/docs','STAB2-health-review',
 'Independently review every diff since the actual previous release against activation ledger and complete source acceptance, security first; focus haiku changes plus regression results.',
 'Findings cite files/lines, severity, reproduction and disposition; check recovery/recording, protected data, parity, licence fit, dependencies, docs/help/screenshots, platform/journey evidence and no new features. Fix/retest small findings; larger items get bounded pre-QA dependencies. End-stage qa-engineer review receives actual output; no inferred approval or critical/high open.'),
('035','QA-1.8.15','sonnet','planning/reports/QA-1.8.15.md, docs/FLAKY.md, isolated QA evidence','STAB2-REVIEW-1.8.15',
 'Release-blocking full three-platform stabilization regression, T03/RH-1 longer randomized crash/restore lab and all currently possible creator journey stages.',
 'Run npm run typecheck, npm test, npm run build, native build and full native suite, audit:release, npm audit --omit=dev, bench:budgets, health:check, health:metrics and npm run journeys; discover actual package script names for native/drill/QB tools at activation and record commands. Use planning/hw.ps1 for native/RT/soak/app/GPU work. Seeded AND extended randomized kill/drop-unflushed-write tests cover save/autosave/migrate/record/render/backup rotation, then restore rolling/pre-migration encrypted Combined fixtures and compare hashes in every used workspace. Windows/macOS/Linux CI+artifact launch, old-project upgrade/newer-format refusal/update rollback, Linux basic_text refusal, two profiles protected/hidden/decoy isolation, real export/frame/audio parity, long render/record/RT soaks, UX/keyboard/screen reader/DPI/detached/pseudo-locale/RTL, help COVERAGE and benchmark ratchets all have actual output. Fail-then-pass tests enter FLAKY, safety tests never quarantined. No critical/high open; prior passing journey/benchmark regression blocks. Missing evidence is partial/untested, never a fabricated gate pass; platform artifact withheld if its required checks unavailable.'),
('036','prep-1.8.15','sonnet','release notes/version metadata/platform packaging descriptors permitted by activated task, docs/help/COVERAGE.md','STAB2-QA-1.8.15',
 'Prepare reviewable release metadata/artifact evidence only after latest QA done and no critical/high; confirm current free version and platform support/signing labels.',
 'Version/tag/release/draft collision checked read-only, actual map/split numbering reconciled; release notes lead with what improved to try, honest limitations and licences/notices. Windows, Linux AppImage/deb/update metadata and macOS unsigned-beta instructions/download notice match tested artifacts and existing policy; signing/costs never invented. Upgrade/rollback fixtures and last-known-good pin evidence intact. New blocker returns to fix plus new QA before release; no edits to release-auto or hand publishing.'),
('037','R-release-1.8.15','sonnet','planning/reports/R-release-1.8.15.md, required ignored release-result copy only','STAB2-prep-1.8.15',
 'Runner-only release using established automation after successful latest QA/prep; never manually publish/push/tag or touch Stable data.',
 'Runner executes release-auto.ps1 -Version 1.8.15 after final activation version reconciliation, with its complete checks enabled; copy actual planning/release-result.md into task report. Report records real commit/artifact/platform hashes/update metadata/publication result and failures verbatim. Failed gate stops publication; no manual workaround, purchase, signing agreement or inferred gate approval.')
]

SHARED = '''
## Binding acceptance for every checkpoint
Read docs/MAP.md and touched module README/contracts before implementation; narrow provisional Owns to exact files/symbols at activation, no unrelated refactor. In each 1-3h checkpoint select ONE evidenced defect or missing regression, not an entire studio rebuild. Unresolved additional work gets bounded dependencies before REVIEW/QA; never mark a whole category fixed on one sample. Already-verified work is preserved. This is stabilization: no new features, engines, speculative frameworks or product exposure. If no defect reproduces, deliver truthful test/docs evidence, not invented fixes.

All applicable requirements in source-acceptance.txt remain acceptance. Historical release numbers resolve by current milestone; explicit future/deferred work stays unscheduled. Shared safety applies to every task even where not repeated: same project across studios, immediate nondestructive switching, common sample/frame clock, operations/undo, authoritative existing project/media/security services. Preserve original sources, metadata, durable actual derived outputs AND recipes; unknown fields/versioned atomic backups/newer-format refusal. Protected blobs/index/temp/cache/backups/diagnostics never plaintext or shared across profiles; no equality oracle, keys/tokens/names leakage or automatic uploads. Private Browsing wording/data policy; video-only audio service stays off; RT never waits on IPC/disk/locks or allocates. Never remove recovery fallbacks or quarantine safety/parity tests.

I04 audits existing shared colour/studio transforms only with E03/E06 prerequisites and affected gate evidence; TextSpec for text, current document operation bridge. T03 covers cross-studio journeys, update/format rollback and soaks in each affected task and QA. G-DATA/G-MIGRATE/G-MEDIA/G-GPU and G-CAPTURE/G-TEXT/G-DOCS require actual scoped owner approval before dependent adoption; no new architecture/security policy or production migration inferred. Keep working implementation active if approval absent and continue independent compatible work.

UI follows docs/spec/ux-guidelines.md and shared components/tokens; SP-2 terminology/gestures/undo, SP-3 nondestructive results, UX-3 no hidden/lost data across Quick/Standard/Pro. Written studio-variant reason plus consistency QA. Every visible change includes current help/COVERAGE and real app-harness screenshots; affected/newly possible journey stage has truthful tutorial. i18n uses existing layer/logical CSS. Screenshots never replace save/reopen, actual exports or hash checks.

Windows/macOS/Linux acceptance: record CI/build/unit/native plus relevant real app evidence for each, explicit tested vs unverified and artifact gates. Linux insecure basic_text/unavailable encryption refuses protected profiles/passwords/API-key storage. Hardware/native/RT/soak/app/GPU checks via planning/hw.ps1, isolated MONTAGE_USER_DATA/MM_DATA under TEMP; no live Stable checkout/data. Broad hardware correctness/CPU fallback; no invented speed or 9/10 claims. Reference comparisons internal with recorded app/fixture/hardware/settings and licences; no installs/accounts/purchases.

Licence-sensitive dependencies, SDKs, AI code AND weights, fonts/media, HRTFs, ARA2/ADM/Dolby, plugins/browser/network/publishing and codec paths require proprietary-distribution evidence in docs/DEPENDENCIES.md; no GPL/AGPL product code without review AND owner agreement, LGPL only dynamic/replaceable under required terms. Incompatible item is DEFERRED: keep interface, record feature/reason/unblock/owner need in DEFERRED-FEATURES and report, continue independent scope. No new deferral asserted by this draft. Codec/encoder/FFmpeg change updates CODEC-LICENSING and notices; defaults/build never switched for licensing without owner. No legal conclusion or financial commitment.

Commit rule: after relevant tests pass, commit each validated checkpoint on develop with "1.8.15 <area>: <Id> ... (<Agent>)"; update STATE before every commit and stopping. Runtime work runs typecheck plus relevant tests; full npm test and npm run build once before final checkpoint (native suite if affected). QA runs complete release gates, never reduced by targeted policy. Quote actual command counts/failures, screenshots, Agent, findings and deferred risks in report; HANDOFF/CHECKLIST and docs:map regenerate/check when source/contracts change. Runner alone publishes/pushes/tags; no release-script edits. Draft author makes no product commit.
'''

def generate():
    manifest, archive = [], []
    for name in SOURCES:
        data = (ROOT / name).read_bytes()
        body = data.decode('utf-8-sig').replace('\r\n', '\n')
        manifest.append({'path': name, 'sha256': hashlib.sha256(data).hexdigest(), 'lines': len(body.splitlines())})
        archive.append('===== ' + name + ' =====\n' + body + '\n')
    write(OUT / 'source-acceptance.txt', '\n'.join(archive))
    write(OUT / 'sources.json', json.dumps(manifest, indent=2) + '\n')
    index = []
    for num, area, model, owns, deps, goal, acceptance in ROWS:
        task_id = 'STAB2-' + area
        filename = '540' + num + '-' + area + '.md'
        header = f'''# Task (DRAFT - refresh and narrow at Lane A activation)

Status: draft
Id: {task_id}
Release: 1.8.15
Lane: A
Model: {model}
Size: small
Owns: {owns}
Must-not-touch: Stable checkout/data, runner/locks/release scripts, unrelated modules, live queues outside activated task
Tests: npm run typecheck; relevant existing test files chosen after reproduction; full npm test and npm run build before final code checkpoint; affected native/hardware checks; complete QA commands where named below
Depends: {deps}
Output: validated checkpoint SHA(s), report with Agent and verbatim evidence
'''
        if num == '037':
            header += 'Kind: release\nVersion: 1.8.15\nExecutor: runner\n'
        text = header + f'''
## Goal and acceptance
{goal}

Concrete acceptance: {acceptance}

## Numbered checkpoints (bounded to 1-3h each)
1. Inspect activation evidence and contracts for this task. Done when exact reproducer/fixture, prior baseline, owned files, current commands, applicable source-line requirements and safety/approval prerequisites are recorded; missing upstream evidence is explicit and no prior verified work is repeated.
2. Execute the smallest compatible correction or the named gate/report. Done when the concrete acceptance above is demonstrated by saved real command/app evidence; absence of a reproduced bug is recorded honestly. Split any additional findings into bounded work before REVIEW/QA; do not add features or infer adoption approval.
3. Verify and hand off. Done when relevant tests/typecheck and required full checks have actual quoted output, platforms are labelled, changed visible behavior has help/tutorial/screenshots, acceptance ledger has dispositions with no dropped criteria, required map/state/report updates are complete, and validated code work is committed under the rule below. Planning/report-only work records why runtime checks are not applicable.
''' + SHARED
        write(OUT / filename, text)
        index.append({'id': task_id, 'file': filename, 'depends': deps, 'model': model})
    write(OUT / 'task-index.json', json.dumps(index, indent=2) + '\n')
    overview = '''# 1.8.15 Stabilization 2 - DRAFT

Agent: Codex
Journey status: planning only. J1-J7 passing/possible/total is not measured here; implementation/gates must report it first. No new journey or feature claimed complete.

## Scope, authority and activation
No new features. Current PLAN override and RELEASE-MAP milestone win over historical 1.6.20/4310-4399 and the stale "1.8.0-1.8.8" shorthand. Harden the actual completed milestones since previous stabilization through Extreme resolution, including Advanced timeline/multicam, pro ingest/conform, captions/takes, linked versions, Audio/Auto Montage, Live pro, Music expansion, immersive, post-production, Advanced AI, Localization, Image design and Export/publishing. Keep explicit future scope (Documents depth onward, Connect/extension future features, encrypted co-editing, speculative engines) outside this release.

Lane B output only. Draft numbers start 540001; Lane A refresh maps implementation tasks to live 5402-5430, REVIEW 5433, QA 5435, prep 5436, runner release 5437. Never promote these drafts automatically. Pending licensing-split +2 renumbering is not applied here: resolve actual milestone/version/free tag at activation before changing task headers, release gates and maps together. Historical moved-to-develop footer does not override current Lane B assignment. No tracked files, queue files or release map edited by this task. Required ignored STATE/report/log are bookkeeping exceptions to draft-only ownership.

14 pre-gate tasks (including separate help/onboarding, i18n, demo and health), 4 gates. No split proposed now: 11 excluding help/i18n/demo support is within the ~15 ceiling, and no real defect volume exists yet. Each category fixes one reproduced issue/missing test in 1-3h checkpoints, not a whole milestone; activation ledger may fan out bounded fixes. If evidence exceeds ~15 implementation tasks, propose safety/recovery and workflow/performance slices using PLAN 5437za...zz routing; Lane A must update map consistently with owner policy, repeat PQ-8/support/full gates for every slice, preserve all unresolved acceptance. No new release is authorized by this draft.

## Evidence and honest limits
Current branch lane-b; git log develop..lane-b returned no commits. Entry dirty tracked file planning/CODEX-TASK.md is unrelated and untouched. Upstream 1.8.0-1.8.14 reports available now are PLAN-draft reports, not completed product QA. Selected reports (Live, Immersive, Export, Extreme resolution) explicitly describe future implementation and missing measurements. Therefore no future regression, performance number, debt eligibility, supported platform or gate approval is invented. Evidence-triage collects all actual release QA/reports/CODEX-LOG/crash diagnostics/feedback/issues, hardware/QB/journeys, TODO/FIXME and docs gaps when activated; private sources absent then are labelled missing. No accounts/installations/purchases or network issue access needed for this planning-only deliverable.

## Requirement routing
Full exact source text is retained in source-acceptance.txt with original-byte SHA-256/line counts in sources.json. Applicable source lines are acceptance, not optional context; task-local concrete acceptance plus binding shared section applies to every checkpoint. At activation, evidence task creates line-level applicability/disposition links for current source versions; historical/future lines remain preserved, never converted into feature approval.

| Source family | Primary tasks/gates |
|---|---|
| PLAN no-features, bug order, source reports, <3 items | 001 first, 002 ledger, 003-010 conditional fixes, 033/035 |
| PQ-8, MT-6 support/major upgrade | 001 and 035; separate bounded majors only with actual support evidence |
| RH-1, DR, S1/S2/S3, PQ-2, T03 | 003, 005/007, 014, 033/035; randomized stabilization crash lab |
| Timeline/captions/variations/conform | 004 plus 003/007/035 |
| Audio/Live/plugin/immersive/post-production RH-2 | 005 plus 003/035; sonnet safety/native/RT |
| AI/Image/colour I04 E03/E06, TextSpec, architecture gates | 006, 014/033/035; no new adoption |
| Publishing/cloud RH-3/CL-5/licensing policy | 001/006/007/013/033/035/036; shared deferral rule |
| Hardware-adaptive, SP-1/UX-9, PQ-9/QB | 008, 014/035; whole-suite references remain internal |
| MT-1..5, debt/flags/flaky, health ratchet | 009, 014/033/035; no speculative quota cleanup |
| SP-2/SP-3, UX-1..12, workspaces, accessibility | 010 plus all UI tasks/014/035 |
| PQ-3 extraction/pseudo-locale/RTL | 011/035 |
| PQ-4/HD-1..5, WJ tutorials, screenshots | 012 plus every visible fix/035 |
| PQ-7 demo/What's new | 013/035/036 |
| WJ J1-J7, MT-7..10/HI/ME, human-build, incident/support docs | 014/035 and preceding affected fixes |
| PQ-5 platform artifacts, downgrade/update, no hand release | 035/036/037 |
| DECISIONS/DIRECTIVE/reorder/cadence preservation | 002/033; current breadth-first map and explicit gates win, no removed feature |

## Readiness check
Reuse specialized engines and existing security/project/media/job/operation/clock interfaces. No engine/store/renderer/security policy replacement in stabilization. I04 verifies shared studio colour integration with E03/E06 evidence, tolerances and CPU fallback; no unapproved replacement. T03 cross-studio reopen/journeys, update/format rollback and soaks are explicit. G-DATA/G-MIGRATE/G-MEDIA/G-GPU plus capture/text/document gates require scoped recorded approval before mutation; estimates/flags do not approve migration. Extreme resolution remains offline/proxy with checked arithmetic/RAM/VRAM/disk preflight and existing go/no-go, not real-time 32K. Extension points and new constraints must be recorded with evidence in readiness register by Lane A if found; no out-of-ownership register changed here.

## Licensing and deferrals
Audit code, SDK/model weights/data/fonts/media and codecs separately under proprietary distribution policy. High-risk paths include ARA2/Link, Dolby/HRTF/ADM, AI weights, FFmpeg, fonts and publishing/vendor SDKs. No library or legal conclusion selected here. Incompatible feature stays DEFERRED with interface plus register reason/unblock/owner decision, never silently removed. Existing defaults unchanged pending owner decision. No purchase/account/service installation or blanket licensing approval.

## Draft inventory
'''
    for task in index:
        overview += f"- [{task['file']}]({task['file']}) - {task['model']}; depends {task['depends']}\n"
    write(OUT / '00-overview.md', overview)

def validate():
    index = json.loads((OUT / 'task-index.json').read_text())
    ids = {x['id'] for x in index}
    errors, graph = [], {}
    for row in index:
        body = (OUT / row['file']).read_text(encoding='utf-8')
        for header in ['Status: draft', 'Id:', 'Release:', 'Lane:', 'Model:', 'Size:', 'Owns:', 'Must-not-touch:', 'Tests:', 'Depends:', 'Output:', 'Commit rule:']:
            if header not in body: errors.append(row['file'] + ': missing ' + header)
        for n in range(1,4):
            if not re.search(r'^'+str(n)+r'\. .*Done when', body, re.M): errors.append(row['file'] + ': checkpoint ' + str(n))
        deps = [x.strip() for x in row['depends'].split(',') if not x.startswith('external:')]
        graph[row['id']] = deps
        errors += [row['id'] + ': unknown dependency ' + x for x in deps if x not in ids]
    def visit(name, stack):
        if name in stack: raise ValueError('dependency cycle ' + name)
        for dep in graph.get(name, []): visit(dep, stack + [name])
    for name in ids: visit(name, [])
    source_rows = json.loads((OUT / 'sources.json').read_text())
    archive = (OUT / 'source-acceptance.txt').read_text(encoding='utf-8')
    for src in source_rows:
        data = (ROOT / src['path']).read_bytes()
        if hashlib.sha256(data).hexdigest() != src['sha256']: errors.append('source changed: ' + src['path'])
        if data.decode('utf-8-sig').replace('\r\n','\n') not in archive: errors.append('source body missing: ' + src['path'])
    tracked = subprocess.check_output(['git','ls-files','--','planning/roadmap/drafts/1.8.15','planning/reports/PLAN-draft-1.8.15.md','planning/CODEX-TASK-B.md','planning/CODEX-LOG-B.md'], text=True)
    if tracked.strip(): errors.append('output overlaps tracked files: ' + tracked)
    text = f'Task drafts checked: {len(index)}\nPre-gate tasks: 14; review/QA/prep/runner gates: 4\nHeaders, 3 concrete checkpoints, commit rules: checked\nDependencies: resolved, no cycles\nSource hashes and full bodies checked: {len(source_rows)}\nTracked output files: {len(tracked.splitlines())}\nValidation errors: {len(errors)}\n' + '\n'.join(errors)
    write(OUT / 'validation.txt', text)
    print(text)
    if errors: raise SystemExit(1)

if __name__ == '__main__':
    import sys
    if '--validate' not in sys.argv: generate()
    validate()
