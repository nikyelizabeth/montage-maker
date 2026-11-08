# Interaction guidelines for the suite (UX-1..12)

2026-11-06. Design contract from current source audit, not a claim that future studio UI exists. Use the shared [concept model](concept-model.md) and current command/Inspector/component/token families. A studio-specific variant needs a written reason and a consistency test. New controls must be real and ship help; preserve prior behavior/data when migrating.

## Audit and known differences

Audited renderer styles.css, selection/musicSelection/project/commands stores, InspectorShell/Group, tooltip helper, shared commands/shortcuts/accelerator/workspace/workspaceMode and music Inspector kinds. This is a source audit; visual feel, screen-reader and real hardware testing are not inferred.

| Area | Current behavior / evidence | Required rule and remaining gap | Fix milestone |
|---|---|---|---|
| Tokens | styles.css/shared appearance define light/dark/accent/focus/media/status tokens; appearance test checks values | Reuse tokens; complete shared component catalogue/type/spacing/motion system and new-hardcode ratchet |1.6.12 UX-2/12 |
| Commands | shared commands static descriptors; renderer binding registry; scope/focus dispatch; main rechecks security | One command identity across menu/palette/shortcut/context; future commands register only with working handler |1.6.12+; search foundation1.6.13 |
| Selection | Video selection has scene/panel/clip key and range anchor; Music separate clip/track store | Same gesture semantics with typed address adapters; shared family does not force destructive model conversion |Music1.6.12; each core |
| Inspector | Selection-kind/category/search/pins presentation registry; sections own commands/undo | Register actual kinds, mixed values/reset/search consistently; retain every moved control |Each touched release |
| Docking | workspace VIEW_READY deliberately excludes blank arrangement/musicMixer; enabled future kinds empty | No empty detached bodies; state/selection/undo share editor authority; implement carried panels before exposing |CARRY-5 in1.6.9 |
| History | Project uses Immer patch transaction path; Music pure commands/batches | Shared action labels and cross-studio one-action transaction; persistent snapshots remain separate |1.6.12; data foundation/gates |
| Complexity | Quick/Advanced video flow and workspace presets exist | Quick/Standard/Pro is a target; do not relabel today's app as full three-level implementation |1.6.12 foundation; each core |
| Navigation | Video/Music/Combined views and flags exist; Documents tab absent in1.6.6 QA | Extend one nondestructive studio switcher/project navigator to seven studio destinations only as working cores arrive |before1.6.17; each core |
| Background work | Existing jobs/scheduler handle current work | Activity centre unifies real jobs/recordings/scans/backups with privacy/cancel semantics, not a fake list |1.6.12 UX-8 |
| Accessibility | Labels/focus patterns exist in components; no whole-suite assistive-tech evidence | Real screen-reader sessions and keyboard/list alternatives for canvases |Music1.6.12; each core QA |
| RTL | No full mirrored-suite evidence in audited code | Logical layout properties, directional icon policy and text/bidi rules below |1.8.11 localization |
| Responsiveness | Some view-specific behavior; no large-fixture unified interaction baseline claimed | Measured interaction budgets/virtualization for all required fixtures |1.6.12 budgets; each core |

## Interaction patterns, examples and QA

| Pattern | Rule and concrete example | QA evidence |
|---|---|---|
| Selection | Click focuses/selects one item; Ctrl/Cmd toggles; Shift extends from stable anchor in current order; marquee previews bounded set; Select All stays in active scope. Selection is view state, never permission. Example: select three clips without changing audio. | Mouse/keyboard parity, range after reorder, removed-id pruning, text-field focus, accessible count and save hash unchanged |
| Drag/drop | Preview target and copy/live-link/move outcome before commit; Esc cancels; one undo per accepted drop. Show supported modifier convention in UI; do not silently move originals or cross profiles. Example: Send-to song audio previews live link versus copy. | Invalid/stale/locked targets refuse without loss; cancel leaves history unchanged; undo/reopen preserves both source and result |
| Undo/history | Use same registry/path and verb-based label; coalesced slider drag is one action. Ephemeral preview cancels with Esc. Example: "Change gain" rather than private unnamed state change. | One-step undo/redo across affected studios; text field keeps text undo; background completion cannot overwrite newer edit |
| Timeline | Shared zoom-to-pointer, horizontal time scroll, explicit snap state, consistent playhead/marker/trim handles and units. No second clock; source Player never moves project playhead. Example: trim previews exact range and commits one edit. | Pointer/keyboard equivalence, fractional fps/sample anchors, snap toggle, bounds, playback/export sync |
| Inspector | Consistent categories/search/pin/reset; mixed values explicitly shown; edit one property only on compatible items. Example: reset opacity never resets trim. | Mixed selection, disabled reason, undo labels, dock/detach and property preservation |
| Shortcuts | Registry is authoritative, platform formatting shared, workspace keys resolved by focus in Combined. Typing owns text keys; bare Delete/Space never global destructive shortcuts. | Run validateCommands; test typing/unlocked/workspace/pop-out scopes; verify actual handler and main authorization |
| Tooltips | Name + formatted shortcut + one-line purpose; contextual help page where available. Do not disclose protected names. | Hover/focus parity, correct shortcut after binding, no clipping, help link current |
| Panels/layouts | Shared title/menu/close/detach affordances, restorable per-profile view preferences; no blank/fake windows. | Resize/DPI/keyboard focus, detached selection authority, missing monitor recovery; content hash unchanged |
| Dialogs | Focus entry/trap/return, labelled controls and explicit primary action; Esc safely cancels where possible. Destructive operation previews effects and confirms. | Keyboard-only traversal, screen reader announcement, failed save keeps data, recording Stop remains accessible |
| Notifications | One severity/action language and privacy-preserving Activity link; persistent failure actionable, no endless duplicate toast storm. | Lock/decoy hides protected content; progress/error/cancel distinguish real outcome |
| Empty/loading/error | State what is available and give working action/retry; loading never looks like an empty Library. Unsupported capability has explanation. | Failed read not empty success; retry idempotence; no inert feature exposed |
| Context menus | Same command id/label/shortcut/enabled reason as menu/palette; context sets scope but not permission. | Multi-selection, keyboard menu key, stale/locked context, no unauthorized action |
| Accessibility | Semantic controls, visible focus, adequate contrast, reduced motion, explicit selection/error/status announcements; not colour alone. | Actual screen-reader/keyboard sessions with tool/version recorded, not labels-only assertions |

## Quick / Standard / Pro (UX-3)

Standard is the future default; Quick guides essential controls/templates and Pro exposes advanced/custom capabilities. Per-studio/per-panel/per-profile preference never modifies content, disables existing data, deletes custom routing or hides that a Pro value is modified. Quick shows a modified indicator and a route through search/Inspector to inspect/change it. Unavailable capabilities stay unavailable in every level; Pro is not a licence or authorization bypass. Changing level while recording must not alter capture or move focus away from Stop.

## Suite navigation and Activity (UX-7/8)

One project can contain Video, Music, Image, Live, Capture, Documents and the shared Library workflow; Combined remains a coordinated Video/Music view, not a conversion or separate project. A studio switcher and project navigator show existing content/links, with "Open this song's video" style actions. Do not add a seventh destructive project-type selector. Switch only presentation, preserve unsaved work/selection where valid, and initialize only needed services. Unimplemented studios stay honestly unavailable; do not expose empty placeholders as finished destinations.

Activity aggregates existing job identities for render/export, AI, indexing, recordings, uploads/streams, plugin scans, migrations and backups. It shows actual progress or an indeterminate state, priority, available pause/resume/cancel, result/error/history and link to the owning view. A job that cannot safely pause says so; cancel is distinct from completed. Recording Stop/panic stays immediate and independent. Protected jobs use neutral labels while locked and never leak hidden-profile history. Activity consumes the job/supervision contract; it is not a second executor.

## Responsiveness and accessible canvases (UX-9/10)

Measure input-to-feedback and scroll/zoom fps on2,000-clip timelines,200-track mixers,100,000-asset Libraries,200-layer100MP images and500-page documents. Record reference PC, view/canvas size, DPR, versions, warm/cold state, p50/p95 and memory with budget provenance. PQ-9 budgets are a regression ratchet; no fabricated numeric target/pass. Virtualize lists/trees and canvas visible ranges, progressively decode/render with cancel/stale-generation checks, and keep selection/focus stable outside the visible viewport. Work occurs off the input/RT thread; show prompt acknowledged progress before long tasks without lying about completion.

Timeline, piano roll, waveform, mixer meter and image canvases require full keyboard editing plus accessible list/table equivalents exposing meaningful items/values and operations. Text alternatives share selection/operations, never a second model. Screen reader fixtures: NVDA/Narrator on Windows, VoiceOver on macOS, Orca on Linux where feasible; record unavailable platforms honestly. Verify focus restoration after virtualization/dialogs/docking and reduced motion under live updates.

## RTL and visual identity (UX-11/12)

Use CSS logical properties for panels/spacing and bidi-aware labels/text. Mirror navigation/reading-direction controls and only icons whose semantic direction follows reading order; playback/time direction and coordinates remain explicit and consistent (time increases left-to-right unless a separate tested time-direction preference exists). Do not mirror audio channel identities, numeric units, source image pixels or project content by changing UI locale. Mixed Arabic/Hebrew/Latin/emoji text uses the shared TextSpec/layout backend; caret/selection and tooltip placement require real tests. Full UI mirroring lands with localization1.8.11.

Reuse current appearance tokens for background/panel/border/text/muted/accent/focus/status/media colours. Studio accents identify context without replacing meaning or introducing private palettes. One icon family, documented type/spacing scale and motion rules belongs in UX-2 catalogue; no new one-off component copy when a shared control exists. Reduced motion removes nonessential transitions; status remains readable without animation/colour. UI tokens never change preview/export artwork colour. New token/component exceptions need written purpose and review; no speculative redesign of working flows.

## Vocabulary and QA consistency checklist

Use source/asset/clip/layer/track/document/workspace/preset/recipe/snapshot/cache exactly as concept-model.md defines. Use "Private Browsing" and "Private window". "Save a copy", "live link", "freeze", "revert to source" and "undo" state distinct outcomes. Call unavailable output unsupported rather than pretending success. Display units and named undo actions consistently.

For every UI release: compare the changed pattern in two relevant studios; registry/shortcut/focus/typing consistency; selection/range/mixed Inspector; one-action undo/redo; Quick hidden-modified-data access; dock/detach/restore/DPI; keyboard/list/screen-reader/reduced-motion; RTL where supported; empty/loading/error/cancel; Activity privacy and immediate Stop; real protected save/close/reopen and no video-only engine start; help links/screenshots; large-fixture responsiveness budgets and previously passing journeys. Record pass/fail/untested with artifacts and a fix release. No source audit alone satisfies this runtime checklist.

The full audited shortcut map follows and is generated from the actual command registry, including local/scoped bindings. No new shortcut is prescribed outside that registry.

## Audited shortcut map (2026-11-06)

Registry validation problems: 0 (none found in static scope validation; component-local conflicts still require runtime QA).

| Command | Keys | Scope | Dispatch |
|---|---|---|---|
| file.new | Mod+N | global | registry/global dispatcher |
| file.open | Mod+O | global | registry/global dispatcher |
| browser.newPrivateWindow | Mod+Shift+N | global | registry/global dispatcher |
| browser.history | Mod+H | global | registry/global dispatcher |
| file.save | Mod+S | global | registry/global dispatcher |
| file.saveAs | Mod+Shift+S | global | registry/global dispatcher |
| file.rename | F2 | global | registry/global dispatcher |
| security.lockNow | Mod+L | global | registry/global dispatcher |
| edit.undo | Mod+Z | global | registry/global dispatcher |
| edit.redo | Mod+Y, Mod+Shift+Z | global | registry/global dispatcher |
| studio.video | Mod+Alt+1 | global | registry/global dispatcher |
| studio.music | Mod+Alt+2 | global | registry/global dispatcher |
| studio.combined | Mod+Alt+3 | global | registry/global dispatcher |
| music.playStop | Space | music | registry/global dispatcher |
| music.loopToggle | L | music | registry/global dispatcher |
| music.locateBack | Left | music | registry/global dispatcher |
| music.locateForward | Right | music | registry/global dispatcher |
| music.metronomeToggle | C | music | registry/global dispatcher |
| music.tunerToggle | Mod+Alt+U | music | registry/global dispatcher |
| music.deleteClips | Delete | music | component-local |
| view.fullscreen | F11 | global | registry/global dispatcher |
| help.tutorial | F1 | global | registry/global dispatcher |
| search.open | Mod+Shift+P | global | registry/global dispatcher |
| preview.playPause | Space | global | component-local |
| preview.stepBack | , | global | component-local |
| preview.stepForward | . | global | component-local |
| timeline.split | S | global | component-local |
| timeline.bladeSelected | Mod+K | global | component-local |
| timeline.bladeAll | Mod+Shift+K | global | component-local |
| timeline.bladeTool | C | global | component-local |
| timeline.delete | Delete | global | component-local |
| timeline.rippleDelete | Shift+Delete | global | component-local |
| timeline.duplicate | Mod+D | global | component-local |
| timeline.copyAttributes | Mod+Alt+C | global | component-local |
| timeline.pasteAttributes | Mod+Alt+V | global | component-local |
| timeline.selectAll | Mod+A | global | component-local |
| timeline.addMarker | M | global | component-local |
| timeline.nextMarker | Alt+Shift+Right | global | component-local |
| timeline.prevMarker | Alt+Shift+Left | global | component-local |
| timeline.addKeyframe | K | global | component-local |
| player.playPause | Space, K | global | component-local |
| player.stop | X | global | component-local |
| player.next | PageDown, N | global | component-local |
| player.previous | PageUp, P | global | component-local |
| player.seekBack | ArrowLeft | global | component-local |
| player.seekForward | ArrowRight | global | component-local |
| player.stepBack | , | global | component-local |
| player.stepForward | . | global | component-local |
| player.slower | [ | global | component-local |
| player.faster | ] | global | component-local |
| player.mute | M | global | component-local |
| player.volumeUp | ArrowUp | global | component-local |
| player.volumeDown | ArrowDown | global | component-local |
| player.loop | L | global | component-local |
| player.abRepeat | A | global | component-local |
| player.clearMarks | Shift+X | global | component-local |
| player.repeatAll | R | global | component-local |
| player.shuffle | Shift+S | global | component-local |
| player.queue | Q | global | component-local |
| player.audioTrack | Shift+A | global | component-local |
| player.subtitles | T | global | component-local |
| player.normalize | Shift+N | global | component-local |
| player.compare | Shift+C | global | component-local |
| player.compareLayout | Shift+L | global | component-local |
| player.compareAudio | Shift+B | global | component-local |
| player.fullscreen | F | global | component-local |
| player.fit | V | global | component-local |
| player.zoomIn | +, = | global | component-local |
| player.zoomOut | - | global | component-local |
| player.info | I | global | component-local |
| player.close | Escape | global | component-local |
| player.markIn | Shift+I | global | component-local |
| player.markOut | Shift+O | global | component-local |
| player.captureFrame | C | global | component-local |
