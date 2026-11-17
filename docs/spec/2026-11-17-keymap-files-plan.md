# TL-keymap-files — bounded patch plan (CP1 audit)

Date: 2026-11-17. Lane B. Depends: TL-keymap-core (done). Agent: cursor.

## Verified already (do not redo)

| Symbol / behaviour | Where | Tests |
|---|---|---|
| Persistence shape `KeymapState` v1, `cleanOverlay`, `parseKeymapState`, hydration (decoy-safe) | `src/shared/keymap.ts` | `keymap.test.ts` |
| Live store, editor import/export UI, 6 `KEYMAP_PRESETS`, `importKeymap` / `exportKeymap` / `findConflicts` | `src/renderer/src/store/keymap.ts`, `ShortcutsDialog.tsx` | `keymap.test.ts` |
| Reserved / rebind refuse, pop-out effective map | `src/shared/shortcuts.ts` (TL-keymap-core / -b) | `shortcuts.test.ts`, harness `tl-keymap-core-b.mjs` |
| Profile settings `ui.keymap` via `normalizeUi` → `parseKeymapState`; encrypted with profile (`writeAppJson`) | `src/main/settings.ts` | hydration tests in `keymap.test.ts` |

## Missing vs TL-keymap-files acceptance

1. **Untrusted JSON file path** — renderer `importKeymap` caps text at 200_000 chars and refuses conflicts, but lacks: stricter byte/string-length caps, explicit refuse of `__proto__` / `prototype` / `constructor` keys and path-like schema fields, and a **preview** result that surfaces conflicts without applying.
2. **Atomic apply / undo / reset** — no shared session helper that snapshots the prior map, applies a previewed import, undoes to the snapshot, or resets to the Montage default preset.
3. **Own five mapping tables** — task asks Montage, Premiere-like, Final Cut-like, Resolve-like, Ableton-like (neutral UI names, no manuals). Renderer today has six presets (default, video-nle, color-timeline, pro-audio, music-production, session-loop). Canonical **five** tables belong in shared (`shortcuts.ts` under Owns); UI wiring of the dialog remains TL-keymap-ui.
4. **Settings load path** — `normalizeUi` should use the hardened file/settings parser so malformed/oversized/prototype keymap blobs never stick in memory from disk.

## Narrowed Owns (activation)

- `src/shared/shortcuts.ts` — file caps, hardened parse/preview, apply/undo/reset session, five preset tables
- `src/main/settings.ts` — `normalizeUi` uses hardened keymap accept
- `test/shortcuts.test.ts` (+ assertions that cover malformed/oversized/prototype)
- `docs/spec/2026-11-17-keymap-files-plan.md`, `docs/help/settings/keyboard-shortcuts.md`, `docs/roadmap/TL-TRACEABILITY-1.8.1.md`, `docs/help/COVERAGE.md` / README if needed, report under `planning/reports/`

Must-not-touch remains: renderer store/dialog (TL-keymap-ui), `src/shared/keymap.ts` (Overlap-ok would allow additive only; not required if shortcuts wraps it), runner, stable.

## Five preset tables (canonical ids → neutral names)

| Id | Neutral name | Inspired-by (docs only, never UI) | Overlay source |
|---|---|---|---|
| `default` | Default (Mirage) | Montage | `{}` |
| `video-nle` | Video NLE | Premiere-like | existing video-nle overlay |
| `color-timeline` | Color timeline | Final Cut-like | existing color-timeline overlay |
| `page-timeline` | Page timeline | Resolve-like | **new** own overlay (blade B, selected blade Mod+B, ripple Shift+Delete, redo Mod+Shift+Z) |
| `music-production` | Music production | Ableton-like | existing music-production overlay |

Extra renderer presets (`pro-audio`, `session-loop`) stay until TL-keymap-ui; this task does not remove them (Overlap-ok / additive).

## Fixture assertions (CP2 must make these pass)

1. Oversized text (> `KEYMAP_FILE_MAX_CHARS`) → preview/import refuse.
2. JSON with `__proto__` / `constructor` at root or overlay → cleaned/refused; no polluted object.
3. Path-like fields (`path`, `file`, `href`, `url`) on the root object → refuse (strict schema).
4. Wrong `version` / non-object / executable-looking values → refuse or empty overlay only via existing clean.
5. `previewKeymapFile` returns `{ state, conflicts }` without mutating a session; conflicts non-empty when overlay maps Save→Open chord.
6. `applyKeymapFile` then `undoKeymapFile` restores prior snapshot; `resetKeymapFile` → default Montage empty overlay.
7. All five `KEYMAP_FILE_PRESETS` apply with zero `findConflicts` and only known command ids.
8. `normalizeUi({ keymap: polluted })` omits or cleans keymap (settings path).

## CP2 implementation sketch

- Add to `shortcuts.ts`: caps, `KEYMAP_FILE_PRESETS`, `previewKeymapFile`, `exportKeymapFile`, `KeymapFileSession` (`apply` / `undo` / `reset`), reuse `parseKeymapState` + conflict scan mirrored from store (pure, over `COMMANDS`).
- `settings.ts` `normalizeUi`: call `acceptSettingsKeymap(raw)` from shortcuts (hardened wrapper around parse).
- Tests in `test/shortcuts.test.ts`; keep existing `keymap.test.ts` green (no renderer edits).
- Help + TRACEABILITY E6 row update; UI dialog still uses old import until TL-keymap-ui.

## Out of scope / deferred

- J/K/L shuttle → TL-keymap-ui / 4853.
- Rewiring ShortcutsDialog to preview+undo chrome → TL-keymap-ui.
- Removing or renaming renderer `KEYMAP_PRESETS` extras → TL-keymap-ui (additive here).
