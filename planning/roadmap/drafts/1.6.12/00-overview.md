# 1.6.12 draft: mastering and Combined
Agent: codex
Status: DRAFT; planning only, not runnable queue files and not implementation evidence.

Codex decision: preserve the full milestone as bounded candidate tasks rather than mutate queues or assign new versions from Lane B. This is substantially larger than the 6-8-feature release target. Lane A must reconcile/split the candidate sequence at activation using the approved milestone and cadence rules before promotion. No extra release, task group, engine or migration is authorized by this draft. Published versions and current queues are untouched.

The serial Depends chain is conservative; the first task is PQ-8. Lane A may relax independent dependencies after auditing current code. Size small denotes each bounded checkpoint; scope that exceeds 1-3h must split before review/QA. Ownership is an explicit candidate module ceiling to narrow to actual symbols at activation, never permission for a broad refactor. Sonnet covers native/protocol/recording/security/migration/release risks; haiku covers bounded pure/UI/docs work. Review is before QA, then prep, then runner release.

Read source-acceptance.txt: it contains full original approved source documents and every K7 line, not paraphrased summaries. Current PLAN and RELEASE-MAP milestone routing supersede obsolete versions/queue filenames and commit wording. K7's full-test-twice and real preview/export pixel comparison remain required. Future object authoring, binaural/ADM/calibration, licensed Dolby, GPU compositor, cloud processing and new text engines stay deferred/gated. No automatic migration gate approval.

Readiness: existing two-engine architecture, shared timing/analysis/operations and current project model remain authoritative. Combined mix step2 needs recorded rendering migration authorization and parity/fallback evidence, not a new renderer. PQ-2 is a blocker before Combined data changes. I04 shared-colour implementation waits for E03/E06 and the colour milestone; do not create it here. T03 journeys/rollback/soaks belongs in QA. Separate G-DATA/G-MIGRATE/G-MEDIA/G-GPU approvals apply only where actual production adoption is proposed.

Current baseline reviewed: docs/MAP.md names shared music model, main audioService/render and renderer/preview with separate native module. docs/FLAGS.md says musicStudio currently true; do not describe an off-default flag or rely on it alone to hide unfinished controls. docs/DEBT.md D-003 is relevant bounded UI cycle work; D-005 is a protected-path constraint, not proof of a leak. Existing DAW traceability has historical numeric assignments; Lane A must refresh them using this milestone and prior release evidence. Planned files never prove implementation.

Maintenance: dependency/support work, D-003 cleanup, flag/recovery-path audit and UI migration supply proportionate debt work; skip unjustified extraction with evidence, never refactor to fill quota. UX/HD/PQ tasks remain explicit. QA repeats full regression suites, restore/crash drills and real platform artifact checks; benchmark availability must be honest, no installs or purchases.

## Candidate sequence
| Number | Id | Model | Scope |
|---|---|---|---|
| 3601 | PQ8-refresh | sonnet | Dependency refresh within majors; dated Electron Node JUCE FFmpeg support/advisory audit; separate major upgrade plans |
| 3602 | F-contract-audit | sonnet | Audit current code CHECKLIST prior DAW report/ADR and all source ledger lines; bind requirements and symbols to tasks |
| 3603 | F-pq2-readiness | sonnet | Verify PQ-2 atomic backed-up formats unknown fields newer refusal encrypted rotation restore-copy |
| 3604 | F-meter-core | sonnet | LUFS true-peak oversampling peak RMS phase/correlation DSP with declared standard tolerances |
| 3605 | F-master-ui | haiku | Mastering chain order bypass gain staging monitor levels reference A/B and loudness matching |
| 3606 | F-dither-src | sonnet | Licensed deterministic SRC final-stage dither sample-rate bit-depth mono/stereo control |
| 3607 | F-formats | sonnet | WAV FLAC AIFF MP3 metadata via existing jobs; codec inventory/notices updated without export-default switch |
| 3608 | F-stems-midi | sonnet | Track stems MIDI and multi-format batch variants via existing queue |
| 3609 | F-strip-core | sonnet | MX-6 parametric EQ analyser compressor gate/expander meaningful mid/side and sidechain |
| 3610 | F-strip-finish | sonnet | MX-6 de-esser saturation unified strip panel presets mid/side where meaningful |
| 3611 | F-multiband | sonnet | MX-7 three-to-five-band mastering compressor; linear phase if measured feasible; latency reported |
| 3612 | F-snapshots | haiku | MX-8 named save recall instant A/B project snapshots with parameter diff and undo |
| 3613 | F-targets | haiku | MX-9 Spotify YouTube Apple Music podcast EBU R128 ATSC A/85 dated primary-source presets and predicted normalization |
| 3614 | F-reference-match | sonnet | MS-5 spectrum loudness stereo-width comparison and suggested EQ/loudness moves with preview/undo |
| 3615 | F-dme | sonnet | MX-10 dialogue/music/effects roles automatic Combined mapping with correction and DME stems |
| 3616 | F-surround-pan | sonnet | 2D ear-level and 3D height speaker panner automation; master any registered layout |
| 3617 | F-monitoring | sonnet | Speaker map trim delay bass management documented downmix/upmix preserving originals |
| 3618 | F-multichannel | sonnet | WAV RF64 masks plus layout metadata codec ceilings; reserve objects beds positional automation only |
| 3619 | F-combined-model | sonnet | Optional music/video sections one project; revision/assets identity metadata undo autosave preserved; explicit live/cached/frozen links |
| 3620 | F-combined-actions | haiku | Add video to this music project; Create synchronized music video; Attach or create Music Studio session for this video; Use this song in Montage; Open associated music arrangement |
| 3621 | F-send-to | haiku | CX-5 context-menu song to Video clip audio to Music using document/link model; live vs copy shown; future studios extension points |
| 3622 | F-transport | sonnet | Service clock master Combined latency compensated rational frames samples ticks tempo offsets drift correction |
| 3623 | F-combined-mix | sonnet | ARCH-6 step2 service Combined preview/export mix behind flag with old fallback and FFmpeg video retained |
| 3624 | F-record-video | sonnet | Video monitoring scrub while recording; workspace switch detach never discards takes plugin state or exports |
| 3625 | F-cache-freeze | sonnet | Visible live/cached/frozen status automatic invalidation explicit sync publish relink portability; actual output plus recipe retained |
| 3626 | F-analysis | sonnet | NF-6 local key/chord/tempo shared content-hash plus analyser-version profile cache confidence corrections |
| 3627 | F-beats | haiku | ARCH-2 beat onset downbeat/bar analysis ticks overlays musical snap manual correction |
| 3628 | F-cut-beat | haiku | K7 complete fit scene/clip/panel/transition to every Nth beat 1/2/4/bar strength/tolerance one undo plus guided creation |
| 3629 | F-anchor | haiku | Explicit musical/absolute clip retiming on tempo/arrangement change with validated preview and undo |
| 3630 | F-modulation | haiku | Time-indexed audio envelopes/MIDI drive panel scale opacity position colour effects and multiple panels through shared automation |
| 3631 | F-lyrics | haiku | Lyric event timing manual corrections validated proposed edits; common clock existing text/TextSpec no new text engine |
| 3632 | F-workspace | haiku | Combined Production preset independent timeline zoom snap selection undo scopes clear transport and focus; existing multi-monitor docking |
| 3633 | F-transpose | sonnet | ST-5 whole song/section MIDI transpose optional existing licensed audio pitch shift nondestructive one undo |
| 3634 | F-loop-download | sonnet | MU-4 optional drums bass keys textures FX packs size licence digest jobs bounded retries no startup download |
| 3635 | F-loop-browser | haiku | MU-4 tempo/key tags audition drag loops to arrange existing stretch project tempo; reuse sample browser |
| 3636 | F-exchange | sonnet | MU-9 labelled stems MIDI manifest tempo key markers names export/import; no proprietary claims |
| 3637 | F-catalogue | haiku | UX-2 UX-12 shared controls tokens timeline Inspector panels dev catalogue icons type spacing motion accents changed-file ratchet |
| 3638 | F-ui-migrate | haiku | UX-6 migrate existing Music controls to shared components bounded panels preserving gestures shortcuts undo |
| 3639 | F-levels | haiku | UX-3 per-profile/studio Quick Standard Pro; modified Pro settings visible in Quick all commands searchable |
| 3640 | F-activity | haiku | UX-8 existing job queue unified progress priority history errors privacy notifications; pause/resume/cancel only where supported |
| 3641 | F-accessibility | haiku | UX-10 Music timeline piano roll waveform mixer keyboard editing and list/table alternatives |
| 3642 | F-budgets | haiku | UX-9 measured 200-track mixer 2000-clip input feedback scroll/zoom reference and low-end budgets |
| 3643 | F-debt | haiku | D-003 measure one relevant UI cycle bounded contract extraction only with demonstrated benefit |
| 3644 | F-flags | haiku | MT-3 new Combined flags retirement and recovery paths audit; relevant debt and flaky followups |
| 3680 | F-welcome | haiku | PQ-4 skippable welcome Music Video Combined presets complexity choice Help Welcome replay |
| 3681 | F-help | haiku | HD-3 local Markdown offline searchable Help menu F1 contextual question links i18n |
| 3682 | F-demo | haiku | PQ-7 small licence-clean generated Combined demo workflow copies from Welcome and Whats new |
| 3683 | F-whats-new-i18n | haiku | Dismissible update notes Help replay PQ-3 touched strings plurals locale formats logical CSS |
| 3684 | F-tutorials | haiku | HD-1/2 feature help what/how/shortcuts/limits/troubleshooting J1stage5 J3 and DAW3/4/6/7 tutorials actual screenshots |
| 3685 | F-benchmark | haiku | Full Music benchmark vs installed Reaper and Ableton only if installed; versions real fixtures metrics gaps internal |
| 3696 | REVIEW-1.6.12 | sonnet | Review all release diffs since previous tag haiku tasks security migration DSP parity source preservation and help |
| 3697 | QA-1.6.12 | sonnet | DAW section7 and 0D all applicable journeys J1stage5 J3 PQ2 RH1 restore/crash S1/S2/S3 realistic protected hidden decoy fixtures UX plugin isolation AV parity |
| 3698 | prep-1.6.12 | sonnet | Require latest QA done; exact version release notes HANDOFF CHECKLIST codec/help/support artifacts |
| 3699 | R-release-1.6.12 | sonnet | Runner-only automatic release after QA/prep; Kind release Version 1.6.12 |
