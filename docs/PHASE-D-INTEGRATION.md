# Phase D: existing interfaces to integrate with

Survey of `develop` at `4723ceb` (2026-10-31), for D1–D12. Paths are under `src/`. Read before changing these areas; check line numbers against the code (they drift).

## Library assets and references
- `Asset` (`shared/library.ts`): stable `id` (UUID), `storage` = `{type:'reference', path}` | `{type:'object', object, encrypted}`, `originalName`, `title?`, `tags[]`, `folderId`, `size`, `sha256?`, `version` (cache key; bumps when bytes change), `prep`, `origin: 'import'|'export'|'convert'|'split'`, `machine?` (reserved). **No download origin and no source/provenance field yet** (D7/D8 must add them compatibly; source URLs must be stored under the destination's protection, never tokens or signed-URL secrets).
- `AssetView` adds `path` (null for encrypted copies), `src` (what projects/preview/jobs read: `mmlib:<uuid><ext>` for encrypted copies) and `domain`.
- `mmlib:` helpers: `protectedPath`, `protectedId`, `isProtectedPath`; main `resolveProtected(p)` (`main/library/access.ts`) works only while the area is unlocked.
- Projects keep `MediaItem.path = asset.src` plus `assetId` (`renderer/src/store/library.ts` `assetToMedia`); uses recorded by `recordProjectUse` (`main/library/service.ts`).

## Importing files (downloads/outputs → Library)
- `startImport(paths, how, folderId, recursive, origin, onProgress, dupes, onAdded?)` and `importAndWait(paths, how, folderId, origin, signal, onAdded)` (`main/library/service.ts`). `importAndWait` uses `dupes='skip'` (a duplicate calls `onAdded(file, existingAsset)`). Protected targets require `how='copy'` and an unlocked area; encrypted copies go through the journal + `encryptVerified` (`main/library/copy.ts`: writes `.part`, decrypts to compare hashes, renames).
- Titles/tags are set afterwards with `runOp({op:'setTitle'|'addTags', ...})`.
- Job outputs: `libraryOutput(choice, protectedProject)`, `prepareOutputs`, `deliverOutputs(files, out, origin, signal)` (`main/library/outputs.ts`); `LibraryOutput`/`LibraryOutputChoice` in `shared/jobs.ts`. Reuse these for extraction jobs.
- `scanPaths` skips userData, the work folder and the Library root when given folders; pass files.

## Staging (plaintext temporary copies)
- `main/library/access.ts`: `stage` via `localFile`/`localArgs` (`main/protectedPaths.ts`), `stagingTemp(domain, ext)`, `outputStaging(domain)`, `reopenOutputStaging` — all refused in strict mode (`StrictModeError`); `privateJobDir()` (`staging/jobs/job-<hex>`, allowed in strict mode); `clearStaging(domain?)`; `cleanStaleStaging()` at start. Encrypted caches: `cacheDir(s, domain, 'thumbs'|'proxies'|'waves')`, `writeEncrypted`/`readEncrypted`/`openEncrypted`.

## Domains and locking
- `keyring` (`main/keyring.ts`): `keyFor(id, scope)` with scope `'project'|'area'|...` (use a scope everywhere), `isUnlocked`, `lock`, `lockAll`, `onLock(fn)` (listeners run before keys are zeroed).
- `lockAreas(ids)` (`main/library/protect.ts`): closing → `library:locked` to the renderer → close readers → stop imports → pause jobs (`pauseJobsReading`, 30 s cap) → zero keys → clear staging. Auto-lock settings live in the Library manifest (`autoLock {idleMinutes, onSleep}`, `library:setAutoLock`); the app's own idle lock is in `main/security.ts`.
- Renderer reacts in `App.tsx` (`library.onLocked` → `activePreview()?.forgetProtected()`, `unloadProtectedMedia()`, `forgetProtectedThumbs()`, `refreshLibrary()`); `project:locked`; `security:changed`.

## Preparation, thumbnails, preview copies, media URLs
- Queue (`main/library/prepare.ts`): `prepareNow`, `prioritize`, `setPlaybackActive` (one boolean), `kickPreparation`; pauses while any job runs or anything plays. Steps per policy: meta, thumb, wave, proxy (Prepare for editing).
- Thumbnails: `window.api.thumbnail(file)` → path → `mediaUrl(path)`; renderer `Thumb` (`components/Thumb.tsx`, 120 ms delay, 5000-entry URL cache, `forgetProtectedThumbs()`).
- Preview copies: `requestProxies(reqs, priority)` (`main/proxies.ts`) returns ready paths **and queues missing ones** (a transcode) — hover must not call it for items without a proxy; add a non-queuing lookup. Renderer: `window.api.preview.proxies(items, priority)`, `preview.onProxy`.
- `media://local/<encoded path>` (`mediaUrl`, `renderer/src/util.ts`): plain files, `.enc` thumbnails, and `mmlib:` / `.mmenc` under the Library (range-streamed, decrypted, `no-store`, 403 when locked). A `<video>` can play `mediaUrl('mmlib:…')` directly while unlocked.

## Renderer cards and preview engine
- `VirtualGrid` (`components/VirtualGrid.tsx`) mounts visible rows only. Cards: `LibraryView` grid `Card` (`<Thumb file={a.src}>`; list/details rows have no thumbnails), `MediaLibrary` card (`<Thumb file={item.path}>`), `ConvertView` `ConvertCard`.
- Preview engine (`preview/engine.ts`, one per renderer via `preview/active.ts`): `VideoPool` (2 decks per panel, 1 above 16 panels), layer videos max 8, `ImageCache` 256 MB; videos/GIFs/HEIC always play proxies. No global cap on video elements across components.
- Split / Trim's player uses `mediaUrl(proxy ?? file)`.

## Jobs, estimates, converter, Split / Trim
- `Job = ConvertJob | RenderJob | SplitJob` (`shared/jobs.ts`); `pump()` runs **one job at a time** and Library preparation pauses while any job runs. A new job type must be handled in `summarize`, `listJobs`, `jobProblems`, `finishedOutputs`, `reservedOutputs`, `queueAhead`, `retryJob`, `activeEncoders`, `planProblem`, `protectedInputs`, `loadJobs`, the origin mapping, and `JobsPanel.tsx` (unknown types fall into the render branch).
- Convert ops (`shared/convert.ts`): heicToJpeg, imageFormat, videoToMp4, gifToMp4, videoToGif, resizeImage, resizeVideo, extractAudio; **no MOV output**; one job-wide `trimStart/trimDuration`. Split (`shared/split.ts`, `main/split.ts`): `effectiveMethod` (fast = copy snapped to keyframes, precise = re-encode), `probeSplitSource`, `planSplit`, `runPiece`, outputs incl. MOV (ProRes).
- Estimates: `shared/estimate.ts`, `main/estimate.ts`, `estimateSplitJob`; toolbar `ToolbarEstimate` / `SplitToolbarEstimate`.

## Text, undo, autosave
- `TextScript` (`shared/montage/model.ts`): `kind 'title'|'script'`, `target 'frame'|'panel'`, `scene?`, `panel?`, `start` (montage seconds, or scene-relative when `scene` is set), box `x/y/w/h` 0..1, `blocks[]` (`{id, text, duration?, at?}`), `perBlock`, `reading?`, `gap`, `repeat?/loop?`, fades, `style`. Timing: `shared/montage/text.ts` (`scriptWindow`, `scriptCues`, `cueAt`, `placeTexts`). Title cards are scenes with `card` (`insertCard`/`removeCard`/`keepCards`). Store: `renderer/src/store/texts.ts`. Drawing: preview `text/draw.ts`; export `main/overlays.ts` + `main/textRender.ts` (hidden worker window).
- Undo: `edit(label, recipe, {coalesce, sticky, record, silent})` (`renderer/src/store/project.ts`), coalescing within 1.2 s; drags use `drag:<id>` keys. Autosave: `App.tsx` debounced `session:set`; flush handshake `project:flush` → `project:flushed`.

## Security
- App vault (`main/security.ts`, `crypto.ts`): one data key wrapped per method (primary PIN/password, master, recovery, questions) with **scrypt N=2^15 (synchronous)** + AES-GCM; the PIN and questions wraps are also DPAPI-sealed. `authorize(auth)` guards credential changes; `setOptions`, Library protection IPCs and strict mode need no auth. Library areas/projects use the keyring's calibrated async scrypt (bounded parameters).
- `SecurityDialog` tabs lock/recovery/protection/encryption with one shared `auth` field.

## Help, setup, windows
- Topics `shared/helpTopics.ts`, tours `shared/tours.ts` (one tour per view; `pageTour`), tooltips from any `title` (`renderer/src/help/tooltips.ts`), setup `shared/setup.ts` + `SetupWizard.tsx` (existing users get only the intro once).
- `createWindow()` (`main/index.ts`): single module-level `win`, `contextIsolation:true`, `sandbox:false`; CSP meta tag; text worker is a hidden window with the same preload.
- Pop-out windows (`workspace` role; details in docs/SECURITY.md "Pop-out windows"): edits only as intents; main tags `replica:intent` and `ui:intent` with `panelOfSender` (main's own registry). The editor runs `shared/viewIntentPolicy.checkViewIntent` first: per-panel top-level project keys (`VIDEO_PANEL_ROOTS`: timeline, properties, library, mixer; jobs/preview nothing; music panels `music` only, music-scoped; Browser/unknown nothing), op batches only from the Timeline. A panel component that starts writing a new top-level key must add it to `VIDEO_PANEL_ROOTS` (inventory in planning/reports/DAW-CARRY-5c.md) or its pop-out edit is refused. Invokes: `VIEW_INVOKE` = `audio:transport` only; the single panel-scoped exception `VIEW_PANEL_INVOKE['audio:playback:peaks'] = ['arrangement']`. `audio:meters` stays editor-only; the Music mixer pop-out gets relayed frames (`shared/uiSync` `musicMeters`, targeted `ui:snapshotTo`, ≤ 30 Hz, no input level) only while it asks.

## Integration hazards (must be handled in the stage that meets them)
1. Main → renderer events (`library:changed`, `jobs:changed`, `security:changed`, `library:locked`, `project:locked`, `project:flush`, `preview:proxy`, …) go only to `win`; dialogs are parented to `win`; `onProxyReady` has one listener. (D3)
2. `handle()` never checks `e.sender`; the preload exposes the whole API to any webContents that loads it. Browser pages must get no preload, a separate partition/session, and IPC must check senders. (D3/D4)
3. `media://local/<path>` serves any file with `access-control-allow-origin:*` on the default session — remote pages must never run in the default session. (D4)
4. Single-window state in main: `setPlaybackActive` (one boolean), `setWanted` (one window's background proxy set), the single `flushed` resolver. (D3)
5. Jobs run one at a time and preparation pauses while any job runs; long downloads would block exports. (D7/D11)
6. Renderer stores, undo history, `activePreview`, Thumb cache and lock handlers are per renderer; a second renderer's `session:set` would overwrite the autosave. (D3)
7. Lock-on-minimize, `session-end` and shutdown hooks are attached to `win` only; `shutDown()` runs on `window-all-closed`, so extra windows would keep keys alive after the main window closes. (D3)
8. No proxy fallback in the engine; making proxies/thumbnails of protected videos needs `stagingTemp` (refused in strict mode). (D1 hover, D9)
9. Downloads into the Library: no `download` origin, no provenance field; protected targets need `copy` + unlocked area; plain temp files must come from `outputStaging` (strict-refused) or `privateJobDir`. (D7/D8)

## Planned after Phase D: user profiles
Design: [spec/2026-11-01-user-profiles-design.md](spec/2026-11-01-user-profiles-design.md). Each stage below must follow its "Constraints for Phase D":
- D3: no global state outside the data folder; don't assume one app process per machine; single-instance lock per data folder.
- D4/D5: partitions, cookies, remembered sessions and saved passwords live inside the data folder.
- D8: keep key-wrap handling general (shared folders will add one wrap per member).
- D10: lock, PIN policy, decoy, auto-close and Argon2id settings per data folder; unlock UI reusable for a profile picker and admin approval.
- D11: hide/restore and background exports work for a windowless process; notifications suppressible.
- D12: updater handles several running processes (ask all to close, or update on next start).
