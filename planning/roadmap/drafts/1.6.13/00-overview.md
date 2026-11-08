# 1.6.13 AI foundation draft
Agent: codex
Status: DRAFT only; no implementation or gate approval claimed.

Journey status: no app journey run for this planning task. J6 table read targeted; J1 music/J2-J3 planning/J4 scene-search-ingest/J5 discovery improve only where current stages really exist.

Codex decision: preserve all milestone acceptance as candidate tasks, never edit queues or tracked release maps. FAR above6-8 feature task limit: Lane A MUST split by useful slice before activation (providers/local runtimes; inference/upscale; cache/scenes/search/asset intelligence; music analysis; document helpers). Each split needs PQ8 and review/QA/prep/runner gates. No extra versions assigned here. Draft indices3701..3799 follow Lane B request and1.6.12 template; underlying PLAN3705..3740 and gates3745/47/48/49 conflict is DRAFT-only, must remap after split; NEVER promote these directly.

Each task is a bounded1-3h candidate slice; exact Owns/test filenames require audited refresh. Conservative serial Depends is not an architecture DAG: activation replaces it with actual prerequisites so independent work proceeds when gates await owner. Architecture candidates are ONE checkpoint of multi-task programme estimates, expand remainder into individual checkpoints before promotion; never declare programme complete from one checkpoint. D01..05 TARGET docs only; F04/F05/M02 fixtures only; E01/E02/M03 isolated off-default; M01/M04 briefs only, not executable adoption. I01 production migration UNSCHEDULED until scoped G-DATA/G-MIGRATE; E02 never approves G-MEDIA. I04 awaits E03/E06 colour milestone; T03 is QA. Missing owner decision stops only dependent adoption line.

Readiness: current video/FFmpeg and native JUCE remain authoritative. Extend existing utilityProcess ONNX WASM and L1 lifecycle; no second manager/assistant/player/cache. AI worker compatible I02 written security design gets review before integration; no new major engine programme. L7 sealed one-provider cloud currently rejects protected input: registry/credential work cannot weaken that policy. S1 keyed per-profile content identity and S2 actual output/provenance are nonnegotiable. Document helpers MUST prove current document operation bridge; Documents core is later1.6.18, no assumed new editor or bypass G-DOCS/G-TEXT/G-CAPTURE. Record these constraints in living readiness at activation; Lane B cannot edit tracked docs.

Read-only baseline: CHECKLIST D1a/D1b model manager; L1 runtime; L7 two cloud adapters; Library tier1 analysis/semantic/duplicates exist. L1b measurement/V3 gaps are historical evidence, not fresh passes. src/shared/models.ts pinned manifest, main/index/ortRuntime.ts verifies bytes then WASM; main/ai/cloud.ts sealed cloud.bin one config; main/library analyse/indexer/prepare/service/suggestions implement statistics/loudness/fingerprints/semantic/near duplicates. Extend missing behavior only. Filename search of queue-hold found no AE/LA/AI original tasks: these scope IDs are new CSV/spec entries. Every approved source preserved verbatim in source-acceptance.txt with source-manifest hashes. inventory-scope.csv preserves original rows; coverage.json maps current scope. Historical multi-release cells not permission for AI routing advanced restoration or take-stack editor now.

Maintenance: PQ8 first includes support/security/SBOM audit (implementation verifies dated primary sources; no current support claim here). EN1-debt D-001/D-004 and main-debt D-002/D-005 plus flags-debt are proportionate flexible debt work, no quota refactor. D-005 constraint is not proof of leak. musicStudio=true never relied on to hide unfinished features. PQ3 PQ4 PQ7 HD2 QB explicit; all platforms tested vs unavailable honestly labelled. No tests/native/harness run for planning-only output; structural/source/coverage checks only.

## Candidate files
| Number | Id | Model | Scope |
|---|---|---|---|
| 3701 | [PQ8-refresh](3701-PQ8-refresh.md) | sonnet | Refresh dependencies within current majors first; dated Electron Node JUCE FFmpeg runtime advisory/support/SBOM audit; plan separate major upgrades |
| 3702 | [AI-audit](3702-AI-audit.md) | sonnet | Map every applicable source line and CSV acceptance to existing symbols/tests missing behavior exact ownership and dependency DAG |
| 3703 | [AI-registry](3703-AI-registry.md) | haiku | AI-P pure provider registry multiple simultaneous providers and model capabilities tools vision audio streaming context |
| 3704 | [AI-credentials](3704-AI-credentials.md) | sonnet | AI-P extend existing sealed-key L7 via OS credential storage only; no bundled key; revoke/remove |
| 3705 | [AI-endpoints](3705-AI-endpoints.md) | sonnet | LA-3 AI-P HTTPS cloud and narrow loopback-only local SSRF policy |
| 3706 | [AI-openai](3706-AI-openai.md) | sonnet | AI-P extend L7 OpenAI-compatible OpenAI custom DeepSeek connections discovered model lists connection test |
| 3707 | [AI-adapters](3707-AI-adapters.md) | sonnet | AI-P extend Anthropic adapter and add Gemini common capability/discovery interface |
| 3708 | [AI-provider-ui](3708-AI-provider-ui.md) | haiku | AI-P multi-provider settings privacy notices local-only usage/cost estimates spending limits confirmations |
| 3709 | [LA-discovery](3709-LA-discovery.md) | sonnet | LA-1 Ollama LM Studio optional user-installed runtime discovery/testing using L1 L7 existing assistant |
| 3710 | [LA-controls](3710-LA-controls.md) | haiku | LA-2 explicit local/cloud identity installed Qwen DeepSeek compatible models hardware/VRAM warnings |
| 3711 | [AE-manifest](3711-AE-manifest.md) | sonnet | AE-1 HW-1 existing model manifest size SHA256 inputs scale tile overlap precision VRAM temporal and separate code/weights licence status |
| 3712 | [AE-download](3712-AE-download.md) | sonnet | AE-1 existing manager on-demand resume retry cancel verify remove atomic verified activation |
| 3713 | [AI-worker-design](3713-AI-worker-design.md) | sonnet | I02 APPROVED IMPLEMENTATION written scoped worker isolation design extends utilityProcess L1 lifecycle |
| 3714 | [AI-worker-cpu](3714-AI-worker-cpu.md) | sonnet | I02 CPU inference adapter lazy isolated worker diagnostics PQ-1 |
| 3715 | [AI-backends](3715-AI-backends.md) | sonnet | I02 AI-SR ONNX Windows ML/vendor provider where available DirectML fallback CPU always optional ncnn Vulkan licence checked |
| 3716 | [AI-calibration](3716-AI-calibration.md) | sonnet | AI-SR HW-1 short cached per-model/backend speed memory calibration auto-selection override |
| 3717 | [AE-still](3717-AE-still.md) | sonnet | AE-2 2x/4x still upscale tiled overlap seam blending bounded memory originals preserved AI-enhanced label |
| 3718 | [AE-video](3718-AE-video.md) | sonnet | AE-3 chunked resumable video upscale/denoise timestamps VFR audio sync protected-safe outputs |
| 3719 | [AE-cache](3719-AE-cache.md) | sonnet | AE-3 SP-3 per-profile source/model/runtime/parameter cache actual output plus recipe source ids hashes version seed licence |
| 3720 | [AE-inspector](3720-AE-inspector.md) | haiku | AE-4 MP-4 current Clip Inspector unified Player before/after original/enhanced Compare Revert Relink Freeze Unfreeze Recreate where meaningful |
| 3721 | [AE-batch](3721-AE-batch.md) | haiku | AE-4 Library Convert batch on existing jobs/activity centre truthful per-file result |
| 3722 | [AE-export-sources](3722-AE-export-sources.md) | sonnet | AE-5 Enhance sources used in this export only referenced sources reuse cached results saved presets |
| 3723 | [AE-export-final](3723-AE-export-final.md) | sonnet | AE-5 Enhance final output post-render foundation upscale coherent equal-part From/To exports |
| 3724 | [AE-estimates](3724-AE-estimates.md) | haiku | AE-6 A10 learned per-device enhancement time VRAM RAM disk estimates Show a sample calibration |
| 3725 | [analysis-cache](3725-analysis-cache.md) | sonnet | Shared media-analysis cache extends existing Library analyse/index/prepare; register scenes beats key chords transcript object face tracking keyed content identity analyser version |
| 3726 | [NF3-detect](3726-NF3-detect.md) | sonnet | NF-3 offline hard cuts gradual transitions FFmpeg scene score/histogram first import/on-demand job progress cancel |
| 3727 | [NF3-apply](3727-NF3-apply.md) | haiku | NF-3 detected shots markers/subclips no re-encode Library shot filter through operations |
| 3728 | [SF4-index](3728-SF4-index.md) | sonnet | SF-4 extend semantic CLIP search local objects scenes OCR speech colour motion user-named face groups only |
| 3729 | [SF4-search](3729-SF4-search.md) | haiku | SF-4 natural-language plus attributes and why-matched explanations |
| 3730 | [CX1-search](3730-CX1-search.md) | sonnet | CX-1 clips songs documents lyrics markers images comments presets federated shared cache/document index stable ids |
| 3731 | [UX4-palette](3731-UX4-palette.md) | haiku | UX-4 reuse existing Ctrl+Shift+P command registry/search shortcut shown every level |
| 3732 | [CX8-modes](3732-CX8-modes.md) | haiku | CX-8 Laptop/battery Low-end PC modes reduced preview background analysis AI manual override status bar |
| 3733 | [SP1-duplicates](3733-SP1-duplicates.md) | sonnet | SP-1 extend existing exact/near duplicates image/video perceptual and audio fingerprint keep merge link confirmed delete |
| 3734 | [SP1-grouping](3734-SP1-grouping.md) | haiku | SP-1 shoots sessions capture time device allowed location folder project burst sequence scene groups |
| 3735 | [SP1-metadata](3735-SP1-metadata.md) | sonnet | SP-1 camera EXIF XMP IPTC timecode reel clip colour lens BWF iXML preserved import copy proxy project export |
| 3736 | [PW9-graph](3736-PW9-graph.md) | sonnet | PW-9 angles matching audio takes bursts edits derivatives relationships confidence through SP-3 |
| 3737 | [PW9-moment](3737-PW9-moment.md) | haiku | PW-9 moment view related files confidence confirm/split current Library/Player |
| 3738 | [MU8-analyse](3738-MU8-analyse.md) | sonnet | MU-8 local monophonic hum sing instrument audio-to-MIDI shared cache licence clean model |
| 3739 | [MU8-insert](3739-MU8-insert.md) | haiku | MU-8 review/preview results before ordinary MIDI insertion |
| 3740 | [MU5-detect](3740-MU5-detect.md) | sonnet | MU-5 cached offline transient detection sensitivity velocity mapping MIDI/trigger events |
| 3741 | [MU5-layer](3741-MU5-layer.md) | sonnet | MU-5 replace/layer licence-clean samples current sampler/drum engine preserving originals |
| 3742 | [docs-AI-bridge](3742-docs-AI-bridge.md) | sonnet | Current document operations prerequisite DC DO ST integration; no new editor-private persistence or assumed future Documents core |
| 3743 | [DC11-dictation](3743-DC11-dictation.md) | sonnet | DC-11 local STT model manager punctuation into every supported document explicit mic permission/Stop |
| 3744 | [ST12-readaloud](3744-ST12-readaloud.md) | sonnet | ST-12 local licence-clean TTS script timing unified Player current document |
| 3745 | [DO6-table-read](3745-DO6-table-read.md) | sonnet | DO-6 local distinct per-character voices scene timing existing document bridge |
| 3746 | [DC5-helpers](3746-DC5-helpers.md) | sonnet | DC-5 titles descriptions chapters hashtags transcript-to-notes preview editable chosen provider per-document permission |
| 3747 | [DO7-grammar](3747-DO7-grammar.md) | sonnet | DO-7 local licence-checked grammar clarity tone per-language accept/ignore |
| 3748 | [DO11-translation](3748-DO11-translation.md) | sonnet | DO-11 whole-document local/chosen provider translation side-by-side review |
| 3749 | [SW3-records](3749-SW3-records.md) | sonnet | SW-3 stock loops samples fonts LUTs presets AI outputs plugins source licence attribution allowed uses extensible records |
| 3750 | [SW3-credits](3750-SW3-credits.md) | haiku | SW-3 end-credits card/description and intended-use export warnings current text operations |
| 3751 | [EN3-policy](3751-EN3-policy.md) | sonnet | EN-3 extend current one versioning POLICY not single implementation durable atomic backup verify rollback newer refusal caches rebuild opaque plugin state |
| 3752 | [EN5-tracing](3752-EN5-tracing.md) | sonnet | EN-5 F03 local cross-process trace ids existing redacted logger timing budgets |
| 3753 | [EN6-flags](3753-EN6-flags.md) | sonnet | EN-6 F02 offline flags/capabilities signed app/local delivery kill switches read/export safe |
| 3754 | [PL1-cli](3754-PL1-cli.md) | sonnet | PL-1 small validate project export/render QC same UI operations permissions capabilities |
| 3755 | [PL2-resources](3755-PL2-resources.md) | sonnet | PL-2 F06 lazy services process-wide RAM VRAM cache/admission priority reports idle unload/restore |
| 3756 | [EN1-debt](3756-EN1-debt.md) | haiku | F01 D-001 D-004 classify pure/type dependency cycles and index/bridge WARN bounded justified extraction only |
| 3757 | [main-debt](3757-main-debt.md) | sonnet | D-002 bounded ffmpeg/protectedPaths or encoder/hardware initialization/cancel cycle cleanup D-005 constraint audit |
| 3758 | [flags-debt](3758-flags-debt.md) | haiku | MT-3 FLAGS/DEBT/FLAKY introduced paths owner retirement audit |
| 3759 | [SP1-budgets](3759-SP1-budgets.md) | haiku | SP-1 UX-9 100000 assets incremental index virtualized Library common query target under 200ms reference PC |
| 3760 | [PQ4-help](3760-PQ4-help.md) | haiku | PQ-4 skippable replay AI onboarding F1 offline current help pages COVERAGE local/cloud model size cost privacy hardware |
| 3761 | [PQ3-i18n](3761-PQ3-i18n.md) | haiku | PQ-3 extract changed AI analysis search strings plural/placeholders locale dates sizes durations logical CSS |
| 3762 | [PQ7-demo](3762-PQ7-demo.md) | haiku | PQ-7 small licence-clean real AI/analysis demo Help Whats new opens as copy outputs/provenance |
| 3763 | [HD2-journeys](3763-HD2-journeys.md) | haiku | HD-2 tutorials all newly possible stages J6 table read and relevant J1 J2 J3 J4 discovery/enhance |
| 3764 | [QB-benchmark](3764-QB-benchmark.md) | haiku | Latest real-world gaps baseline same fixture PC settings versions relevant Music/Documents/Video search AI |
| 3765 | [ARCH-D01](3765-ARCH-D01.md) | sonnet | Module authority/engine boundary contracts; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3766 | [ARCH-D02](3766-ARCH-D02.md) | sonnet | Transaction snapshot variation open-format contracts; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3767 | [ARCH-D03](3767-ARCH-D03.md) | sonnet | Blob/key/index/temp/backup threat model; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3768 | [ARCH-D04](3768-ARCH-D04.md) | sonnet | Versioned IPC capability headless contracts; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3769 | [ARCH-D05](3769-ARCH-D05.md) | sonnet | Benchmark fixture golden restore protocol; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3770 | [ARCH-F04](3770-ARCH-F04.md) | sonnet | Shadow transactions/snapshots disposable fixtures only; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3771 | [ARCH-F05](3771-ARCH-F05.md) | sonnet | Scoped blob/index adapter existing encryption disposable fixtures; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3772 | [ARCH-E01](3772-ARCH-E01.md) | sonnet | SQLCipher operation replay variations feasibility fixtures only; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3773 | [ARCH-E02](3773-ARCH-E02.md) | sonnet | libav decode scrub cache/copy feasibility disposable media only; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3774 | [ARCH-M02](3774-ARCH-M02.md) | sonnet | Copy-only fixture converter manifest verifier interrupted-write recovery; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3775 | [ARCH-M03](3775-ARCH-M03.md) | sonnet | Realistic protected hidden decoy large incomplete-recording migration drills; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3776 | [ARCH-T01](3776-ARCH-T01.md) | sonnet | S1 S2 S3 encrypted restore/output-retention lab; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3777 | [ARCH-M01-brief](3777-ARCH-M01-brief.md) | sonnet | G-DATA decision brief ONLY production adoption unscheduled; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3778 | [ARCH-M04-brief](3778-ARCH-M04-brief.md) | sonnet | G-MIGRATE decision brief ONLY existing-data conversion unscheduled; one bounded checkpoint from ARCHITECTURE-PROGRAMME estimate |
| 3796 | [REVIEW-1.6.13](3796-REVIEW-1.6.13.md) | sonnet | Review all release commits vs prior release and every source criterion security first; sonnet whole-stage qa-engineer review per CURRENT-RULES; fix small findings followups before QA |
| 3797 | [QA-1.6.13](3797-QA-1.6.13.md) | sonnet | Run typecheck full npm test build build:native test:native relevant RT via hardware wrapper; audit:release bench:budgets health:check journeys blockers; preview/export real frame/audio compare; two profiles encrypted hidden decoy lock/cancel/crash; old projects rolling/pre-migration restore seeded crash drills downgrade; Windows/Linux/macOS CI artifacts smoke; DPI100/150/200 detached windows pseudo-locale UX checklist help coverage demo tutorials |
| 3798 | [prep-1.6.13](3798-prep-1.6.13.md) | sonnet | Require latest QA done no critical/high; version unused check notes Whats new help/demo notices SBOM platform artifact update/rollback records |
| 3799 | [R-release-1.6.13](3799-R-release-1.6.13.md) | sonnet | Runner ONLY executes release-auto.ps1 -Version 1.6.13 after QA/prep; copy release-result report |

## Inventory coverage
| Feature | Candidate IDs |
|---|---|
| CX-1 | CX1-search |
| CX-8 | CX8-modes |
| ST-12 | ST12-readaloud |
| DC-5 | DC5-helpers |
| DC-11 | DC11-dictation |
| SF-4 | SF4-index SF4-search |
| MU-8 | MU8-analyse MU8-insert |
| MU-5 | MU5-detect MU5-layer |
| NF-3 | NF3-detect NF3-apply |
| AE-1..6 | AE-manifest AE-download AE-still AE-video AE-cache AE-inspector AE-batch AE-export-sources AE-export-final AE-estimates |
| LA-1..3 | AI-endpoints LA-discovery LA-controls |
| MP-4 | AE-inspector |
| AI-P | AI-registry AI-credentials AI-endpoints AI-openai AI-adapters AI-provider-ui |
| AI-SR | AI-backends AI-calibration AE-still |
| HW-1 | AE-manifest AI-calibration CX8-modes PL2-resources |
| DO-6 | DO6-table-read |
| DO-7 | DO7-grammar |
| DO-11 | DO11-translation |
| SW-3 | SW3-records SW3-credits |
| SP-1 | SP1-duplicates SP1-grouping SP1-metadata SP1-budgets |
| SP-2 | AI-audit UX4-palette REVIEW-1.6.13 QA-1.6.13 |
| SP-3 | AE-cache AE-inspector |
| PW-9 | PW9-graph PW9-moment |
