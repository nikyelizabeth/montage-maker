# D2 plan: backgrounds, free-form scenes and timeline stretching

Status: approved by the product owner (senior-engineer review folded in, §10); being built task by task (B1–B9 done). §9 is built with its recommended defaults unless the product owner says otherwise. Deviations: "Changes during build" (end).
Scope: a new D2 part requested by the product owner. It comes after §22 and before §23 and the D2 close.

## 0. What exists today (the baseline this builds on)
- **Background** is one colour, `render.background` (output-only key), plus `render.letterbox` ('color' | 'blur'). Export: per-clip segments are fitted *and padded* to the panel rectangle with that colour (`framedGraph`, `src/main/render.ts:364`), then `sceneGraphRaw` (`render.ts:576`) overlays the lanes on a `color=` source (or xstack for a plain black grid). Preview: `paint()` (`preview/compositor.ts:125`) fills the colour, then `paintPanel` draws each cell (bars filled with the colour on alpha cells).
- **Title cards** are scenes with `card: { color }`, `panels: []`, `layout: custom []` (`shared/montage/text.ts:735` `insertCard`, `removeCard`, `setCardDuration`, `keepCards`; store `store/texts.ts:201`). `keepCards` puts them back after regeneration; `shiftAfter` moves montage-timed texts/layers; scene-bound texts/layers move with their scene for free. Export: `sceneGraphRaw` with no lanes = `color=` of the card colour. Scene key includes `['card', color]`.
- **Effects** (A1): `EffectScopes` categories with `Scoped<Rule>` (inherit/override/off), the `Picker` (`effects.ts:213`, random by weight, cycle, every/chance, noRepeat, saved picks in `arrangement.fx.picks` under `scopeKey(category, id)`, stale on rule-hash change, Reshuffle scopes). `render.effects` is an output key, so effects never change `recipeHash`.
- **Overlay media** live in `Project.layerMedia` (protection, relink, mixer and jobs walk it; but several places only count items an overlay uses — see §1.1 blocker 1). Overlay video sound: `overlayEvents` (`shared/montage/audio.ts:405`), silent unless `sound`.
- **Preview decks**: `VideoPool` (`preview/decoders.ts:164`), 2 decks per panel (1 above 16 panels); layer videos max 8; proxies for videos/GIFs/HEIC.
- **Timeline** (`components/TimelineView.tsx`): clip edge trims (`trimDrag`, lane-internal; later clips in the lane move, the scene keeps its length), music trims (`trimMusicDrag`, within the source), text band moves/trims (`textTrack.ts`). **Not possible today:** scene edge drags (only cards have a length field), overlays on the timeline at all, extending music past its source. A single generated scene's length follows its longest lane (`settleEdits`, `edit.ts:101`).
- **Format**: `PROJECT_VERSION = 4`. Texts, layers, music edits, fx were added to v4 as optional fields without a bump. **Stable 1.2.0 has no "newer file" guard**: a file with `version: 5` falls through `normalizeProject` to `generateArrangement` — the arrangement (all edits) is silently replaced, and `isLegacyProject` (v < 4) makes no backup before 1.2 overwrites it. This drives the format decision in §1.3.

## 1. Model
### 1.1 Backgrounds as an effect category
Add `background?: Scoped<BackgroundRule>` to `EffectScopes` (project and scene scopes only; like `frame`). Reuses inherit/override/off, the scope UI (`ScopeCard`), saved picks, stale handling and Reshuffle. Being under `render.effects` it is output-only: it never regenerates the arrangement.

```ts
// shared/montage/background.ts (new)
type BgFit = 'fit' | 'fill' | 'blur'          // contain on the base colour | cover with focus | contain over a blurred cover
type BgEnd = 'loop' | 'trim' | 'freeze'        // video/GIF shorter than its span: loop, stop at its end (base colour after), hold last frame
interface BgSource { kind: 'color'; color: string } | { kind: 'media'; sourceId: string }   // sourceId: Project.layerMedia item
interface BackgroundRule extends Frequency {
  pick: 'single' | 'random' | 'cycle'          // 'single' = one source; random/cycle = a background set
  options: BgSource[]
  weights?: number[]; noRepeat?: boolean
  unit?: 'scene' | 'interval' | 'clip'         // per scene (default) | every `interval` s | whenever a panel changes clip
  interval?: number
  fit?: BgFit; focusX?: number; focusY?: number
  end?: BgEnd; in?: number                     // in-point for single video backgrounds
  filter?: FilterRule                          // background-only filters (Picker, unit = background item)
  transition?: TransitionRule                  // between background items (Picker, unit = incoming item)
  overlay?: OverlayRule                        // presets drawn on the background, under the panels
  sound?: boolean; gain?: number               // muted unless `sound` (mixer strip "Backgrounds")
  showThrough?: boolean                        // unset = true: gaps and letterbox bars show the background
  pauseCovered?: boolean                       // unset = true (see §2.4)
  overrides?: Record<string, BgItemOverride>   // per item (unit id): skip, own source, own filter, boundary shift
}
```
- **none** = `mode: 'off'` → the project base colour `render.background` (today's behaviour). **Colour** = single colour option. **Image / video / GIF** = single media option. **Background set** = random/cycle over several options, with weights, `noRepeat`, `every`/`chance` exactly as A1 (-1 pick = base colour).
- Project default = project scope; per-scene override = scene scope. Scene `inherit` continues the project rule's unit sequence (one track across scenes), so cycles continue and interval units count montage time.
- **Units and stable picks** (saved in `fx.picks`, so reopening never reshuffles, like A1): `scene` → the scene id; `interval` → `i<k>` (k-th interval of the scope's range; stable under time edits); `clip` → `c:<id of the first clip starting at that boundary>` (follows clip moves). Scope keys `background@project` / `background@<sceneId>`. Batch videos use seed + batch (A1 rule).
- **Pick hash (review blocker 2)**: the Picker's stale test hashes the whole rule (`effects.ts:252,257`). Background picks hash only the picking fields (`pick, options, weights, noRepeat, every, chance, unit, interval`), so changing fit, sound, show-through, a nested rule or an override never reshuffles the set. The nested `filter`/`transition`/`overlay` rules get their own scope keys (`background.filter@<id>` etc.; `scopeKey` is widened to accept these sub-keys).
- **Clip units**: a minimum item length (default 1 s; boundaries closer than that merge into the earlier item), ties at the same frame are one boundary, and a boundary inside a clip transition counts at the transition's start.
- **Resolution order**: `backgroundTimeline` always walks the whole montage in scene order (cycle/noRepeat depend on track state), and is memoised per arrangement/render like `placeLayers`; the preview never resolves partial ranges.
- `overrides` are keyed by unit id; normalization drops orphans (unit ids whose scene no longer exists after a regenerate).
- **Clip-level**: backgrounds are not clips; the useful equivalent is the per-item override (`overrides[unit]`: skip, replace source, own filter, shift the boundary), like text appearance overrides. Panel/clip effect scopes don't apply to backgrounds. The existing `frame` category already filters the composed picture including the background; whole-frame layers already go above.
- **Media list**: background files go into `Project.layerMedia` (doc becomes "extra media: overlays and backgrounds"). A new top-level list is not an option: both 1.2.0 and dev `normalizeProject` rebuild the project's top level and drop unknown fields.
- **Review blocker 1**: several places treat `layerMedia` as "files overlays use" and would drop or skip background files: `editLayers` (`store/layers.ts:45-51`) deletes items no layer uses; `overlayPaths` (`main/overlays.ts:434`) feeds `checkInputs` (`render.ts:2026`) and the estimator's signatures (`main/estimate.ts:288`), so background files would get no missing-file check and an empty signature (stale cache); `withoutFiles` (`generate.ts:229`) ignores `layerMedia` entirely. Fix in B1: one shared `usedExtraMedia(project)` (overlay sources + every background option, saved pick and override source) used by all of them, plus `withoutFiles` covering background sources.
- Downgrade limitation (documented): stable 1.2's `editLayers` still drops background files from `layerMedia` when the user edits overlays in 1.2; reopened here, the affected backgrounds fall back to the base colour and the relink dialog does not offer them (the item is gone). Acceptable for a downgrade path.

### 1.2 Free-form scenes
- A scene may have **0..64 panels**. The persisted marker of a user-inserted scene stays `card` (so stable 1.2 keeps it in place, §1.3); code reads it through `isInserted(s)` and the UI calls them "scenes" (intro/outro/break), not cards.
- `TitleCard` grows optional fields: `template?: 'intro' | 'outro' | 'break'` (labels, help), `owner?: { by: 'app'; entitlement: string; lock: ('remove' | 'move' | 'edit')[] }` (Phase E: app-owned scenes; inert until then, see §4.4).
- An inserted scene's look comes from its scene-scope `background` rule. **Migration of title cards** (identical output): a card without a scene background rule resolves to a single colour `card.color`. No data rewrite is needed; `card.color` stays the fallback colour that 1.2 shows. Setting a scene background on an inserted scene also writes `card.color` (the colour itself, or the base colour for media), so 1.2 shows a sensible fallback.
- "Every N scenes" text schedules count `originalScenes` (`text.ts:136`), which skip inserted scenes; inserted scenes with panels stay excluded (they are user-made breaks, not generated content). Documented in help.
- Panels in an inserted scene: the user picks a layout (existing layout picker / §22c editor) and adds media (§20 Replace/Add, §22a drop, `insertClips`/`fillPanel`). They are never regenerated; `keepCards` already copies the whole scene.
- `Scene.fixed?: boolean`: the length was set by hand (stretched); `settleEdits` stops making a single scene follow its longest lane.

### 1.3 Project format: stay on version 4 (deviation from the task's "version bump")
A bump to 5 would make stable 1.2.0 regenerate the montage silently and overwrite the file without a backup (§0). All changes above are additive and degrade safely in 1.2: inserted scenes keep `card.color` (1.2 shows the colour), unknown effect categories/fields are ignored, panels in inserted scenes still compose over the card colour.
- Recommendation: **stay on v4, additive**, and add now a forward guard for later versions: `Project.requires?: string[]` (feature names the file needs). This and later builds refuse to save over a file whose `requires` lists an unknown feature, or whose `version` is above `PROJECT_VERSION` (open read-only, "made by a newer version"). 1.2 ignores both, so this protects future readers only.
- `normalizeProject` (`migrate.ts:81`) rebuilds the top level, so `requires` must be added there explicitly (1.2 drops it on save; harmless).
- 1.2 ignores `Scene.fixed`: a clip edit in 1.2 snaps a stretched single scene back to its longest lane (`edit.ts:111`). Documented.
- Normalization (`normalizeProject`): validate the background rule (drop unknown source ids into base colour, clamp interval ≥ 1 frame), keep `card` scenes with panels, allow `scenes.length ≥ 1` with zero-panel scenes (already valid).

### 1.4 Cache keys and recipe hash
- `recipeHash` unchanged (backgrounds live in effects; inserted scenes and stretches in the arrangement; edits set `edited`).
- **One resolved scene colour (review blocker 4)**: today `lookFor` (`render.ts:265`) pads segments with `s.background` while `sceneKeyOf`/`sceneGraphRaw` and the preview (`engine.ts:585,597`) use `card.color ?? s.background`. B1/B2 introduce `sceneBaseColor(scene, resolved)` and feed it to `lookFor`, `sceneGraphRaw`, `sceneKeyOf` and `paint`. Keys stay identical wherever that colour equals today's value (all existing projects: generated scenes use `s.background`; card scenes have no lanes, so no segments). A colour set whose colour changes inside a scene counts as "not a single colour".
- Panel segment keys unchanged except for contain-fit segments in **show-through scenes with a media background**, whose padding is the background slice (§2.3): their key adds `['bgpad', bgSegmentKey, sceneStartFrame]`.
- Scene composite key (`sceneKeyOf`) adds `['bg', bgSegmentKey]` **only when the scene's resolved background is not a single colour**; colour backgrounds keep the `color=` input, `['card', color]` stays for cards, so every existing cached scene and segment stays valid.
- Background segment key: `BG_VERSION, W, H, fps, tag, frames, [items: kind, path|sig, in, frames, fit, focus, end, lookKey(filter), overlay key], joins (kind, before, after, shapedKey)`. Signatures come from `usedExtraMedia` (blocker 1). Batch videos: picks differ per batch, so the key differs through the items (no batch field needed).

## 2. Export
### 2.1 Where backgrounds enter the graph
One shared pure resolver, `backgroundTimeline(project, arrangement, batch)` → per scene `BgItem[] { unit, f0, f1, source, inPoint, fit, end, look, overlays, joinIn }`, plus `coverage(scene)`; export, preview, timeline band, mixer and estimator all use it (single source of truth for parity, like `placeLayers`).
- Per scene with a media background: a **background segment** (W×H, exactly the scene's frames) is rendered and cached like a clip segment: source scaled by fit (`fill` = cover crop with focus; `fit` = contain padded with the base colour; `blur` = the existing blurred-cover branch at W×H), in-point and `loop` (`-stream_loop` / `loop` filter) / `trim` (base colour after) / `freeze` (`tpad clone`), background filters (same `ffLook` pipeline as clips), background overlay presets (`overlayMerge` frames), transitions between items via the existing `joinGraph` / `shapedGraph` (whole-frame join segments, as clip joins).
- `sceneGraphRaw` uses the background segment as `[b0]` instead of `color=`; the xstack fast path is used only for colour backgrounds. Title-card scenes (no lanes) with a media background are just the background segment (+ frame look).
- Background continuing across scene boundaries: each scene renders its own slice with in-point = source time at the scene's first frame, so a project-wide video keeps playing across cuts. **Scene transitions**: today the join freezes both scenes' edge frames (`sceneJoinArgs`, tpad clone). v1 keeps that for backgrounds too (identical to the preview's "still" scene). Refinement (task B3b, optional): extend the background segments by the join handles so only panels freeze.
- Images as backgrounds: one-frame input looped (as overlays do); cost is one scaled still per scene.

### 2.2 Audio
`backgroundEvents()` in `shared/montage/audio.ts`, modelled on `overlayEvents`: only when `sound`, channel `background` (one mixer strip, gain/mute/solo/EQ), source time = the same formula as the picture (loop/trim/freeze → silence after trim, silence on freeze), item fades from background transitions. Included in `loudnessKey`. Any solo silences it (as overlays).

### 2.3 Show-through of gaps and letterbox bars
- Gaps (gutters, layout space, panels edited shorter = filler segments) show `[b0]` automatically once it is the background stream.
- **Letterbox bars** are baked into the yuv420p segments today. (The first draft used black padding + x264 mask lanes + premultiplied overlay; review blocker 3: limited-range yuv420p masks carry alpha 16–235 and black padding is Y=16, so it bleeds ~6 % and lifts the bars.) **Chosen: background-slice padding.** For contain-fit clips in show-through scenes with a media background, the segment's padding is the background itself: the segment graph takes the scene's cached background segment as a second input, trims it to the segment's scene-time frames (scene start frame + lane offset), crops the panel rectangle, and overlays the fitted picture centred on it instead of `pad=…:color`. A crossfade of two such cells is `wA·(A|bg) + wB·(B|bg)`, which is exactly the right picture, and shaped joins are exact too; no alpha anywhere. Filler segments (lane shorter than the scene) are the background slice too.
- Cost: those segments decode the cached background segment (cropped early) and are invalidated when the background changes (key above). B3 starts with a **frame-comparison and timing spike** (16 and 64 panels, video background); if decoding a W×H background per lane is too slow, fall back to option A from the review: full-range `gray` 0/255 masks generated inside the compose graph and RGB (`gbrap`) blending.
- Not needed (old graphs, old keys) when: the background is a single colour (padding with it is identical), `showThrough` is off, the clip is cover-fit, or `letterbox: 'blur'` (blurred bars are opaque; blur wins — open question Q4).

### 2.4 "Pause background when fully covered"
- **Coverage** is computed from the arrangement, never at runtime: a frame range is covered when the panel rectangles tile the whole frame (pixel union = W×H, gutter 0) and every visible panel's segment fills its cell opaquely (cover fit, matching aspect, blur bars, or show-through off) and no lane is in a filler. Computed per segment boundary, so it is cheap.
- **Semantics (as specified: "stops decoding; resumes in step with time")**: the background's source time is always a pure function of montage time (`t_src = in + (t − itemStart)` wrapped by loop/trim/freeze), in preview and export alike. While covered, the **preview** pauses/unloads the background deck; on uncover it resumes at `t_src(t)`, prerolled 0.5 s ahead (coverage is known in advance). The picture is identical with the option on or off. Default on. If background sound is included, the preview keeps the deck playing (audio).
- **Export (review recommendation 1, accepted)**: v1 does not skip covered ranges — output is identical either way, the background segment is cached per scene, and it removes a key dimension. Revisit only if the estimator shows background decoding dominating.
- If the product owner wants a visible "hold my place" pause instead (the video continues from where it was hidden), the same coverage drives `t_src = in + uncovered seconds so far` in both preview and export (then coverage does enter the background key). Q1.

### 2.5 Cost and caching
- Extra per scene with a media background: one W×H decode+scale (+ filter) background segment, cached per scene (unchanged scenes reuse it); compose decodes one more input; show-through contain segments decode the cropped background slice. Colour backgrounds cost nothing new.
- Estimator: new workload terms `backgrounds: { mpf, moving, stills, paddedSegmentMpf }` costed with the existing calibrated rates (segment prepare per MPF, `layerImage` for stills, one overlay step per frame for the base input, prepare MPF for slice-padded segments), and the estimate's "assemble" note mentions background segments. Disk estimate counts background segments like clip segments.

## 3. Preview engine
### 3.1 Background decks
- A separate `VideoPool` for backgrounds with **2 decks** (current item and the next, preloaded for transitions between items and scene boundaries); never counts against the panel pool or the 64-panel / 16-preload rules. Adds at most 2 video elements (note in PHASE-D-INTEGRATION's "no global cap" item).
- Proxies: background videos/GIFs/HEIC are added to the engine's background proxy request set (`engine.ts:219`) like panel media; no proxy yet → the base colour with the usual "preparing" state, never a raw decode of a non-proxied file.
- Images through `ImageCache`; filters through `filterGL` (CSS filter fallback, as panels); blur fit through the existing `blurredCover`.

### 3.2 Draw order
`paint()` gets a background paint instead of a colour: base colour → background item(s) (crossfade/shaped transition between items via `transitionGL`, crossfade fallback without WebGL2, as today) → background overlay presets → panels → frame look → overlays → texts (unchanged above). In show-through cells, wherever `paintPanel`/`paintShaped` fill the cell with the colour today (`compositor.ts:151,179`), they draw the background canvas's crop of that cell instead — the same "cell = picture over its own background" the export builds (§2.3), so clip joins (alpha and shaped) need no new GL program. No-WebGL fallback stays a crossfade (existing accepted gap).
Scene joins: the still scene's background is frozen at its edge frame, like its panels (matches export v1).

## 4. Free-form scenes
### 4.1 Adding scenes
- **Add scene** anywhere (scene strip context menu "Add scene before/after", Advanced; and the existing "Add title card" becomes "Add scene" with a template choice). New scene: inserted, given length, background inherited from the project (or the template's), no panels. Panels: "Add panels" opens the layout picker (0 = none); media are added with the existing preview/timeline actions.
- Removing an inserted scene removes its scene-bound texts/layers (as `removeCard`); later content ripples back.

### 4.2 Quick intro/outro
- `shared/montage/sceneTemplates.ts`: `intro` (3 s, inherits the project background or a dark colour, a title text "Title" centred, scene transition in from black / fade), `outro` (3 s, "Thanks for watching", fade to black), `break` (2 s, no text). Editable after insertion like any scene (text in §21 editing, background in the scene's background card).
- Quick mode buttons **Add intro** (inserts after the existing leading intros) and **Add outro** (appends after existing trailing outros). Multiple allowed. One undo step each.

### 4.3 Title-card store functions
`insertTitleCard`/`removeTitleCard`/`setTitleCardLength`/`setTitleCardColor` become thin wrappers over `insertScene`/`removeScene`/`setSceneLength`/scene background, keeping the old behaviour (tests for identical output: a v4 project with cards exports to the same scene keys).

### 4.4 Entitlement-locked scenes (Phase E, not built)
`card.owner` marks an app-owned scene; shared edit helpers (`removeScene`, `setSceneLength`, move, text/background edits) will check `canEdit(scene, action, entitlement)`. Phase E decides whether Free-edition intro/outro are stored (and protected against JSON edits by re-injecting them at export from `appScenes(entitlement)`) or injected only at export. No format change is needed either way. Now: the field is typed and preserved; nothing reads it.

## 5. Timeline
### 5.1 Backgrounds band
A collapsible band under the scene strip (like the text band, `TEXT_H`-sized rows): one row of resolved `BgItem`s (colour swatch / thumbnail / filmstrip at near zoom, base colour as hatched "none"), joins drawn like clip joins, covered ranges dimmed. Click selects the scope (scene background or project default) and opens its card; context menu: change source, reshuffle this item / this scene, skip this item, own filter, sound on/off, "Edit project background". Lazily drawn only for visible ranges.

### 5.2 Stretching: what exists and what is added
| Item | Today | Added |
|---|---|---|
| Clips | edge trims (lane-internal; later clips in the lane move; scene length kept) | none (videos past their end: existing hold; loop by duplicating is out of scope) |
| Texts | move/trim (D2 4b) | none |
| Music | trim within the source | none (past the source: Q6) |
| **Scenes** | only cards' length field | drag a scene's end edge (start edge = previous scene's end) |
| **Backgrounds** | — | interval mode: drag a boundary between two items (`overrides[unit].shift`); scene/clip units follow their edges (tooltip says why) |
| **Overlays** | not on the timeline | an Overlays band (rows like the text band, `textTrack` row logic): move and trim edges; clip overlays limited to their clip; scene overlays to their scene |

### 5.3 Scene stretch rules
- **Ripple (default)**: later scenes move by the change; montage-timed texts/layers/text ranges after the edge move (`shiftAfter`); scene-bound ones move with their scene. Music does not move (it is the soundtrack; Q5). **Roll** (hold Alt, or toggle in the band header): the next scene shrinks/grows by the same amount, nothing else moves. No "overwrite" (scenes can't overlap).
- **Inside a stretched generated scene**: first, clips already in the lane but cut off by the scene end (`laneFit.over`) are revealed again (shrinking never deletes clips, so stretch back restores them). Beyond that, per panel, recommended default **draw more media from the panel's source rules** (`continueLane(recipe, panel, seed, used)`: the generator's assignment for that panel, continuing its shuffle, avoiding the scene's current clips — extracted from `buildTimeline`/`autoArrangement`, not rewritten), materialised as clips so preview and export agree. The continuation sequence is computed **once at drag start** and each move takes a prefix of it, so a growing drag only adds clips and never reshuffles; alternative per the panel's uneven policy (`loop` = repeat the lane, `hold` = longer hold on the last clip, `black` = the background shows through). Inserted scenes' panels use the uneven policy (they have no pool). A setting in the band menu: "When a scene gets longer: Add more media / Repeat / Hold / Show background".
- **Scene-bound texts/layers keep their timing relative to the scene start** (seconds from the start do not scale): reading time stays right and positions the user set stay put; texts without `span` already run to the scene end; a text or layer whose end was at the old scene end (within one frame) is extended to the new end ("anchored to the end"). Shrinking clips them at the scene end (not deleted). Fitted texts (`fit`) recompute anyway.
- Shrinking below one frame is refused; locked (owner) scenes refuse.
- `Scene.fixed = true` on stretched scenes (single scenes stop following their lanes).
- **Roll details**: the next scene's start moves; its panels' `offset` grows by the same amount (it starts later in its lanes, so its content stays aligned to the timeline, like an NLE roll), and its scene-bound texts/layers keep their times from its (new) start, with the end-anchor rule above. Rolling past the next scene's length − 1 frame is refused.
- **Undo**: one drag = one undo step with coalesce key `stretch:<dragId>`. Unlike `trimDrag` (which restores only the clip), every move re-applies the edit to the **whole arrangement snapshot taken at drag start** (ripple moves texts, layers and later scenes), and the step label is "Stretch scene" / "Roll scenes".
- Snap: playhead, scene/clip edges, whole seconds (existing snap, Alt bypasses).

## 6. Mixer, estimator, help, protection
- **Mixer**: a "Backgrounds" strip (gain, mute, solo, EQ) shown when any background has `sound`; muted by default.
- **Estimator**: §2.5; title-card time term unchanged; free scenes with panels count like scenes.
- **Help/tours**: help topics "Backgrounds", "Intros, outros and scenes", "Stretching in the timeline"; tooltips for the band, show-through, pause; Quick tour step for Add intro/outro. Quick mode exposes: project background (none/colour/image/video/set with simple random/in-order), Add intro/outro; Advanced: scene overrides, units, filters/transitions/overlays on backgrounds, show-through, pause, sound.
- **Protection**: background media are `layerMedia` items: protected Library items keep `mmlib:` paths, are resolved only while unlocked (`resolveProtected`); a locked area → export refused with the standard locked-media message, preview shows the locked placeholder colour, the Backgrounds band and Replace lists say "locked"; proxies/thumbs follow the protected-cache rules (strict mode refuses staging, as today). Project protection counts include them (via `layerMedia`, once blocker 1 is fixed). In strict mode protected video backgrounds get no proxies (PHASE-D-INTEGRATION hazard 8), so the preview stays on the base colour; the background card and band say "preview unavailable in strict mode" (export still works while unlocked).

## 7. Task breakdown (each a commit with tests + in-app checks)
- **B1 Model and resolver**: `BackgroundRule` in `EffectScopes`, picking-only hash and sub-scope keys, `TitleCard` fields, `Scene.fixed`, `requires` + newer-version guard, normalization (orphan overrides); `usedExtraMedia` used by `editLayers`, `overlayPaths`/`checkInputs`/estimate signatures, `withoutFiles`; `sceneBaseColor` feeding `lookFor`/`sceneGraphRaw`/`sceneKeyOf`/`paint`; `shared/montage/background.ts` (`backgroundTimeline`, units incl. clip-unit minimum, picks, overrides, `coverage`); unit tests (picks stable/saved, not stale after non-picking edits, units, cards resolve to their colour, editing overlays keeps background files, coverage cases, existing projects keep identical keys). No UI.
- **B2 Export of media backgrounds**: background segments (fit/fill/blur, loop/trim/freeze, filters, item transitions, overlay presets), `sceneGraphRaw` base input, keys (test: colour-background and card projects keep identical segment and scene keys), estimator terms. In-app: export a project with an image, a video and a set.
- **B3 Show-through**: spike first (frame comparison + timing at 16/64 panels); then background-slice padding for contain segments and fillers, preview cells drawing the background crop. Parity check export vs preview frames (crossfade and a shaped join between contain and cover clips over a video background). B3b (optional) live background through scene transitions.
- **B4 Preview background decks**: pool, proxies, draw order, pause/preroll, no-WebGL fallback; in-app parity screenshots.
- **B5 Background sound + mixer strip** (+ loudness key test).
- **B6 Background UI**: project and scene cards (Quick/Advanced), sets with weights/no-repeat/units, per-item overrides, protection states, help topics.
- **B7 Free-form scenes**: Add scene anywhere, panels in inserted scenes, templates + Quick Add intro/outro, store wrappers (identical-output tests for title cards), `owner` preserved.
- **B8 Backgrounds band**: view, select, context menu, interval boundary drags.
- **B9 Scene stretching**: edge drags, ripple/roll, lane extension policies incl. `continueLane`, scene-bound text/layer rules, `fixed`, undo grouping; tests for ripple/roll/shrink-restore/undo.
- **B10 Overlays band**: overlay rows, move/trim, clip/scene limits.
- **B11 `qa-engineer` review** of B1–B10 with test/typecheck output; record findings. Then §23 and the D2 close.

## 8. Risks
1. **Stable 1.2 compatibility**: avoided by staying on v4 (additive); 1.2 shows colour fallbacks for media backgrounds and loses nothing on open/save (exception: editing overlays in 1.2 drops background files from `layerMedia`, §1.1). A bump would silently destroy edits in 1.2.
2. **Export cost**: a W×H background decode per scene, and per show-through contain segment; mitigated by per-scene caching, still images, early cropping, and slice padding only where needed. The B3 spike decides between slice padding and in-graph masks. Estimator must show it.
3. **Preview/export parity** of show-through cells. Slice padding keeps the maths trivial; still needs the frame-comparison check in B3.
4. **Video element count** (+2 background decks; no global cap yet — PHASE-D-INTEGRATION hazard; D3 windows multiply it).
5. **Stable picks for clip-change units** when clips are deleted (unit id disappears → a new pick for the boundary; acceptable, documented).
6. **Draw-more-media** must be deterministic during a live drag and must not reshuffle other scenes.
7. Entitlement-locked scenes stored in the project can be edited by hand; Phase E decides enforcement (§4.4).

## 9. Open questions for the product owner (recommended defaults)
1. **Pause when covered**: invisible speed-up resuming in step with the timeline (as written; default on), or a visible "hold my place" pause? → *In step.*
2. **Format**: stay on version 4 (additive) instead of bumping to 5, because a bumped file silently loses all edits in stable 1.2.0? → *Stay on v4.*
3. **Stretched scene content**: draw more media from the panel's sources by default, or repeat/hold/show background? → *Draw more media; per-montage setting.*
4. **Blur letterbox + media background**: blurred bars stay (blur wins) or the background shows through? → *Blur wins; show-through applies to colour bars.*
5. **Music on ripple**: stays put (soundtrack) or moves with the content after the edge? → *Stays put.*
6. **Extending music past its source / looping a piece**: out of scope for this part? → *Out of scope.*
7. **Free-floating background items** (place a background clip at any time, independent of scenes/rules): needed now? → *Not now; rules + per-item overrides cover it.*
8. **Default unit for sets**: per scene, or every N seconds? → *Per scene.*

## 10. Senior-engineer review (2026-11-01)
Verdict: **proceed with changes**; staying on v4 is right. The 1.2.0 analysis was confirmed against `git show v1.2.0:src/shared/montage/migrate.ts` (same regenerate path, no backup for a v5 file; 1.2 also rebuilds the project's top level and has `card`, `layers`, `layerMedia`).

Blockers (all folded in):
1. Background files in `layerMedia` would be deleted by `editLayers`, skipped by `overlayPaths`/`checkInputs`/estimate signatures and ignored by `withoutFiles` → `usedExtraMedia` (§1.1, B1).
2. Whole-rule pick hash would reshuffle sets on any setting change → picking-only hash, sub-scope keys for nested rules (§1.1).
3. Mask/premultiplied maths wrong in limited-range yuv420p → background-slice padding, spike first, in-graph full-range masks as fallback (§2.3, §3.2, B3).
4. Segment padding colour vs scene colour disagree (`lookFor` vs `card.color ?? s.background`) → one `sceneBaseColor` (§1.4).

Recommendations accepted: no covered-range skipping in export v1 (preview-only pause); whole-montage resolution order; clip-unit minimum length and tie rules; `continueLane` computed once per drag and extracted from the generator; whole-arrangement snapshot re-apply for stretch undo; roll's effect on the next scene's offset and texts defined; orphan override cleanup; `requires` added in `normalizeProject`; write `card.color` fallback for inserted scenes; document `Scene.fixed` ignored by 1.2, strict-mode preview limitation, `originalScenes` exclusion.
Deferred: none. Still to measure: slice-padding cost at 64 panels (B3 spike).

## Changes during build
B1 (2026-11-01):
- `backgroundTimeline(picker, scenes, projectRule, fps)` runs inside `resolveEffects` with its Picker instead of a separate `(project, arrangement, batch)` resolver: saved picks, stale handling, batch seeds, Reshuffle and memoisation (`resolvedFor`) come for free, and the result is on the resolved scene as `Scene.bg?: BgItem[]` (absent on the base colour), like `frameLook`. `coverage(scene, ctx)` is a separate pure function (it needs media sizes and panel framing).
- `BgItem` gains `scope` and `u0` (the unit's start frame; `inPoint` = `in` + time since `u0`); `BackgroundRule` gains `minLength` (clip units, default 1 s; not in the pick hash). `bgSourceTime` gives the source time for loop/trim/freeze.
- Interval `shift` is clamped to less than half an interval so boundaries stay ordered.
- Inserted scenes take only their own scene rule (project rule ignored); without one they show `card.color` (identical output for title cards). B7 will need an explicit marker for new scenes that inherit the project background (§4.1).
- Normalization keeps media options with unknown ids (resolving to the base colour at render time) instead of rewriting them, so the pick hash and saved picks stay; malformed options become the base colour in place (index kept).
- Newer-file guard: `newerFileReason` + refusal in `project:save`; a newer file's arrangement is kept when opened. The read-only state in the window comes with B6 (UI). `KNOWN_FEATURES` is empty.
- `sceneKeyOf` adds `['base', colour]` only when `sceneBaseColor` differs from the old `card.color ?? background`.

B2 (2026-11-01):
- A scene's background segment is built from **pieces** (`main/bgSegments.ts`, pure): one per item body plus one per transition between items (mixed from two handle pieces with the clip-join graph, `joinGraph`/shaped masks), each encoded and cached like a clip segment and joined without re-encoding into the scene's file (one piece: that piece is the file). Pieces are keyed only by what changes their picture (file + signature, size, fit, focus for fill, base colour for fit/trim, end, source time, look, overlays + position), so unchanged items and stills shared by many scenes reuse one file. `planJoins` (was the private `plan` in `transitions.ts`) is exported for this.
- Transition handles: the outgoing item keeps playing its source past its end; the incoming item holds its first picture before its start (`bgSourceTime` clamps at the in-point). B4's preview must draw the same.
- **Single-source rules with scene units continue across cuts** (resolver change in `backgroundTimeline`): a `pick: 'single'` media rule at the same scope in adjacent scenes keeps the item's start (`u0`), so a project-wide video keeps playing as §2.1 intends instead of restarting at every scene. Sets still start each picked item at its in-point.
- Overlay presets on backgrounds are laid on the piece by the overlay pass's own graph (`layersPlan`, split out of `prepareOverlays`), on the montage clock; colour items get the rule's filters (they are the picture), the base colour of `fit` bars and after a trimmed end does not (as letterbox bars).
- GIFs are not seeked: decoded from their start and cut (`-ignore_loop 0` when looping). Videos loop past their end with a second `-stream_loop` input after the seeked first pass; frozen past the end shows the source's last picture.
- `graphs.ts` holds the framing/join graph builders shared with clip segments (moved out of `render.ts`, unchanged).
- The estimate's sample (`sampleBatch`) leaves the background out (it times clips and composition); the plan-based estimate costs background segments (`BatchWorkload.backgrounds`), the extra full-size input in composition, presets, and their disk space.

B3 (2026-11-01):
- **Spike done through the app, not a standalone script** (unattended runs may not start FFmpeg or ad-hoc Node scripts directly): slice padding was built first and measured by real exports (1600x900, one 2 s scene of photos, video background; preparation time show-through off → on): 16 panels 0.68 s → 1.81 s, 64 panels 0.60 s → 4.92 s. Most of the 64-panel increase is lost reuse: with colour bars identical photo segments in different panels share one cache file, with slices each panel's segment is its own (position is in the key); the rest is one full-size background decode per segment. Judged acceptable for v1 (this is the worst case: stills, many panels; the estimate predicted 7.0 s and shows it); option A (in-graph masks) not needed. Frame comparison (2 panels, 1280x720): bar pixels equal the background video drawn on its own (mean difference ≤ 0.2 of 255) mid-clip, inside a dissolve and a radial wipe between contain clips, and after the scene cut; with show-through off they keep the base colour. Joins between a contain and a cover clip are covered by the graph tests only.
- Show-through applies to fillers whatever the letterbox; blurred bars stay blurred (Q4). The rule's setting is read through `showsThrough(scene, projectRule)` (the deciding scope of the scene's items).
- Segment key: `bgpad:<background key>,<scene frame>,<x>,<y>,<lane flip>` — the panel's position and the lane flip are added to the plan's `['bgpad', key, sceneStartFrame]`, because the slice depends on them. Mirrored panels in show-through scenes get their own streams (a shared stream would carry the other panel's slice).
- The slice is cropped exactly (`crop …:exact=1`) and flipped like its lane, because the composite flips the whole lane stream; the fitted picture is centred as `pad` centres it. Segments the scene never shows (wholly before the lane's offset or after the scene) keep the colour.
- Background pieces (and the join of multi-piece backgrounds) are now made **before** the clip segments, since slice-padded segments read the finished background segment.
- Preview: `paint` takes a `Backdrop` (colour, optional canvas-sized picture, `through`); cells draw the picture's crop where they filled the colour (dissolve cells, shaped-transition cells), and without show-through cells over a media background fill the colour. The engine still passes the colour: the background picture comes with B4's decks, so the export-vs-preview parity check moves to B4.
- Estimate: `backgrounds.padMpf` (full-size background pixels new slice-padded segments decode), costed at the lane-decode rate in preparation.

B4 (2026-11-01):
- The 2 background elements are a `VideoPool({ single: true })` with 2 slots of one element each (not one slot of 2 decks): each continuous stretch of one video alternates slots, so the current item plays on one while the next stretch is parked on the other, and both sides of an item transition (outgoing playing on, incoming holding its first picture, as B2's handles) or of a scene transition each have their own element. When both sides of a scene transition show the same stretch, the standing side takes the other element; if both are already busy (a scene transition coinciding with an item transition) the standing side shows its base colour.
- The preview draws a background picture exactly when the export makes a background segment: `bgCoversScene` (items cover the scene end to end) and `bgJoins` moved from `planBackground` into `background.ts` and are used by both; `bgFrameAt` and `bgVideoTime` (frame-centre source time, `still` before the start or frozen) are the preview's per-frame plan.
- Pause when covered applies only to a scene on its own (not during scene transitions) and draws nothing while covered (the panels hide it); preroll parks the element at the first uncovered frame from 0.5 s before. `pausesWhenCovered` also keeps the element playing while the rule's `sound` is on.
- Parity measured against the export where the preview draws the background (pixels where show-through on/off differ): 0.1–1.6/255 outside clip dissolves, including a join between a contain and a cover clip under a radial wipe; inside dissolves the difference is the photos' own (also without a background).

B5 (2026-11-01):
- Strip settings live in `AudioMix` as optional `bgGain`/`bgMute`/`bgSolo`/`bgEq` (output-only, no format change); the rule's own `gain` multiplies with the strip. "Muted by default" is the rule's `sound` (unset = silent); the strip itself starts unmuted.
- Solo: the Backgrounds solo silences music, panels and overlays like the music solo does, but counts only while the strip is shown (some rule not off with `sound`), so a solo left on a hidden strip can't silence the mix.
- Sound only where the export draws the background (`bgCoversScene`), so picture and sound agree. Item transitions fade each side within its own item (as clip joins in `audioEvents`), not across the B2 handles; a video continuing across a cut is merged into one event.
- Panel files (`panelProject`) leave the background sound out (whole-frame). `panelProject` keeps `render.effects`, so their picture's background was not looked at here (B11 to check).
- Preview: the `background` channel joins the overlay group bus (no new group meter); the strip meters its own channel.

B6 (2026-11-01):
- The background card lives in Effects (first card, montage and scene scopes; Quick mode: montage scope under More options, kinds only), not in a section of its own: it is an effect category and reuses `ScopeCard`. "None" is the montage scope's Off.
- Choosing a single colour or file drops the set-only fields (unit, interval, weights, no-repeat, every/chance, item overrides, item transitions); a single video then keeps playing across cuts (B2) instead of restarting per interval. Override at a scene copies the inherited rule without its item overrides (unit ids belong to the scope they were made in).
- Per-item own filter is one filter (no stacks) in this UI; the model's `FilterStep[]` allows more.
- Read-only newer files: `OpenedProject.readOnly` (from `newerFileReason`) drives a banner and Save asks for a new name; the state is not kept in the autosaved session (after a restart, Save over the file is refused by the main process as before).
- Inserted scenes: the scene card says the montage background doesn't reach them (B1 rule); B7 adds the marker for new scenes that inherit it.

B7 (2026-11-01):
- The inherit marker is `TitleCard.inherit?: true` (additive; 1.2 ignores it and shows `card.color`). A marked scene without a rule of its own takes the montage rule (scope `project`, so it joins the montage's track); with the montage on None/Off it shows `card.color`, not the base colour ("or a dark colour", §4.2). Title cards made before, and new "Title card" scenes, stay unmarked (identical output).
- Scene functions live in `shared/montage/scenes.ts` (`insertScene`, `removeScene`, `setSceneLength`, `setScenePanels`, moved `retimeScenes`/`shiftAfter`/`keepCards`); templates in `sceneTemplates.ts` as planned. `removeScene`/`setSceneLength` act on inserted scenes only (B9 adds generated-scene stretching).
- "Add panels" is a grid choice in the Add scene form and the Inserted scenes list (none, 1, 2×1, 1×2, 3×1, 2×2, 3×2, 3×3, 4×3, 4×4; `{kind: 'grid'}` layouts, since `auto-grid` only allows 1/2/3/4/8), plus "Arrange" opening §22c layout editing on the scene, instead of the Layout section's picker (which edits the montage's layout settings). Changing the grid keeps panels by index with their clips and drops texts/overlays on removed panels.
- The "Add title card" button became "Add scene…" in the Titles section (kinds Title card / Intro / Outro / Break / Empty scene); Quick mode has Add intro / Add outro beside it. The timeline's Scenes row (shown with 2+ scenes) has Add scene before/after (empty 3 s scene, inheriting) and Remove this inserted scene, Advanced only.
- Intro and outro carry a scene-transition override at their own scope (fade through black, 1 s): it plays when a scene comes before them (always for an outro; for a second intro); the first scene of a montage has no incoming transition, so an intro at the start shows its title's 0.4 s fade-in only.
- Panel files (`panelProject`) show inserted scenes with panels as their plain background (their panels belong to the whole frame); the estimate counts their panels (`!card || panels.length`).

B8 (2026-11-01):
- The band reads the resolved arrangement through a pure `backgroundBand` (`shared/montage/bgBand.ts`), not a separate resolver: blocks are the resolved `Scene.bg` items; a scene without items shows one "none" block that selects the scope deciding it (its own Off, else the montage).
- "Change source" is per item ("Use a colour here…" / "Use a file here…" write `overrides[unit].source`; "Back to the picked background"); changing the rule's own sources stays in the card ("Edit … background"). "Own filter" is a second menu in the same place (the context menu has no submenus), one filter as in the card.
- Reshuffle this item / this scene needed a narrower reshuffle: `ReshuffleScope` `{kind:'background', units}` re-picks only background scope keys of those units (the Picker's `fresh` test also receives the scope key), so a scene's clip filters and transitions keep their picks.
- Filmstrip = the file's one thumbnail repeated, only at ≥ 100 px/s (one thumbnail per file exists; at fitted zoom one thumbnail plus the name).
- Click on a block opens its card through `focusBackground` (Effects switches scope and scene, the section opens), rather than a selection the Effects panel follows.
- The band is shown in both modes (Quick: view and click to the montage card; editing from the menu and boundary drags only in Advanced).

B9 (2026-11-01):
- Edges are dragged in the Scenes row, which (as before) shows with 2+ scenes; a single-scene montage has no scene edge to drag (its length follows its lanes unless `fixed`). Only end edges: a scene's start edge is the previous scene's end.
- **Alt flips ripple/roll** (§5.3), so it does not bypass snapping for scene edges; the Snap toggle does. The roll toggle is the "Scenes" label (click; "Scenes ⇄" when on) and a Scenes-row menu item; not saved.
- The setting is `Arrangement.stretchFill` (`more` | `loop` | `hold` | `black`, unset = more; kept on regenerate), chosen in the Scenes-row menu. `more` falls back to the montage's uneven policy (`render.unevenMode`, 'stretch' as hold) when a panel has no sources (inserted scenes, empty pools); empty panels stay empty.
- `continueLane(recipe, scene, panel, seed, used, seconds)`: fixed layouts use `laneLists` (the assignment + shuffle part of `buildTimeline`, extracted unchanged, same rng order); automatic layouts use the library in order (the generator's `Feed` list) and the scene's panels take turns with the new items. The project seed is used (batch shuffles are not followed). Items the scene shows are avoided first, then the list goes round again. `planStretch` caches each panel's sequence for the drag (lazily extended; the sequence is deterministic, so extending keeps its prefix).
- Roll moving the next scene's start earlier lowers its panels' `offset`, clamped at 0 (no lane before 0): its lanes then fall short at the end and get the fill policy.
- Scene-bound overlays (not clip overlays) and texts with a `span`: ending at the old end (within half a frame) → end at the new end; running past a shorter scene → cut at its end (so a later stretch extends them, as anchored). Texts without `span` already run to the scene end. A single-block title whose `perBlock` equalled the scene length follows it (the inserted-scene Length field's rule).
- The timeline's zoom holds during the drag (found in the app: at fitted zoom the refit moved the edge away from the pointer).

B10 (2026-11-01):
- Rows are worked out by `layerRows` in a new `shared/montage/layerTrack.ts` (as `trackRows` does for texts) rather than inside `textTrack.ts`: one row per layer, no expanded rows (a layer has one showing). The band is its own band between Music and the texts (up to 3 rows, scrolls), not rows mixed into the text band.
- "Limited to" means the whole bar stays inside: a move keeps the shown length and clamps (a bar filling its clip/scene/montage can't move, only be trimmed); panel layers count as scene overlays (their scene is the range). A moving picture that disappears at its end can't be trimmed past its clip.
- A start trim doesn't change the layer's `in` point (it is a look key shared by linked copies); the picture starts from its in point at the new start, as when the start is typed in the Overlays panel.
- Click selects the layer (the Overlays panel follows); no context menu in the band (not in B10's scope).

B11 (2026-11-01):
- `qa-engineer` review of B1–B10: no blockers. Panel files (`panelProject`) now drop the background rules (montage and scenes), not only the sound: the background is whole-frame, so a panel file shows the base colour behind its panel (B5's open note).
- One interval default, `BG_INTERVAL` = 4 s (`background.ts`), shared by the resolver, normalization, the card (which showed 5 s) and the band.
