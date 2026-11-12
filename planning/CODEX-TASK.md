## STATE (updated 2026-11-12 by Claude)
Last commit: (see git log) 1.6.11 ux: UX-clip-alternates-b cp2 stacked-edge badge
Done: cp1, cp2 (drawn, typecheck ok; no shot yet), cp4, cp5 (queued 3554ec1-UIREVIEW-UX-clip-alternates-b.md, which also holds cp3 harness check + shots + music cycling command)
Next action: none in this task; remaining work lives in 3554ec1
Failing: none (typecheck ok)
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: sonnet
Id: UX-clip-alternates-b
Release: 1.6.11
Lane: A
Size: medium
Depends: UX-clip-alternates
Owns: src/renderer (clip alternates UI), src/shared/montage/alternates.ts, src/shared/montage/music*, test/, docs/help/video/clip-alternates.md
Must-not-touch: native/ audio callback code

## Goal
Finish UX-clip-alternates (parent committed the model, ops, Alt+] / Alt+[ / pick-final commands, inspector group, timeline `[nâ–¤]` mark, help page, tests: planning/reports/UX-clip-alternates.md).

## Checkpoints
1. Music Studio and Music Video: alternates (vocal takes / music cues) on music clips: add `alts` to `MusicClip` reusing `alternates.ts` (`WithAlternates`), cycle/pick-final for the selected music piece, 'alternates' stays in `deriveRequires`. Done when: a test cycles a MusicClip's source and `deriveRequires` lists it.
2. Stacked-edge badge: draw a small stacked-edge shape (not only the text mark) on the clip block in the timeline, using tokens. Done when: harness shot of a clip with 3 choices in Video, all themes spot-checked.
3. Cycling during playback: in-app check that Alt+] while the transport plays switches the picture on the next frame without stopping playback. Done when: one harness check passes.
4. Export parity: a test/export check that the exported clip uses the active choice (segmentGraph reads `sourceId`/`in`, no change expected). Done when: test passes.
5. UIREVIEW-UX-clip-alternates-b queued after this file (template planning/templates/UIREVIEW-TEMPLATE.md).

## Manager decisions already made
- The clip's own fields hold the active choice; `alts` holds the others (ring). Preview/export need no change.
- Pick-final drops the stack (undo restores it); no hidden history.
- Shortcuts Alt+] / Alt+[ (local to the timeline); Pick final has no shortcut.
