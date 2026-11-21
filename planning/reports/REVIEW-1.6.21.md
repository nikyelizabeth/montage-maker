# REVIEW-1.6.21
Agent: claude
Result: done

## Dependencies and scope
Task is a code review only. On develop @ 143f21247 the 1.6.21 work is partly there and partly not:
- On develop: FX-contract, FX-SF2-curves, FX-SF2-editor, FX-M2-panel, FX-film-look (merge commits 2b054d792, 1631c4eca).
- NOT on develop, only on `lane-b` @ 462c3e055: FX-W1-store (`src/main/fxPresets.ts`, `src/preload/fxPresets.ts`, `src/shared/montage/fxPresets.ts`), FX-preset-browser, and the 1.6.22 LAY-blend / LAY-luma-key / LAY-shot-match commits that sit on top of it. `src/main/fxPresets.ts` does not exist in this worktree.
I reviewed the lane-b versions with `git show lane-b:<path>` / `git diff 143f21247 lane-b` (read only; lane A never edits or merges lane-b, the runner integrates it). Precedent: REVIEW-1.6.17.

## Evidence
- `npm run typecheck`, `npm test`, `npm run build`: NOT run. develop does not contain the W1 store / preset browser, so a run here would not exercise the code under review. QA-1.6.21 must run them after lane B is integrated.
- Files read in full: `src/main/fxPresets.ts`, `src/preload/fxPresets.ts`, `src/shared/montage/fxPresets.ts`, `src/shared/montage/keyOps.ts`, the `lookPresetLeaksMedia` / `cleanLookPreset` parts of `src/shared/colour/lookPreset.ts`. Diffs read: `src/main/index.ts` (IPC wiring), `storage.ts`, `preload/index.ts`, `graphs.ts`, `sceneGraph.ts`, `render.ts`.
- Not read line by line (covered only by their own tests): `FxPresetBrowser.tsx`, `store/fxPresetBrowser.ts`, `ClipInspector.tsx`, `ColourMatchEditor.tsx`, `blendOps.ts`, `compositor.ts`, `engine.ts`, the SF2 graph editor, M2 panel animation. A grep of the renderer preset files for `innerHTML` / `fetch` / URLs was refused by the sandbox, so that check is open for QA.

## Manager check: `fxPresets:import` confirm path
Question: does the renderer-supplied `preset` get re-validated in main like a file import? Answer: yes, not HIGH.
- `src/main/fxPresets.ts` import handler: `pending = parseFxPreset(opts.preset)`; anything that fails parsing is `null`, then it falls through to the file dialog (it never trusts the object).
- `parseFxPreset` (shared) enforces: plain object, `fxPresetLeaksMedia` (paths, LUT cube text/lattices >64 numbers), id and name rules (1..80 chars, no control chars, trimmed), `version === 1`, kind allow-list (`textStyle` refused), steps/options caps (32), filter-name allow-list, finite 0..1 / 0..10 ranges, `#rrggbb` colours, look parts through `cleanLookPreset` (effects limited to known keys, 64 KB, depth 8, from FIX-REVIEW-1.6.20-ml), and a second leak check on the output.
- `addFxPreset` re-parses again before writing; `replaceId` must name an existing row; ids on a new import are replaced with a main-generated `fx-<uuid>` (renderer ids are never kept except with explicit `replaceId`).
- Locked profile returns before any read; protected profile writes only `fxpresets.enc` (data key) and removes plaintext; export is refused for protected profiles and in decoy; decoy list/save/import never touch disk. Paths never cross IPC (dialogs run in main). `storage.ts` converts the store on encrypt/decrypt with copy-over-delete and aside-sealed damaged copies.

## Findings
| # | Severity | Area | Finding | Action |
|---|---|---|---|---|
| 1 | medium | fxPresets store caps | `FX_PRESET_CAPS.storeBytesPerPreset` (8192) is only used to size `MAX_FX_PRESET_STORE` (~4.1 MB); no per-preset or total-size check exists. Unknown fields are kept verbatim (`extrasOf`) and `effects` may be 64 KB, so a few dozen large imports (file cap 64 KB each) or renderer `save` calls push the store over the read cap. `regularSize` then throws, `loadFxPresets` reports `damaged` with an empty list, and the next save renames the whole file aside. Data is kept, but all presets vanish from the UI. | Queued FIX-REVIEW-1.6.21-ml: reject a preset whose JSON exceeds the per-preset cap (and refuse an add that would take the store over `MAX_FX_PRESET_STORE`). |
| 2 | low | importFxPresetFile | Size is read with `lstat`; a symlink reports the link size while `readFile` follows it, so the 64 KB file cap can be bypassed with a picked symlink (user-picked file, parse still bounds structure; memory only). | In the same fix: `stat` + `isFile()`, and re-check `Buffer.byteLength(text)`. |
| 3 | low | extrasOf | Unknown keys are copied with `out[k] = ...`; a JSON `"__proto__"` key sets the prototype of that temporary object instead of being dropped explicitly. The spread that follows ignores it, so there is no pollution, but the intent should be explicit. | In the same fix: skip `__proto__`, `constructor`, `prototype`. |
| 4 | low | import replaceId | `replaceId` replaces an existing row without a conflict preview when `confirm` is false and nothing collides; the preset kind is not required to match. Renderer-initiated, same trust level as `save`/`delete`. | None; note only. |
| 5 | info | ffmpeg graph | `keyOps` filter parameters are numbers formatted with `toFixed(4)`, the flatten colour is hex-validated, so no filtergraph injection from project or preset data. EN-8 soft-edge difference is documented in code. | None. |
| 6 | info | licensing | No new npm dependency in the 1.6.21 range (lane-b `package.json` only differs by version). DEPENDENCIES.md lists Lensfun database (CC BY-SA 3.0) and library (LGPL-3.0) as Deferred, "not shipped until legal task". No Lensfun file or code in the diff. No brand names in the files read. | QA-1.6.21 must confirm no Lensfun DLL/DB in the package. |
| 7 | info | integration | W1 store, preset browser and 1.6.22 LAY-* code are on lane-b only. QA-1.6.21 and the release cannot cover them until the runner integrates lane B into develop. | See follow-ups. |

## Critical / high
None open.

## Follow-ups
- Queued `planning/queue/0800z1-FIX-REVIEW-1.6.21-ml.md` (findings 1-3), before QA-1.6.21. It waits for lane B integration of the W1 store.
- QA-1.6.21 must run only after lane B is integrated (check content, not ancestry), then typecheck, `npm test`, build, and a read of the renderer preset browser for `innerHTML` / network use.

## Deviations
Review done against lane-b blobs rather than develop (see Dependencies and scope). No code changed.
