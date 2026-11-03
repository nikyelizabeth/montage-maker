# Operation layer and local media indexing: build plan

Status: plan (T27, 2026-11-02), senior-reviewed; §11 is binding and overrides earlier sections where they differ. No feature code yet. Target release: the one after Phase D and HDR export (`phase-d-decisions.md` §51 "1.5", renumbered by the 2026-11-02 order).

Inputs: owner requirements `2026-11-01-ai-assistant-notes.md`; the earlier no-model design draft `2026-11-02-operation-layer-design.md` (operation layer §1 is adopted nearly unchanged; its §2 indexing is Tier 1 below); `SECURITY.md`; `PHASE-D-INTEGRATION.md` hazards; user-profiles design (only to avoid conflicts: all new state lives in the data folder, nothing tied to one process).
Out of scope: the AI assistant, AI Enhance, user profiles, cloud models, face grouping (§6.6).

## 0. Which D10 security items already exist (checked in code, 2026-11-02)
| Item | State | Evidence |
|---|---|---|
| Limited PIN attempts (default 5, 1-20) | exists | `security.ts` `maxAttempts`, `LIMIT_DEFAULT/LIMIT_MAX` in `shared/securityPolicy.ts` |
| Longer PINs (4-8, default 6, trivial PINs refused) | exists | `PIN_MIN/PIN_MAX/PIN_DEFAULT_LENGTH`, `COMMON_PINS` |
| Failed-attempt alert after unlock | exists | `App.tsx` "failed sign-in attempts since you last unlocked", `securityLog.ts` |
| Security log | exists | `securityLog.ts`, SECURITY.md "Security log" |
| Section locks (Library, Jobs) | exists | `sectionLocked` in `security.ts`; `index.ts` blocks `library:*` and hides `jobs:list` |
**Nothing to build.** Task Q1 only re-verifies them with the new IPC channels (§7.4) and adds the new channels to the section-lock and decoy lists.

## 1. Feasibility check: local model runtime
### 1.1 What was and was not measured
This task's run had no network and could not start arbitrary programs (only fixed repo commands), so **no model was downloaded or run**. Everything below is a desk estimate from published model sizes and typical ONNX Runtime behaviour; every number is marked `est.`. Task **O0** is therefore a measured spike with pass/fail thresholds, and nothing after it starts until O0 passes. Licences must be re-read from the model card at download time (O0 records the licence text and commit hash in the manifest).
Machine facts available: Windows 11, Node 24, Electron 45, NVIDIA GPU present (`hevc_nvenc` ran in the HDR spike). `sharp` is already unpacked from asar (`package.json` `asarUnpack`), so the native-module path exists.

### 1.2 Candidates
| Role | Candidate | Licence | Size (est.) | Verdict |
|---|---|---|---|---|
| Image + text embedding (search by meaning, zero-shot tags, near-duplicates) | **OpenAI CLIP ViT-B/32** (ONNX, int8 image tower, int8 text tower) | MIT (code and weights) | image ≈ 90 MB, text ≈ 65 MB int8 (fp32 ≈ 340 + 250) | **Recommended** |
| same | SigLIP base patch16-224 | Apache-2.0 | ≈ 200 MB int8 | Better accuracy, ≈ 4× compute (ViT-B/16); the upgrade path if B/32 quality disappoints in O0 |
| same | MobileCLIP (Apple) | Apple model licence (research-style terms) | small | **Excluded**: licence does not clearly allow commercial sale |
| Captioning / titles | Florence-2 base (MIT), Moondream2 / Qwen2-VL-2B (Apache-2.0) | OK | 230 MB to 1.5 GB | **Not in this release**: titles are template-based (§6.5); a generative model belongs to the assistant runtime |
| Object tagging | YOLO (Ultralytics, AGPL), RAM++ | AGPL / unclear | | **Excluded** (AGPL cannot ship in a sold closed app); CLIP zero-shot tags cover scene/object/time of day |
| Face recognition (insightface etc.) | | non-commercial weights | | **Excluded** (§6.6) |
| LLM runtimes | Llama / Gemma weights | custom use-restricted licences | | **Excluded** for now (assistant release decides) |

One model gives all three needs: the image tower embeds keyframes; the text tower embeds a query or a tag prompt; cosine similarity ranks them. Tags come from a fixed vocabulary (≈ 300 words: scenes, objects, settings, time of day, colours, "a photo of a person/group", "a screenshot", "text on screen") embedded once as text prompts (computed once per model version and cached in the data folder). CLIP B/32 is **English only** (decision D2 below).

### 1.3 Runtime
| Option | Packaging | GPU / CPU | Verdict |
|---|---|---|---|
| **`onnxruntime-node`** (MIT) in an Electron `utilityProcess` | native `.node` + `onnxruntime.dll` (and DirectML), must be `asarUnpack`ed like `sharp`; ≈ 40-60 MB (est.) added to the installer | CPU always; **DirectML** execution provider on any Windows GPU (NVIDIA included) with automatic CPU fallback | **Recommended** |
| `onnxruntime-web` (WASM/WebGPU) in a hidden renderer | no native module | WebGPU needs a window and a GPU process; hard to isolate and to keep off the screen of a decoy/locked session | Rejected (a hidden renderer is a new window to secure) |
| llama.cpp-class | separate binary per model type | CUDA build is large (hundreds of MB) | Not needed now; belongs with the assistant |
| CUDA EP of onnxruntime | needs the CUDA/cuDNN runtime (> 500 MB) | NVIDIA only | Rejected (size) |

Process model: **one `utilityProcess` ("index worker")**, started on demand, with no network, no file-system access beyond what the main process passes in, no IPC to renderers. The main process sends `{ jobId, file paths or raw frames }` and receives vectors. It is killed (not asked politely) on lock, decoy, job start, quit; the next item restarts it. The model file is opened by the worker from `<data>/models/<id>/` after main verified its SHA-256.

### 1.4 Packaging, download, integrity
- **Download on demand, not bundled.** The installer stays small and users who never use semantic search never pay for it. Bundling 155 MB would roughly double today's installer (to be measured in O0 against the current `dist` size). Tier 1 (§5.1) needs no model and works from first run.
- Source: the app's own public releases repo (same host as the updater), one asset per model with a manifest `models.json` **compiled into the app** carrying `id, file, size, sha256, licence, licenceUrl`. The app downloads over HTTPS, checks size and SHA-256 against the compiled-in manifest (the download host cannot change the expected hash), writes to `<data>/models/<id>.part`, verifies, then renames. A failed or tampered file is deleted and reported. No other URL is ever used; no model code is loaded (ONNX files are data; the runtime is bundled), and ONNX external-data references are refused.
- Offline / blocked: the feature stays at Tier 1 and says so.

### 1.5 Speed and size per item (est., to be measured in O0)
| Step | CPU 8 threads, int8 (est.) | DirectML on an NVIDIA GPU (est.) |
|---|---|---|
| Image embedding, 224×224 | 25-60 ms | 4-10 ms |
| Text embedding (query or tag prompt) | 5-15 ms | 3-6 ms |
| Photo (1 embedding) | ≈ 0.1 s incl. decode | ≈ 0.05 s |
| Video (8 keyframes, FFmpeg frame grab dominates) | ≈ 1-2 s | ≈ 1 s |
| 10,000 mixed items | ≈ 2-3 h in the background | ≈ 1-1.5 h |
Per-item storage: 512-dim int8 vector = 512 B + scale; up to 1 + 4 vectors per video (mean + 4 keyframes) ≈ 2.6 KB; 10,000 items ≈ 26 MB. Memory: model sessions ≈ 250-400 MB while the worker lives (est.); worker exits after 60 s idle.
**O0 thresholds (go / no-go):** ≥ 5 items/s photos on CPU at 4 threads or ≥ 20 on DirectML; Recall@10 on a 200-image hand-labelled set for 10 queries ≥ 0.6 (else try SigLIP); worker peak memory ≤ 600 MB; installer increase ≤ 80 MB; a cold start (worker + model load) ≤ 5 s.

### 1.6 Recommendation
CLIP ViT-B/32 int8 (MIT) on `onnxruntime-node` in a `utilityProcess`, DirectML with CPU fallback, runtime bundled (≈ 50 MB), models downloaded on demand (≈ 155 MB) with pinned SHA-256. Tier 1 analysis (FFmpeg only, no model) ships first and is useful alone.

## 2. Operation layer
Adopt `2026-11-02-operation-layer-design.md` §1 (registry in `src/shared/ops/`, schema table, `planBatch` dry run on a thrown-away immer draft, one `edit(label, recipe)` per batch = one undo step, risk levels and approval hash, `NOT_OPERATIONS`, audit trail without titles/paths). This section only adds the plan-level decisions.

### 2.1 First operations (enough for indexing actions and a later assistant)
1. Library target (needed by smart collections, folder suggestions, title suggestions): `library.setTitle`, `library.addTags`, `library.removeTags`, `library.moveAssets`, `library.createFolder`, `library.createCollection`, `library.addToCollection`, `library.setFavorite`. Each maps 1:1 onto an existing `LibraryOp` (`shared/library.ts` `applyOp`), so no new editing rules.
2. Project target (needed by the assistant, not by indexing; built in O1 so the layer is complete): `clip.add/remove/trim/move/split/set`, `scene.add/remove/setLength/move/setLayout`, `text.*`, `audio.setGain`. They call the existing pure functions in `shared/montage/*`.
Order: the Library set and the batch/plan/approval machinery first (O1), the project set second (O2), so indexing can use ops without waiting for all of them.

### 2.2 The current UI keeps working unchanged
The UI does not move to operations in this release. Operations are an additional entry point onto the same pure edit functions; the existing store actions are untouched. Proof: (a) equivalence tests run each operation and the matching direct call on the same fixture and require equal results; (b) a "no ops registered, nothing changes" test: the fixture project JSON after load → save is byte-identical to before; (c) the SDR export goldens (`test/golden/sdr-output.json`) pass unchanged.

### 2.3 Rules that must hold (from SECURITY.md and the design draft)
No file-system access and no privileged IPC: operations name Library items by id only and never take a path. Entry points all end in the editor window's store (`Intent` gains `kind:'ops'`, validated by `parseIntent`; main never mutates a project). Protected/locked content is absent from the Library snapshot an operation resolves ids against, so it does not exist for operations while locked; protected items are usable by `assistant` only with `allowProtected` (default false). Decoy sessions get neutral replies. The audit trail records names and counts, never titles, paths or ids of protected items. Library batches (no project undo) get a session-only inverse list; this is the one undo that is not project history, stated in the UI ("Undo sort").

## 3. Media indexing: tiers
### 3.1 Tier 1, no model (ships first)
Per item, stored as `Asset.analysis` (optional, additive): FFmpeg scene cuts, keyframe times, brightness, motion class, loudness, silences ("sound activity"), plus new **quality signals**: blur (variance of Laplacian on keyframes via `sharp`/FFmpeg raw frames), exposure (histogram clipping), resolution and duration classes, and a 64-bit **perceptual hash (dHash)** of the keyframes for near-duplicate grouping. Searchable terms derive from the numbers ("dark", "silent", "blurry", "busy"), so the existing search box finds them without a model.
### 3.2 Tier 2, model (needs the download, §1.4)
Image embeddings of keyframes (photos: the photo), zero-shot **content tags** with scores, a per-item mean embedding, near-duplicate refinement (cosine over dHash candidates), semantic search, smart collections, folder suggestions.

## 4. Storage, protection, scheduling
### 4.1 Where things live
- Small facts (Tier 1 fields, auto-tags with scores, `analysis.v`, `source` key, error) go in the asset record inside the item's **own domain index**: the plain index for plain items, the **encrypted per-area index** for protected items. Nothing about a protected item is ever written anywhere else.
- Vectors are too large for the JSON index: a **per-domain vector file** (`vec` beside that domain's index; fixed-size records `assetId → int8[512] + scale`, append-then-compact), written with the **same encryption, key and atomic-write path as that domain's index** (the implementation reuses the index writer; O3 reads `library/store.ts` first and may not invent a second crypto path). In the plain domain it is a plain file with no names in it (asset ids only; ids are already in the plain index). Locking an area drops its vectors from memory exactly as the index is dropped (`LibraryStore` forgetting the index); nothing is searchable or listed while locked.
- Auto-tags are kept **separate from user tags** (`analysis.tags`, never in `Asset.tags`); the UI shows them distinctly; "Keep as my tag" is the `library.addTags` operation; "Not this" stores a per-asset dismissal. Re-indexing never touches `Asset.tags`, titles, folders or favourites.
- Staging: protected items are analysed from the existing staged decrypted copy (`localArgs`), refused in strict mode (item skipped and retried later, as for thumbnails); the worker receives decoded frames/paths in the staging area and the staging copy is removed as today.

### 4.2 Background indexing (same loop, new phase)
Analysis is a **phase of the preparation loop** (`library/prepare.ts` `loop`), not a new queue: it runs only when no preparation work is pending, one item at a time, through `scheduler.run({ lane:'probe', priority:'background' })` (Tier 2 model steps in a new `index` lane with cap 1 so they never take the export's budget). It inherits: pause while any job runs, pause while preview plays (`playbackBy`), stop on lock/decoy/Pause policy (`pauseReason`, `policy === 'pause'`), abort mid-item (the 1 s watcher already aborts on a job), resume after restart (state is in the asset records: "no analysis, or stale"), and `prioritize(ids)` for items on screen. **Added:** the benchmark/estimator lanes (`bench`) also pause it; the worker process is killed on abort (the in-flight item is retried). New items arrive as `prep:'queued'` and are analysed after their preparation; existing Libraries are indexed gradually in the order: on screen first, then newest first. Failures write `analysis.error` once and never change `prep`. Indexing is not a Job: it never appears in Jobs, never blocks quit, and is not part of D11 background-work rules (it does not run while the window is closed to tray if the policy pauses there; it follows `pauseReason`).
### 4.3 Settings
`AppSettings.indexing?: 'off' | 'basic' | 'smart'` (unset = `basic`, Tier 1 on); `smart` is set only by the user's click on "Download search model"; `indexProtected?: boolean` (default true: protected items are indexed into their own encrypted index while unlocked; off = skipped). Storage dialog (Library section): status "N of M analysed, K waiting", plain-language note (stays on this PC; protected items stay inside their protection; pauses when exports run), buttons: On/Off, "Analyse again", "Clear analysis" (removes `analysis` and vectors from every open domain), "Remove search model".

## 5. Search, collections, suggestions
### 5.1 Search by meaning
`queryAssets` is untouched for existing filters. A new pure `rankByMeaning(query vector, candidates)` runs **after** the existing filters on the filtered candidate set: embed the query with the text tower (cache the last 20), cosine against in-memory int8 vectors of open domains (brute force; 100k vectors × 512 ≈ 50 MB and ≈ 30 ms, no ANN index needed), keep results above a threshold, order by score; plain words still match titles/tags/analysis terms, and the two result lists merge (exact word matches first). Without a model the box behaves as today plus Tier 1 terms. The text tower runs in the worker; when the worker is not alive the first query starts it (≤ 5 s cold, measured in O0).
### 5.2 Smart collections
A smart collection is a saved definition `{ name, text?: string, tags?: string[], quality?: {...}, filters: LibraryQuery }` stored in the **plain root index only** (additive field `smartCollections`), evaluated live against the open domains; its members are never stored, so nothing about protected items is persisted outside their index and nothing appears while locked. Starter set offered (user adds with one click, none created automatically): Best quality, Dark, Near-duplicates, and one per frequent auto-tag.
### 5.3 Folder-sorting and title suggestions
- Suggestions are computed on demand in the renderer from the index (never persisted): "File these N beach clips in 'Beach'" (existing folder whose members mostly share the tag/nearest centroid), "Rename to 'Beach sunset, Oct 2024'".
- **Titles are template-based** from top auto-tags + capture date (+ place if the file has it): no generative model in this release (decision D4).
- Applied **only on accept**: Accept/Reject per row and "Accept all" produce a Library `ops` batch (`library.moveAssets`, `library.setTitle`) with source `user` and one "Undo" toast. Suggestions never cross protection domains (the existing `CROSS_DOMAIN` rule): a protected item only gets suggestions inside its own area, a plain item never gets a protected destination.
- Per-Library **"Sort new items automatically"** (default off, Library settings, additive field): when on, a new item whose best folder match is above a high threshold (default 0.8) and in the same domain is moved by an `ops` batch with source `index`; the batch is logged and undoable ("Sorted 12 new items. Undo").
### 5.4 Near-duplicates
Tier 1 groups by dHash Hamming distance; Tier 2 confirms by embedding cosine. Shown as a "Similar items" list that offers the existing `keepDuplicates`/`consolidate` flows; nothing is removed automatically.
### 5.5 Face grouping
Out of scope and excluded (no commercially usable face-recognition weights identified; sensitive). CLIP tags may say "a photo of a person/group"; nothing identifies anyone. If added later: off by default, own explanation, own area of the index.

## 6. Versioning, migration, impact
- `ANALYSIS_VERSION` (Tier 1 fields) and `EMBED_MODEL_ID` + `EMBED_VERSION` (vectors, vocabulary) are separate; an item is stale when its version or `source` (`size|mtime`) or the asset `version` differs, or when the model id changed; stale items are re-queued gradually. Changing the vocabulary re-tags from stored vectors without re-reading media (tags are derived from the mean vector).
- **No format migration.** Project format stays 4 (nothing is written into project files). Library `LIBRARY_VERSION` stays 1: `Asset.analysis`, `smartCollections`, the vector file and the new settings are optional and additive. Existing Libraries are indexed lazily by the same loop.
- **Downgrade safety (to test, I1):** an older build reading an index with unknown asset fields and an unknown `vec` file must neither fail nor delete them (round-trip test over an index with unknown fields; check library maintenance/orphan sweeps do not remove the vector file).
- **Estimator/Jobs:** none. Indexing is not a Job and adds no estimator workload; it pauses for estimator samples and exports, so estimates are unaffected. Cache keys and export graphs are not touched.
- **Existing projects and exports unchanged (test):** SDR/HDR goldens identical; fixture project load → save byte-identical; export of the fixture project produces the same segment keys and `ffmpeg` argument lists with the layer registered and indexing on.
- **Help and docs:** one help topic ("Media analysis and search"), SECURITY.md paragraph (index worker, vector file, model downloads), HANDOFF.

## 7. Security checklist for this release
1. The worker has no network and no renderer IPC; model downloads are done by main with pinned hashes (§1.4). 2. Vectors/analysis of protected items exist only in that area's encrypted index/vector file; locking drops them; unlocking while indexing is running resumes. 3. Decoy: new channels (`index:*`, `ops:*`, `models:*`) return neutral replies and the loop is paused. 4. Section lock: `index:*`/`ops:library*` start with `library:` or are added to the same blocked set as `library:*`, Jobs untouched. 5. The audit/ops log and the index status never contain titles, names or paths of protected items. 6. Search results for locked domains are empty, not "locked" placeholders. 7. Model files are data under the data folder, not read from the installer, so profiles stay per data folder.

## 8. Tests
Pure: ops table/validator, dry-run equals apply, one undo step, atomicity, risk/approval hash, locked/owner refusals, prototype-pollution keys, `NOT_OPERATIONS`, audit redaction; FFmpeg log parsers, quality metrics on generated clips, dHash, staleness, `analysisTerms`; `rankByMeaning` with fixed vectors; vector file round trip + corrupted/truncated file + wrong key; suggestions never cross domains; manifest verifier (wrong size/hash refused). Real-runtime: worker embeds a generated image and the cosine of "red" vs "blue" prompts orders correctly (skipped when the model file is absent). Regression: the three "unchanged" tests in §6. In-app (planning/app scripts): index an item and find it by "dark"/by meaning; lock during indexing; protected folder's `vec` file is ciphertext; apply and undo a sort suggestion.

## 9. Task breakdown (one Sonnet session each)
Order: O0 → I1 → I2 → O1 → O2 → M1 → M2 → S1 → S2 → Q1. (I1/I2 and O1/O2 are independent and may swap; the owner said indexing is useful alone.)
| Id | Scope | Opus? |
|---|---|---|
| **O0** | Measured spike under `planning/spikes/`: `onnxruntime-node` + CLIP B/32 int8 in a utilityProcess in the real Electron on this PC; thresholds from §1.5; licence text recorded; installer size delta; writes results into this plan §1. Needs network for the one-time model download (the task text must grant it; blocked otherwise). Go/no-go for M1+. | no |
| **I1** | Tier 1: `shared/mediaIndex.ts` types, `Asset.analysis`, FFmpeg analysers (scenes, loudness, silences, brightness) + quality metrics + dHash, pure parsers, `analysisTerms`, tests, unknown-field round-trip test. | no |
| **I2** | Indexing phase in `prepare.ts`, `AppSettings.indexing/indexProtected`, `library:setIndexing/analyseNow/clearAnalysis`, storage dialog section, decoy/section-lock lists, status counts, "Analyse again". Staging for protected items. | no |
| **O1** | Ops core: registry, schema table, `planBatch`, risk/approval hash, Library operation set, session undo list, `NOT_OPERATIONS`, audit (`opsAudit.ts`), all pure tests; no UI. | no |
| **O2** | Project operation set; editor store `runOps` (one `edit` per batch), `Intent kind:'ops'`, `ops:audit` channel + decoy; equivalence and "unchanged" tests; golden unchanged. | no |
| **M1** | Model manager (manifest, download, verify, remove), index worker utilityProcess, embedding API, kill-on-abort, idle exit; "Download search model" UI. Gate: O0 passed. | no |
| **M2** | Embedding phase in the loop, per-domain encrypted vector file (reusing the index writer), zero-shot tags, near-duplicate refinement, staleness. Lock-during-write tests. | **Opus if lock/crash tests fail on first attempt** (concurrency with area locking) |
| **S1** | `rankByMeaning`, search integration with filters, Library search UI (results combined, "similar items"), query cache. | no |
| **S2** | Smart collections, suggestions panel (folders, titles), accept via ops, "Sort new items automatically" option, undo toast. | no |
| **Q1** | Re-verify §0 items with the new channels, protected/decoy/lock in-app checks, help topic, SECURITY.md, HANDOFF/CHECKLIST, full `npm test` + build; **`qa-engineer`** review. | no |

## 10. Decisions for the owner (defaults chosen, not blocking)
| # | Decision | Default taken |
|---|---|---|
| D1 | Search/tag model | CLIP ViT-B/32 int8 (MIT) on onnxruntime-node (DirectML + CPU); SigLIP is the fallback if O0 quality fails |
| D2 | Languages | English search/tags only in this release (CLIP B/32); a multilingual model later |
| D3 | Model delivery | Downloaded on demand (≈ 155 MB) with pinned hashes, not bundled |
| D4 | Title suggestions | Template-based from tags + date; generative titles wait for the assistant runtime |
| D5 | Tier 1 on by default | Yes (cheap, FFmpeg only); Tier 2 only after the user clicks "Download search model" |
| D6 | Protected items | Indexed into their own encrypted index while unlocked; switch "Index protected folders" default on |
| D7 | Auto-tags vs user tags | Kept separate; accepting makes them user tags |
| D8 | "Sort new items automatically" | Default off; threshold 0.8; same protection domain only |
| D9 | Face grouping | Not built |
| D10 | Release number | Whatever follows Phase D and HDR export; no numbering assumed here |

## 11. Senior-engineer review (T27, 2026-11-02)
Verdict: proceed with changes. The tiering and the O0 gate are sound. The items below are binding and override §1-§9 where they differ.

### 11.1 Blockers, folded in
1. **Vector file format.** `store.ts` writes whole files with `writeAtomic` + `encryptChunked(key, hexId(domain), …)`; there is no append. So the sidecar (`vec-<domain>.bin`) is **rewritten whole on flush** (≈ 26 MB per 10k items, flushed at the loop's cadence; large Libraries use sharded segment files). It has its **own AAD/purpose tag** (an index blob cannot be swapped in as a vec blob) and a record-count + format header inside the ciphertext (truncation/rollback is detected). `loadVectors(domain, keyFor)` / `unloadVectors` sit beside `loadIndex`/`unloadIndex` and are called wherever `unloadIndex` is. §4.1's "append-then-compact" is withdrawn.
2. **Vectors and analysis follow the asset.** Protect, unprotect, move between areas (migrations), `removed/` and "empty trash" (`service.ts`) move or delete the item's vec record and `analysis` with it; unprotecting must not leave decrypted-item vectors in a plain vec file unless intended, and protecting must clear the plaintext `analysis` and vectors. Specified and tested in **I2** (analysis) and **M2** (vectors).
3. **Backup/move/downgrade.** `backup.ts` `TOP_FILES` is a closed list: the vec files are declared **rebuildable and excluded from backups** (restore re-queues them as stale), and a test asserts backup/move/restore neither fail nor carry stale vectors. Older builds ignore unknown files (orphan sweeps only scan `objects/`; verified in I1). `migrateIndex` passing unknown asset fields through is a **hard gate** in I1.
4. **Lock race with the worker.** On lock/decoy/job: kill the worker, **await its exit, then** remove the staging copy (in a `finally`). Results are committed only if `keyring.isUnlocked(domain,'area')` still holds and a per-item generation counter matches (tags and vectors commit together). Frames go to the worker over stdin/`postMessage`, **not as paths where avoidable**. A utilityProcess has the user's full file rights, so "no file-system access" is a design rule (the worker has no code that opens paths, only decodes bytes it is sent), not an enforced sandbox; SECURITY.md says so.
5. **Operation layer.** `Intent kind:'ops'` carries no `caller`, `confirmed` or approval state from a window (main sets the sender). The approval token binds `{op ids, canonical params, resolved id set, project/library generation}`, is single-use with a TTL. The session Library inverse list is dropped on lock, decoy, Library switch and quit; index-source batches (auto-sort) go through the same journal. The audit log carries no titles/ids; both specs agree: UI edits are not audited, assistant/index/view batches are.
6. **Channel gating.** New channels are named `library:index*` (picked up by the existing `library:` section-lock prefix at `index.ts:499`) or added to a shared blocked set; `ops:*`/`models:*` get decoy replies. Status counts exclude protected items while the Library section or the area is locked.

### 11.2 Recommendations accepted
1. **Scheduler:** new `index` lane (cap 1); `pauseReason` extended to bench/estimator runs (type, `setPaused`, the 1 s watcher); the loop `break`s when nothing is pending (`prepare.ts:185`), so it needs a **wake trigger** for new/stale/setting-changed items; worker DirectML memory is checked against `gpuMemCap`/`memMB` accounting so it cannot starve NVENC. (I2 and M2.)
2. **Flush cost:** `saveChanged` rewrites the whole JSON index. The index keeps only a compact summary (version, source, flags, top tags); tag scores and dHash go in the vec sidecar; flushes are throttled during indexing.
3. **Model download:** pin the exact URL, refuse redirects to other hosts; check free disk first; delete `.part` on startup; hash while streaming **and re-verify at worker start** (TOCTOU on a user-writable folder); external-data ONNX refused (a test); DLL search order and AV scanning considered; **O0 also runs the packaged installer**, not only dev Electron.
4. **Smart collection definitions** in the plain root index can name protected content ("passport") and are visible while locked: in an encrypted-mode Library they are stored in the root area; in a plain Library the UI warns that definitions are not encrypted, and collections created while looking at protected items are stored in that area.
5. **Search:** the query cache lives in memory only and is dropped on lock; locked domains return empty results, not counts.
6. **Task order/scope:** migration/deletion/backup handling lives in I2 and M2; **new task S0** (security-log kinds for ops/index/model events with rate limiting, per the design draft) before Q1; Q1 adds a worker-kill test during quit and an unlock/lock loop.
7. **Operation layer:** O2 routes project `ops` through `dryRun`/`settle`; the "UI unchanged" byte-identical test stays; equivalence tests include undo coalescing.

### 11.3 Task changes
I2 gains analysis migration/deletion rules and the wake trigger; M1 gains the download hardening and DLL packaging; M2 gains the vec sidecar spec (11.1.1-11.1.4), migration/backup rules and is the task most likely to need Opus; new **S0** (security-log events) between S2 and Q1. Order: O0 → I1 → I2 → O1 → O2 → M1 → M2 → S1 → S2 → S0 → Q1.
