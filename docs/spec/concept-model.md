# Shared creative concept model (SP-2)

2026-11-06. Status: design contract, not a new engine or a project migration. This spec aligns terminology, adapters and UI families. Existing models remain authoritative until their owner-approved migration gates pass. Sources: suite principles, workspaces and UX system addenda; current release assignments are in RELEASE-MAP.md.

## Current code audit

| Existing implementation | Reuse and observed limit |
|---|---|
| `src/shared/music/model.ts` | Versioned music section inside the existing project, stable track/clip ids, pure `MusicCommand` and `applyMusicCommand`, unknown-field retention and refusal of unsupported data. Track type names are not evidence of enabled MIDI/instrument UI; `EDITABLE_TRACK_TYPES` remains audio. |
| `src/shared/music/midi.ts` | Versioned tick-based MIDI clips/notes/controllers with caps and validation. Persistent model availability is separate from recording, instrument and piano-roll implementation. |
| `src/shared/montage/model.ts` | Video scenes, panels and clip uses with source ids, per-use crop/transform/effects and seconds-based legacy timing. Preserve old files; adapters must state units explicitly. |
| `src/shared/music/automation.ts` | ARCH-2 pure curve evaluation, absolute samples or musical ticks, keyframe easing/ranges reused from montage keyframes, sample/frame conversion via timebase. Reuse rather than creating per-studio interpolation math. |
| `src/shared/vor/types.ts`, `registry.ts`, `plan.ts` | Visual operation descriptions, units, versions, backend capabilities, parity fixtures and render-plan IR. Registry comments explicitly say descriptive Stage A; this is not the universal edit-command executor or a shipped GPU compositor. |
| `src/shared/inspector.ts` | Presentation-only selection-kind/category/section registry, search/pins/profile view preferences. Existing section controls retain commands and undo. |
| `src/shared/music/inspectorKinds.ts` | Music project/audio track/audio clip kind registration through the same Inspector registry. Further kinds must register when their actual screens exist. |
| `src/renderer/src/components/InspectorShell.tsx`, `InspectorGroup.tsx` | Existing shell/group family and per-profile view preferences. Docked/detached presentation must share state and retain controls. |
| `src/shared/music/derivedAudio.ts`, `sources.ts` | Nondestructive derived audio plans, batch edits and source references/content hashes. Durable suite-wide recipes and retained actual outputs are not established by these helpers alone. |

Missing: a fully shared layer/document graph, cross-studio selection address, uniform mask/effect/preset storage, universal operation log and durable recipe schema. Image, Live and structured Documents are upcoming capabilities. No universal command/persistence system is claimed implemented by this specification. Existing source refs may contain absolute local paths; the future ids/resolver contract does not imply an existing path-free migration.

## Identity, timing and containment

Concept addresses are serializable values: `{ projectId, documentId, kind, itemId }`, with a bounded optional sub-item address such as a note id, property id or document text anchor. They identify content, never grant access. Resolve through the authorized profile/project context; a foreign profile reference fails without revealing its name. Do not store DOM references, process handles or IPC objects in the product model.

Each item keeps its stable id through rename/reorder/view switching. Duplicating content allocates a new id and records provenance; undo restores original ids. Copy and live-link are explicit distinct operations. Containers reject cycles, invalid parents and unresolved references without deleting opaque content. Unknown/newer formats are preserved or refused safely; no best-effort destructive repair.

A project is one container with studio documents/sections and one save/recovery boundary. A workspace is a view of that content. Switching workspace or Quick/Standard/Pro level changes no project data and starts no audio service for a video-only project. Presentation preferences belong to the authorized profile view state, not the creative operation history.

Time values always carry a timebase: integer samples, musical ticks anchored to the tempo map, or rational video-frame positions. Legacy seconds retain their versioned interpretation. Convert through ARCH-1/2 utilities at explicit boundaries; never guess units or use renderer wall time as the audio clock. Musical vs absolute anchors survive tempo edits by their declared rules.

## Definitions, model contracts and UI families

| Concept | Shared contract | UI family and studio use |
|---|---|---|
| Layer / track | Ordered addressable content container with explicit parent, enabled/locked state and kind-specific payload. Audio routing differs from visual stacking and must not be conflated. | Shared header/list/tree, rename/colour/lock/visibility affordances; Video layers, Music tracks/buses, Image layers, Live scene sources. Document blocks adapt hierarchy without pretending to be audio tracks. |
| Keyframe / automation | Versioned typed property target, anchor, ordered points, units/range/easing; deterministic evaluation on shared clock. | Shared property control, keyframe indicator and curve editor primitives. Audio and visual consumers share semantics; backend capability/refusal is explicit. |
| Effect stack | Ordered versioned processor instances, stable instance ids, parameters, enabled/bypass, declared capability, latency and safety. | Shared stack rows, bypass/reorder/reset/preset controls. Visual VOR definitions and native DSP adapters keep separate typed execution contracts. Unsupported effects stay preserved and visibly unavailable. |
| Preset | Versioned parameter/template data plus type/schema, provenance/licence and dependencies; no executable payload. | One searchable preset browser with typed registries and previews. Apply previews a validated operation; parameter-only apply does not import arbitrary files or alter routing silently. |
| Mask | Addressable coverage data/recipe with coordinate space, transform, range and combination mode. | Shared mask list/refine/combine controls, with kind-specific canvas tools. No duplicate per-studio mask algebra; colour/alpha semantics follow shared foundations. |
| Blend mode | Versioned registered visual operation with explicit colour/alpha semantics and backend capability. | Shared labelled selector and preview; never repurpose it as audio routing/mixing. |
| History / undo | Validated content operations scoped to the active project/document, named by user action; atomic batches restore all affected content. | Shared undo/redo vocabulary and History list. Cross-studio actions are one transaction, not independent undo steps in each pane. |
| Snapshot / version | Named persistent content checkpoint with base/version/identity and recoverable storage; not merely an undo cursor. | Shared compare/restore/branch-copy family; restore previews a diff, keeps the current recoverable state and commits through operations. |
| Marker | Stable id, label/colour, optional range, explicit timebase and document/subject reference. | Shared marker list/search/edit primitives; capture/stream/song/video markers resolve to the same production clock. Existing marker models require adapters before shared persistence. |
| Selection | Ordered typed addresses plus focus/anchor and scope; transient view state, never an authorization token. | Same click/toggle/range/marquee/keyboard patterns, accessible list equivalent for canvases. Delete affects only explicit selection in its active scope. |
| Inspector | Kind registration resolves categories and existing sections; controls produce commands rather than mutate hidden state. | Existing Inspector shell/group/search/pin family. Mixed values show mixed state; changing one field edits only that field on compatible selected items. |

## Operation and UI rules

Commands carry a stable action name and typed payload, validate preconditions and capabilities before mutation, and return explicit errors. Unsupported scope, stale source generation, unavailable backend or a locked profile leaves data intact. Content edits go through the existing authorized command path; VOR describes visual rendering and cannot substitute for command authorization. Future operation-log adoption needs its own gates.

Gesture previews are ephemeral. Esc cancels without a history entry; commit makes one bounded action such as "Move 3 clips", "Apply colour preset" or "Change gain". A long job publishes no document edit until its output is verified and durably referenced; completion after a project switch, lock or stale target is rejected or retained safely for explicit review. Recording Stop and panic remain immediately reachable and cannot wait on a modal or remote job.

Shared shortcuts use the existing command registry and context routing. Undo/redo, copy/paste, search, Escape and selection gestures mean the same action in every studio; platform Ctrl/Cmd conventions apply. Text editing owns text shortcuts while focused; canvas actions never steal typed text or delete project content from a text field. Conflicts and inaccessible commands are QA failures. Exact keyboard mappings and patterns are owned by the UX guidelines task; this spec does not invent a competing registry.

Tooltips contain name, shortcut and purpose. Labels say "Private Browsing" / "Private window". Quick mode may reduce controls but must show a modified indicator for hidden Pro settings and make data reachable by search. Never replace a real control with an inert imitation.

## Glossary and reuse by milestone

**Source** is the immutable imported/captured original; an **asset** is identified content plus metadata; a **clip** is a timed use; a **layer/track** is a container; a **document** is an editable unit within the project; a **workspace/studio** is a view/tool context; a **preset** is reusable settings; a **recipe** records derivation; a **snapshot** is a named checkpoint; a **cache** is disposable only when another verified usable copy/recipe policy allows it. "Revert to source" and "Undo" have distinct scopes.

- Music 1.6.7..12: reuse music pure commands, timebase, automation, Inspector kinds and atomic batches. New editing controls require working playback/recording paths and real save/reopen/help evidence.
- AI 1.6.13: shared analysis references and derived recipes; validated previewed actions, no private edit executor.
- Colour/effects/compositing 1.6.14..16: extend VOR capability/version/parity contracts and shared effect/mask/curve/Inspector families; no production GPU migration without gate approval.
- Capture 1.6.17: shared assets/markers/Activity, recording-safe writer gate, encrypted protected output; immediate Stop.
- Documents 1.6.18: operation adapter and stable links, G-DOCS editor adoption and shared TextSpec; an editor-private save/history system cannot bypass project storage.
- Live 1.7.0/1.7.1 and Image 1.7.2/1.7.3: reuse the same layer/effect/preset/selection/Inspector families with written reasons for any studio-specific gesture. Capability differences stay explicit.
- Depth rounds: shared markers/versions/derived assets and universal production events remain the integration boundary. Every migration preserves unknown content and follows PQ-2 and applicable owner gates.

## Acceptance for implementing tasks

Verify equivalent gestures/terminology and command labels in two relevant studios; mixed selections; focus/keyboard/accessibility; dock/detach state; atomic cross-studio undo/redo; save/close/reopen content identity; failed/stale/locked operations leaving content intact; unknown/newer section preservation; video-only not starting audio; protected profile/decoy isolation; Preview/Export parity where rendering changes. Every exposed feature ships truthful help and harness screenshots. Record actual results; this design spec itself claims none of these runtime tests passed.
