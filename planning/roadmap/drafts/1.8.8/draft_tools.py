from pathlib import Path
import hashlib, json, re

ROOT = Path(__file__).resolve().parent
ROAD = ROOT.parents[1]
SOURCES = '''ADDENDUM-CREATOR-JOURNEYS-2026-11-06.txt
ADDENDUM-HARDWARE-ADAPTIVE-2026-11-04.txt
ADDENDUM-HELP-AND-CODECS-2026-11-06.txt
ADDENDUM-IMMERSIVE-AUDIO-2026-11-04.txt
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
ARCHITECTURE-READINESS.md
ARCHITECTURE-PROGRAMME.md
RELEASE-MAP.md
DECISION-2026-11-06-licensing-split.md'''.splitlines()

# ID | model | prerequisites by row number | bounded ownership | concrete scope and acceptance
ROWS = '''PQ8-refresh|sonnet||package.json, package-lock.json, native dependency pins, docs/DEPENDENCIES.md, docs/CODEC-LICENSING.md|Refresh dependencies within current majors FIRST. Date-check official Electron/Node/JUCE/FFmpeg support/advisories, record changed licences/notices. Done when full test/typecheck/build and affected native suites pass, npm audit --omit=dev and reachable critical/high assessment are attached. Near-EOL major upgrades get separate bounded tasks, never automatic major upgrades in QA.
IMM-foundation-audit|sonnet|1|docs/spec/immersive-audio-readiness.md, docs/spec/2026-11-05-limits-register.md|Audit current implementation and earlier music QA: layouts, VST3 bus negotiation/fallback, surround 2D/3D panner/automation, master layouts, per-channel meters/solo/mute, monitor mapping/trim/delay/bass management, downmix/upmix and multichannel export. Done when every source criterion maps to current symbols/tests/reports or exact missing behavior. Verify 11.1 extra speaker positions, device/plugin/codec/channel-mask limits, CoreAudio and Windows shared/exclusive/ASIO semantics. Do not rebuild prior work.
IMM-foundation-gaps|sonnet|2|src/shared/music/channelLayout.ts, src/shared/audioGraph.ts, src/shared/audioProtocol.ts, native/audio-service/src/, music mixer/monitor UI, test/, docs/|Implement only audit-proven gaps, one 1-3h checkpoint per behavior. Reuse current mixer, layout-sized buses and documented routing. Done when channel-identity/impulse, LFE/downmix coefficient, plugin fallback/no silent channel loss, monitoring and native/offline parity tests pass and real surround project saves/reopens. Split additional gap tasks BEFORE objects/review if needed; never treat this catch-up task as blanket completion.
IMM-object-model|sonnet|3|src/shared/music/model.ts, src/shared/music/commands.ts, shared automation contracts, test/, docs/spec/|Extend optional existing music data with stable object/bed/source ids, coordinates/units/ranges and common-clock positional automation. Keep objects/beds separate from speaker/discrete layouts, reuse commands and undo. Done when create/edit/delete undo, finite/range/reference validation, versioned save/reopen, old project preservation, unknown fields/newer-format refusal, interrupted write and backup restore tests pass. No new store or inferred migration gate.
IMM-object-dsp|sonnet|4|native/audio-service/src/, native/audio-service/test/, src/shared/audioGraph.ts, src/shared/audioProtocol.ts, test/native/, docs/spec/|Render objects to verified speaker positions through existing graph. Precompute off callback, account for latency/gain/LFE policy and layout change. Done when known-direction impulses/energy, position interpolation, block-boundary automation/seek/loop, channel ordering, overload behavior and offline/live diff tolerances pass. Prove no callback allocation/IPC/disk/locks and no new process/engine.
IMM-object-ui|haiku|5|src/renderer/src/ music panner/Inspector components, shared command registry, test/, docs/help/music/, docs/help/tutorials/|Expose functional bed/object authoring, 3D panner, numeric/keyboard list alternative and automation with shared components and one-action undo. Done when harness creates/moves/automates object, undo/redo and save-close-reopen retain ids/coordinates/time, keyboard/focus and screen-reader labels work; actual inspected screenshots/current help/tutorial ship. Never label this certified Atmos. UI-only; protocol/security changes split to Sonnet.
IMM-HRTF-licences|haiku|2|docs/spec/binaural-dataset-review.md, docs/DEPENDENCIES.md, planning/roadmap/DEFERRED-FEATURES.md|Compare generic HRTF datasets AND loader/convolution code using official terms at execution. Check redistribution, proprietary/commercial use, attribution, modifications, formats/rates separately for code and data. Done when dated official evidence/version/hash/notices exist for chosen candidate. No suitable candidate means adapter retained, controls hidden, feature/reason/unblock/owner decision recorded under deferral rule; no purchase or legal conclusion.
IMM-binaural-dsp|sonnet|5,7|native/audio-service/src/, native/audio-service/test/, src/shared/audioProtocol.ts, src/shared/audioGraph.ts, test/native/, docs/|Add licence-cleared generic HRTF bed/object headphone monitoring in existing monitor path; bounded convolution/interpolation/resampling/tails with setup off RT. Done when directional impulse goldens, finite output/headroom, latency/tail/sample-rate and monitor-bypass tests pass; master/export stays unchanged. Measure CPU/RAM/xruns, CPU path required. Stereo loads zero spatial modules/datasets.
IMM-binaural-ui|haiku|6,8|src/renderer/src/ music monitoring components, shared command registry, test/, docs/help/music/, docs/help/tutorials/|Expose headphone/speaker monitor choice with generic HRTF limits, actual device capabilities and correct project/profile/device scope. Done when harness switching never changes master data, reopen/profile switch preserve correct scope, unavailable device/data messages are real; pseudo-locale/accessibility and inspected help/screenshots pass. No personalized-hearing or certified-renderer claim.
IMM-ADM-contract|sonnet|4|docs/spec/adm-bwf-interchange.md, docs/DEPENDENCIES.md, docs/spec/2026-11-05-limits-register.md, planning/roadmap/DEFERRED-FEATURES.md|Define supported open ADM BWF subset and replaceable parser/writer adapters; verify official spec and library licences. Map object/bed/channel/UID/timebase, preserve/report unsupported metadata. Distinguish limited WAVE masks from arbitrary height metadata; verify RF64/W64 and >4GB support. Done when hashed licence-clean fixtures have canonical metadata/PCM expectations and explicit untrusted-input resource limits. Blocked library follows deferral rule, never silently drops ADM scope.
IMM-ADM-import|sonnet|10|src/main/ media import services, src/shared/music/ import operations, test/, docs/help/music/|Import real ADM BWF using authorized media access/jobs; preserve original bytes/BWF/iXML and unsupported metadata. XML/chunks are hostile: no external entity/network, bound nesting/size/counts, validate ids/references/offsets/overflow/timing and file access. Done when valid fixture exact hashes/channels/object times pass, hostile/truncated/oversized fixtures fail safely, protected scans find no plaintext temp/cache/logs, cancellation/reopen retain sources and actual harness/help evidence ships.
IMM-ADM-export|sonnet|11|src/main/ audio export jobs, native/audio-service/ offline renderer, test/, docs/CODEC-LICENSING.md, src/shared/notices.ts, docs/help/music/|Export actual bed/object PCM with supported ADM via current jobs/preflight, correct large-file container and explicit channel/codec ceilings. Preserve original/recipe AND output. Done when import-export-reimport compares channel order, audio hashes or declared numeric tolerance, trajectories/timebase/metadata; >4GB boundary, disk-full/cancel/crash atomicity and protected-destination tests pass. Validate with independent licence-clean reader when available, otherwise interoperability remains unverified. Monitoring never contaminates master; no Dolby delivery claim.
IMM-calibration-model|sonnet|3|src/shared/music/ monitoring settings, native/audio-service/src/ monitoring path, test/, docs/spec/, docs/help/music/|Reuse existing speaker trim/delay/bass management, add only missing calibration profiles keyed to device/layout/rate. Bounded finite gains/delays with bypass/reset stay monitor-only. Done when per-speaker impulses verify mapping/gain/delay/latency, stale profile refuses automatic application, master/export null tests and encrypted profile-isolated atomic save/reopen pass.
IMM-calibration-ui|haiku|13|src/renderer/src/ music monitoring components, test/, docs/help/music/, docs/help/tutorials/|Offer speaker identify/map and manual level/delay tools. Explicit safe level/routing confirmation before test signal, Stop always available. Distinguish manual values from measurements. Done when harness edit/reset/undo/reopen retains speaker scope without master changes, cancel stops output, keyboard/list alternative/pseudo-locale/DPI and real help/tutorial screenshots pass. Do not change signal safety/protocol under Haiku; split to Sonnet.
IMM-room-measurement|sonnet|14|src/shared/audioProtocol.ts, src/main/ audio device integration, native/audio-service/src/, native/audio-service/test/, test/, docs/help/music/|Evaluate feasible room measurement through current capture/monitor engine only; explicit input/output/level consent and bounded sweep/Stop, never silently record/monitor. Done when synthetic known delay/gain recovers stated tolerance, cancel/device-loss/feedback-risk/lock/quit stops signal and preserves recoverable data, protected measurements encrypted. Real hardware measured or explicitly unverified; unavailable hardware leaves manual calibration usable, measurement hidden with honest reason. No unmeasured automated EQ/accuracy claim.
IMM-debt-flags|sonnet|5,8,12,15|docs/DEBT.md, docs/FLAGS.md, already-touched shared audio validators, test/|Reassess D-001/D-007 only in touched validators, choose bounded complexity reduction with unchanged validation/error ordering tests or evidence-based no-op. Register temporary spatial flags owner/purpose/retirement; remove only fulfilled ones. Done when before/after health and boundary evidence exists, every flag has disable/read/export-safe behavior, no blanket exclusions and no recovery fallback removal.
IMM-help-i18n-demo|haiku|6,9,12,14,15|docs/help/music/, docs/help/tutorials/, docs/help/COVERAGE.md, i18n catalogues, demo fixtures/manifest, test/|Consolidate feature help/offline F1/context/search, onboarding, What is new, touched string extraction/logical CSS and pseudo-locale. Ship licence-clean immersive demo opened as copy. Done when help coverage/links pass, real demo author-pan-monitor-ADM-calibrate-save-reopen hashes pass on supported paths, stage tutorials use actual fixtures/screenshots and long text does not clip or hide modified Pro data in Quick. Per-feature help ships earlier, never waits for consolidation.
IMM-bench-journeys|sonnet|16,17|scripts/bench/, docs/benchmarks/, docs/journeys/, planning/app/checks/ immersive checks, package.json, test/|Run T03 immersive mix/delivery and all previously possible journeys, save-close-reopen hashes and update/rollback/soaks. Measure stereo idle vs spatial CPU/RAM/latency/xruns, 200-track interaction and actual device/plugin limits; compare latest same-studio results with version/settings/fixture hashes/workarounds. Done when runnable npm scripts and actual J1 stage3/8/J4 stage5/7 evidence exist, no previous passing stage regresses, stereo has no spatial load/video-only no audio service; hardware/platform gaps honest, no fabricated reference scores or installs/accounts.'''

COMMON = '''## Binding acceptance and execution
Read 00-overview.md and source-acceptance.txt: every applicable source requirement line is acceptance; current milestone overrides historical numbers. Reuse prior verified work. Read docs/MAP.md, touched module README and timing/lifecycle/security/project/media contracts before code; narrow Owns to exact files. Split any scope exceeding 1-3h checkpoints before review/QA without dropping acceptance.

One project/current mixer/graph/common sample-frame clock, shared automation/commands/undo/jobs/docking/Inspector/components/tokens. Keep discrete PCM, speaker layouts, beds/objects, monitoring and licensed Dolby distinct. Model has no arbitrary speaker maximum; device/plugin/file/CPU limits are measured and registered. Stereo buses stay stereo with zero spatial load; video-only never starts audio service. No RT allocation/IPC/disk/locks; resource setup off callback. Switching workspace/profile, lock, device loss, active recording/export preserve state and recoverability.

Sources never modified; retain metadata, actual derived outputs AND source-hash/version/parameter/licence recipes, safe Compare/Revert/Relink/Recreate and storage visibility where applicable. Protected audio/state/IR/calibration/temp/backups never plaintext on disk or shared caches; no keys in service/logs, hidden/decoy/two-profile isolation tested; Private Browsing leaves no identifying backups. No network/upload introduced. Persist version/writer version, preserve unknown fields where possible, backup/verify/atomic swap, refuse newer files safely; preserve pre-migration backup retention and actual restore. No G-DATA/G-MIGRATE/G-MEDIA/G-GPU or engine gate auto-approval; absent owner gate keep existing path and continue independent work.

Every visible feature ships current docs/help usage/shortcuts/limits/troubleshooting, COVERAGE, offline F1/context/search, real inspected harness screenshots and truthful tutorial for newly possible J1 mixing/mastering/export or J4 sound-mix/delivery subflow. Shared gestures/undo/shortcuts, keyboard and accessible list/numeric alternatives, screen-reader/focus/contrast/reduced-motion, i18n/plurals/locale formatting/logical CSS; studio variant needs written reason. Quick/Standard/Pro preserve content and reveal modified data. Immediate nondestructive workspace switching preserves tracks/objects/automation/plugins/recordings/exports, saved layouts and synchronized timelines.

Windows/macOS/Linux acceptance: actual tests/CI/native/build/launch/artifacts and relevant hardware/harness; label unverified gaps. Linux insecure basic_text keyring fails closed for protected credentials/profiles, macOS Keychain scope preserved. No installs/accounts/purchase/signature or legal conclusions. Official terms checked for code AND data: no GPL/AGPL product bundle without licensing review AND owner agreement; LGPL only dynamic/replaceable with terms; DEPENDENCIES and notices current. Dolby branding/certified renderer/consumer delivery only licensed and verified; otherwise keep adapter, hide unavailable controls, record DEFERRED-FEATURES feature/reason/unblock/owner decision and report. Same deferral rule for HRTF/ADM libraries. Codec/encoder/FFmpeg changes update CODEC-LICENSING/notices; no default/build switch for licensing without owner.

Run typecheck and exact relevant tests; full npm test/build before final task commit, affected native build/test/RT suites. Regenerate/check docs:map after source/contracts. Native/RT/app/GPU via planning/hw.ps1 lock wrapper in isolated TEMP MONTAGE_USER_DATA/MM_DATA, never concurrent heavy measurements. Never quarantine security/encryption/integrity/recovery/recording/parity tests. Only written new architecture/security design needs senior-engineer review; end-stage QA gets qa-engineer with actual outputs, never both for same step. Sonnet for native/RT/protocol/plugin/security/migration/recording/release and REVIEW/QA. Haiku UI tasks split discovered security/protocol behavior into Sonnet work.

Commit rule: after relevant tests pass commit each validated checkpoint on develop as "<release> <area>: <Id> ... (<Agent>)"; update STATE before each commit and stopping, HANDOFF/CHECKLIST for completed stages. Quote real outputs/counts/failures/screenshots, accepted findings/deferred risks and Agent in report. Runner alone promotes queues/merges lane B/releases/pushes/tags; never edit stable checkout/data or runner controls.
'''

def generate():
    ledger, blocks = [], []
    paths = [ROAD / name for name in SOURCES] + [ROAD.parent / 'queue/5120-PLAN-1.8.8.md']
    for p in paths:
        b = p.read_bytes()
        ledger.append(dict(source=p.relative_to(ROAD.parent.parent).as_posix(), sha256=hashlib.sha256(b).hexdigest(), lines=len(b.decode('utf-8-sig').splitlines())))
        blocks.append('\n===== ' + p.name + ' =====\n' + b.decode('utf-8-sig').replace('\r\n', '\n'))
    (ROOT / 'source-acceptance.txt').write_text('Verbatim acceptance sources. Applicability/precedence: 00-overview.md.\n' + ''.join(blocks), encoding='utf-8')
    (ROOT / 'source-ledger.json').write_text(json.dumps(ledger, indent=2)+'\n', encoding='utf-8')
    rows = [line.split('|') for line in ROWS.splitlines()]
    for n, (ident, model, deps, owns, scope) in enumerate(rows, 1):
        dependencies = ', '.join(rows[int(d)-1][0] for d in deps.split(',') if d) or 'Music expansion release QA done (refresh actual id/version at activation)'
        body = header(ident, model, owns, dependencies) + f'''## Goal and journey
{scope}

J1 mix/master/export and J4 sound-mix/delivery. Infrastructure preserves these stages and all existing journeys; component checks do not establish complete stage passes.

## Numbered checkpoints
1. Audit current symbols/contracts, prior evidence, source lines and bounded gap. Done when exact owned files/test commands/fixture tolerances/licence/platform dependencies are recorded and verified work reused.
2. Implement only stated slice, or evidence-based audit/no-op/deferral. {scope}
3. Verify and document. Done when relevant checks/typecheck and final full suite/build output are quoted, affected native/RT and stated real harness evidence is complete, help/tutorial/screenshots/map current, STATE updated and validated work committed. Unrun mandatory checks mean partial/blocked, never fabricated pass.

''' + COMMON
        (ROOT / f'{512000+n}-{ident}.md').write_text(body, encoding='utf-8')
    gates = [
        (512053, 'REVIEW-1.8.8', rows[-1][0], 'docs/, bounded fixes in audited feature files, test/', 'Review every commit since previous release against source acceptance, all Haiku work and task criteria. Security/protected parsing, migration/recovery, RT safety, metadata loss, offline/live parity, licence and stereo costs first. Fix small findings; larger bounded tasks before QA. Done when exact SHA range/ranked findings recorded with no critical/high open.'),
        (512055, 'QA-1.8.8', 'REVIEW-1.8.8', 'docs/, test/, planning/app/checks/ immersive checks, bounded audited fixes', 'Run full typecheck/npm test/build/build:native/test:native, npm run audit:release, npm audit --omit=dev, npm run bench:budgets, npm run health:check and npm run journeys. Refresh actual commands at activation; missing gate tooling gets bounded tasks, never skipped. RH-1 actual rolling AND premigration backup restores, migration rerun and all used workspace hash comparisons; fixed-seed crash/power-loss drills at save/autosave/migration/record/render/backup; protected/hidden/decoy/large/incomplete-recording fixtures, newer-version refusal/30-day premigration retention/downgrade/update rollback. ADM hostile XML/chunks, roundtrip/>4GB/disk-full/cancel; object automation/seek, monitor vs master parity, stereo lazy load, calibration stop/device loss, protected plaintext scans. Real harness narrow/maximized/detached, 100/150/200% DPI, two profiles, old projects, pseudo-locale, keyboard/screen-reader/UX consistency/help coverage. Benchmarks and previous passing journeys cannot regress; newly possible stages pass. Windows full gate, Linux/macOS CI unit/native/build/launch smoke and actual artifacts; platform critical/high blocks its upload, shared defect all platforms. Unavailable physical speakers/mics explicitly untested. Record fail-then-pass in FLAKY; qa-engineer end-stage review actual evidence. Done when no critical/high remains, required commands pass and honest hardware limitations; unrun required commands => partial/blocked.'),
        (512056, 'prep-1.8.8', 'QA-1.8.8', 'package.json, package-lock.json, docs/, release metadata excluding runner scripts', 'Require latest QA Result done with no critical/high and unchanged final SHA, otherwise fix/rerun QA. Check unpublished version/tag/draft collision and activation renumbering, licences/notices/codec register, notes with What is new to try, platform artifacts/support/beta/unsigned macOS truth and recovery/downgrade instructions. Done when reviewable manifest/notes match validated SHA/runner inputs, no stable install/manual publish.'),
        (512057, 'R-release-1.8.8', 'prep-1.8.8', 'planning/reports/R-release-1.8.8.md', 'Runner alone runs release-auto.ps1 -Version <activated version> after latest QA done and prep verified. Do not run/edit runner from draft. Afterward copy release-result.md to report; verify actual three-platform artifacts/update metadata without claiming absent files. Done when runner evidence proves gated release/artifacts; failure remains partial/blocked, no manual publish/push/tag.')]
    for n, ident, dep, owns, goal in gates:
        body = header(ident, 'sonnet', owns, dep, size='medium')
        if ident.startswith('R-release'): body += 'Kind: release\nVersion: 1.8.8\n\n'
        body += '## Numbered checkpoints\n1. Refresh dependencies/version/ownership. Done when actual preceding report/SHA, source criteria and exact commands/fixtures are recorded.\n2. '+goal+'\n3. Record evidence. Done when STATE/report/log and stage HANDOFF/CHECKLIST are current, actual outputs/screenshots/findings quoted and validated changes committed; runner task records runner output rather than inventing a product commit.\n\n'+COMMON
        (ROOT / f'{n}-{ident}.md').write_text(body, encoding='utf-8')
    print(f'Generated {len(rows)+len(gates)} tasks; preserved {len(ledger)} source files.')

def header(ident, model, owns, dep, size='small'):
    return f'''# Task (DRAFT - activation refresh required)

Status: draft
Id: {ident}
Release: 1.8.8 (Immersive audio; provisional numbering)
Lane: A
Model: {model}
Size: {size}
Owns: {owns}
Must-not-touch: stable checkout/data, runner scripts, unrelated modules, queues outside activated task, production migration without recorded owner gate
Tests: npm run typecheck; exact targeted tests selected at checkpoint 1; npm test; npm run build; affected native/RT/harness checks via planning/hw.ps1; npm run docs:map:check after source/contracts
Depends: {dep}
Output: validated SHA(s), exact command evidence, planning/reports/{ident}.md

'''

def validate():
    tasks = sorted(p for p in ROOT.glob('*.md') if p.name != '00-overview.md')
    ids, deps = {}, {}
    for p in tasks:
        t=p.read_text(encoding='utf-8')
        for key in ['Status','Id','Release','Lane','Model','Size','Owns','Must-not-touch','Tests','Depends','Output']:
            assert re.search(r'^'+key+r': .+', t, re.M), (p.name,key)
        ident=re.search(r'^Id: (.+)',t,re.M)[1]
        assert ident not in ids, ident
        ids[ident]=p
        deps[ident]=re.search(r'^Depends: (.+)',t,re.M)[1].split(', ')
        for n in (1,2,3): assert re.search(r'^'+str(n)+r'\. .*Done when',t,re.M|re.I), (p.name,n)
        assert 'Commit rule:' in t and 'source-acceptance.txt' in t
    visited, active=set(),set()
    def visit(k):
        assert k not in active, ('cycle',k)
        if k in visited:return
        active.add(k)
        for d in deps[k]:
            if d.startswith('Music expansion'):continue
            assert d in ids, (k,d)
            visit(d)
        active.remove(k);visited.add(k)
    for k in ids:visit(k)
    ledger=json.loads((ROOT/'source-ledger.json').read_text(encoding='utf-8'))
    preserved=(ROOT/'source-acceptance.txt').read_text(encoding='utf-8')
    for entry in ledger:
        b=(ROAD.parent.parent / entry['source']).read_bytes()
        assert hashlib.sha256(b).hexdigest()==entry['sha256'],entry['source']
        assert b.decode('utf-8-sig').replace('\r\n', '\n') in preserved,entry['source']
    print(f'Task headers/checkpoints/commit rules: {len(tasks)}/{len(tasks)} PASS')
    print(f'Dependencies: {len(visited)} unique ids; no missing internal dependencies or cycles PASS')
    print(f'Source hashes and verbatim preservation: {len(ledger)}/{len(ledger)} PASS')

if __name__=='__main__':
    import sys
    if '--generate' in sys.argv:generate()
    else:validate()
