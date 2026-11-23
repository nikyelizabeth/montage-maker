# FIX-VAR-UI-manager-review (1.8.4): the one fix round after UIREVIEW-VAR-UI-manager

Agent: claude-opus
Result: done (manager sign-off pending; no new UIREVIEW, per the review-loop cap)

## Journey status
Variations journey (create, switch, override clip length, master edit, check, resolve, delete): every stage works in the real app with no workaround. Resolving a conflict (Take master / Keep mine) is now shown in the app harness, not only in unit tests. No journey stage regressed.

## What changed and why
Touched modules (all inside Owns): `src/renderer/src/store/variations.ts` (labels/preview glue only), `src/renderer/src/components/VariationsDialog.tsx` + `.css`, `src/renderer/src/components/VariationsHost.tsx` (switcher + inspector section), `test/variationsUi.test.ts`, `planning/app/checks/var-ui-{manager,conflict}.mjs`, shots `planning/app/shots/var-*`, and `docs/MAP.md` (regenerated). Not touched: the resolver/model in `src/shared/variations/*` (read only), commands, menus, docs/help.

- **H1** `itemLabelFor(project, overlay, key)`: a clip is named "<media name> · <panel label> · <start>" (e.g. `photo01.png · Panel 1 · 0:00`). It uses the shared `panelLabel` and `formatClock`. When the master no longer has the clip, the label comes from the variation's own copy and its stored `loc`. Texts and layers use their name and start. Ids are never shown.
- **M2** `conflictSides(project, overlay, conflict)`: each conflict row lists `Master` and `Mine`. For a removal it shows "removed" / "length 1.5 s". For changes on both sides it shows only the differing fields with both values (length, start, media, in point, name; anything else is counted as "other settings"). For a clip left out here: "changed: …" / "left out". The status sentence is shortened and Keep mine / Take master stay below.
- **M3** The studio-bar count is now a shared `Button` (ghost) that wraps the shared `Badge`, reading "1 conflict". Its accessible name is "1 conflict with the master: show them" and it has a tooltip. Clicking it runs `variation.resolveConflict`; nothing new was implemented.
- **M4** The inspector section header carries the state badge ("Inherited", "Overridden", "Left out"; the full wording is in its tooltip). The first body row is Length [field] Set + Reset to master. The two-line paragraph and the stray kind label are gone. One short line remains at the end: "Other sections edit the master." At 1366x768 Advanced the harness measures the badge, Length and Reset inside the Properties scroll area without scrolling.
- **M1 (Codex decision, the honest option)**: the resolver keeps the master's render settings by contract (`VariationOverlay.canvas` is documented as "feeds manual reframe; the effective project keeps the master's render settings"). Variation export with the canvas belongs to the queued `2100a12-VAR-export-recipes` ("Preview resolver output equals export resolver … frame"). So applying the canvas only in preview would create a second preview path that export does not share, and it is not done. Instead, `variationFrame()` derives through the same resolver whether the frame is shown, and the UI says so in three places: the manager row badge "1080×1920 · preview shows master", the switcher tooltip ("Frame 1080×1920: the preview still shows the master frame."), and an inspector "Frame" row. It does not say "at export", because variation export does not exist yet and that would be untrue today. VAR-export-recipes owns applying the canvas; when the resolver output carries it, `inPreview` turns true and the labels drop automatically.
- **Lows done**: L1 the kind badge is hidden when the name equals the kind label. L2 manager rows use ListRow `selected` (highlight) as well as `current`. L3 the dialog has a fixed width of `min(560px, 100vw - 32px)` and the harness measured 560 → 560 → 560 with and without the conflict list. L4 the conflict card has 12 px inline padding and wraps long values. L5 the manager shots are taken with focus blurred, so no ⓘ popover shows (asserted).

## Commits
- `7ec1280ea` CP1: conflict labels + Master/Mine values, L1–L4 (variationsUi 8/8, typecheck clean)
- `f84799b69` CP2: M3 badge button, M4 inspector, M1 frame line in code (step-8 set + variationsUi 121/121)
- CP3+CP4+report commit: compact inspector row, manager-row frame badge, harness extensions, shots, MAP, report (see git log)

## Tests (verbatim summaries)
- `npm run typecheck`: `> tsc --noEmit` with no errors (run after each change).
- `node --import ./test/ts-hooks.mjs --test test/variationsUi.test.ts`: `ℹ tests 8 … ℹ pass 8 ℹ fail 0`. New tests: "conflict rows name the clip without ids and show both sides" and "variation frame is reported honestly (preview keeps the master frame)".
- AGENT-PROMPT step 8 (`test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts` + variationsUi): `ℹ tests 121 ℹ pass 121 ℹ fail 0`.
- Full `npm test` (CSS changed): `ℹ tests 7165 ℹ pass 7153 ℹ fail 0 ℹ cancelled 0 ℹ skipped 12`.
- `npm run build`: built OK (electron-vite, before each harness run).
- `npm run docs:map:check`: stale → `npm run docs:map` "Generated docs/MAP.md (3070 inventoried files)".

## In-app harness (planning/hw.ps1, 1366x768, all 7 themes)
`var-ui-conflict.mjs` (final run): 17/17 PASS, including:
```
PASS H1 conflict row names the clip by media, panel and time (no internal id) {"item":"photo01.png · Panel 1 · 0:00","master":"removed","mine":"length 1.5 s"}
PASS M2 conflict row shows Master: removed and Mine: length 1.5 s
PASS M3 studio-bar badge reads "1 conflict" with an accessible name {"text":"1 conflict","aria":"1 conflict with the master: show them","title":"1 conflict with the master. Click to choose.","tag":"BUTTON"}
PASS M3 badge opens the conflict list ""
PASS M1 honest frame label matches the variation canvas (1080×1920, preview shows master) in the manager row and the switcher tip {"row":"1080×1920 · preview shows master",...,"header":"1920×1080 · 30 fps"}
PASS L3 manager keeps its width with and without the conflict list {"box0":{"width":560},...,"box2":{"width":560}}
PASS Take master: conflict gone and the variation follows the master (clip removed) {"conflicts":0,"clip":{"id":null,"duration":null,"clips":0}}
PASS Undo raises the conflict again (badge back) {"again":"1 conflict"}
PASS Keep mine: conflict gone, variation keeps its own 1.5 s clip, badge gone {"conflicts":0,"clip":{"id":"h1p0.0","duration":1.5,"clips":1},"badge":false}
{"size":"1366x768","shots":7,"pass":true}
```
`var-ui-manager.mjs` (final run): 17/17 PASS, including:
```
PASS M4 inspector: state badge, Length and Reset to master visible without scrolling; one short line {"badge":true,"length":true,"reset":true,"note":"Other sections edit the master.",...}
PASS manager shows without the ⓘ popover ""
PASS switcher fits inside the studio bar (no overflow) at this size {...,"inBar":true,"clipped":false}
{"size":"1366x768","shots":16,"pass":true}
```
The first manager run FAILED M4 (`"length":false,"reset":false`): the Properties body at 1366x768 is only about 80 px tall. The second run still failed on `"reset":false` because Reset wrapped onto a second row. The third run passed after the badge moved into the section header and the row was tightened. These failures were real and drove the layout change.

Shots (all 1366x768): `var-conflict-{mirage,studio,hardware,light,gray,pink,hc}`, `var-bar-{…7}`, `var-manager-{…7}`, `var-create-mirage`, `var-delete-mirage`.
Read as images: conflict mirage/studio/light/pink/hc, bar mirage/light/gray/hardware, manager mirage/hc, create-mirage, delete-mirage. The old shots are described in the UIREVIEW report, and the conflict mirage shot was read before this fix.

## Difference table (UIREVIEW items)
| # | element | before | after | status |
|---|---|---|---|---|
| H1 | Conflict row name | "Clip h1p0.0 — Removed from the master, but this variation still has its own version" | "photo01.png · Panel 1 · 0:00" + "Removed from the master, kept here" (all themes) | fixed |
| M1 | Frame honesty | switcher "Vertical 9:16", preview 1920×1080, nothing says so | manager row badge "1080×1920 · preview shows master", switcher tooltip, inspector Frame row; preview header still 1920×1080 (truthful) | fixed (honest-label option; canvas applied by VAR-export-recipes) |
| M2 | Master vs mine values | sentence only | "Master removed / Mine length 1.5 s" grid above Keep mine / Take master | fixed |
| M3 | Studio-bar count | bare amber "1", not clickable | "1 conflict" button, aria name + tooltip, opens the conflict list | fixed |
| M4 | Inspector fold | title + 2-line paragraph visible; badge/Length/Reset below the fold; stray "Vertical 9:16." | header "Variation: Vertical 9:16 [Inherited]", row "Length [sec] Set  Reset to master" visible; one line "Other sections edit the master." at the end | fixed |
| L1 | Duplicate kind badge | "Vertical 9:16 [Vertical 9:16]" | kind badge hidden when equal to the name | fixed |
| L2 | Row affordance | flat rows | selected highlight on the current row | fixed |
| L3 | Dialog width jump | 441 → 547 px | 560 px fixed (measured) | fixed |
| L4 | Conflict card padding | text against the right border | 12 px inline padding, wraps | fixed |
| L5 | ⓘ popover in shots | open in all manager shots | closed (asserted) | fixed |
| L6 | Preview fit offset in gray/hc | pre-existing | unchanged (not this task) | out of scope, recorded |

## Deviations / decisions
- "Raise again" in the harness uses Undo of Take master, which restores the same conflict through the normal undo path. Raising a different conflict would need a second master edit and adds nothing for this UI.
- M1: the label does not say "at export" (the task's example wording), because variation export does not exist yet. It says "preview shows master" instead. Safest truthful wording.
- In the 1366x768 inspector, Override / Leave out and the Frame row sit below the fold. The task only required the badge, Length and Reset above it.

## Follow-ups
- Low polish (keyboard/focus walk of the manager, 125/150 % scale and 1440x900 shots, L6 preview-fit offset after a skin swap): `planning/queue-hold/2100a111b-POLISH-VAR-UI-manager.md`.
- The real variation frame in preview and export: `planning/queue/2100a12-VAR-export-recipes.md` (already queued).
