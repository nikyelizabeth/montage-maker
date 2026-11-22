# UIREVIEW-STAB-image

Agent: cursor  
Lane: B (promoted into lane A `CODEX-TASK.md`)  
Release: 1.7.4  
Depends: STAB-image-residue  
Builder reports: `planning/reports/STAB-image-residue.md`, `planning/reports/FIX-UIREVIEW-IMG-creators.md`  
Verdict: **PASS** (0 critical / 0 high / 0 medium; 4 low)  
Result: done

Independent residue review of Image creators polish (dialog layout, metadata honesty, masks/brushes leftovers). Product code not changed. Owns: this report only (+ FIX Id naming for manager if needed).

## Scope

Confirm STAB-image-residue / FIX-UIREVIEW-IMG-creators cleared the named mediums:

1. Social + Thumbnail dialog layout (preview + pinned actions in frame at 1366×768)
2. Metadata honesty cues (keep EXIF/ICC by default; strip opt-in; “?” copy)
3. Mask outline + undo last brush stroke + hint copy behind “?”
4. Themes for touched screens (Mirage + Light or HC at minimum where evidence exists)
5. No new Image features snuck in during residue

Not a full ImageV5/V6 fidelity re-match (boards are full layers/brush studio concepts; dialogs have no dedicated boards).

## Shots / boards Read (every listed PNG via Read)

| File | Notes from Read |
|---|---|
| `planning/designs/concept/ImageV5.png` | Concept: multi-ratio guides / layers — not a pixel target for Thumbnail/Social dialogs |
| `planning/designs/concept/ImageV6.png` | Concept: full brush/layers studio — closest Local/brush intent only |
| `planning/app/shots/image-thumbnails-mirage-1366x768.png` | Thumbnail maker: two-column; real-size preview in frame; Close / Export A… / Export A+B… pinned; Mirage |
| `planning/app/shots/image-social-templates-mirage-1366x768.png` | Social templates: list + Vertical cover preview + band/title; Close / Export / Open pinned; dated size honesty line; Mirage |
| `planning/app/shots/image-merges-mirage-1366x768.png` | Merge photos: HDR selected; **stale** always-visible mode paragraph still in PNG (see difference table) |
| `planning/app/shots/image-masks-radial-mirage-1366x768.png` | Local + Radial 1; radial glow on green fixture; Show original / Reset; Mirage |
| `planning/app/shots/image-masks-brush-mirage-1366x768.png` | Local + Brush tool; Soft/Hard/Airbrush/Detail + Hardness/Opacity/Flow/Spacing/Smoothing/Pen pressure in frame; Mirage |
| `planning/app/shots/image-studio-opened-mirage-1366x768.png` | (paired with Light/HC) export strip: strip-metadata checkbox |
| `planning/app/shots/image-studio-opened-light-1366x768.png` | Light: checkbox readable; original-untouched caption |
| `planning/app/shots/image-studio-opened-hc-1366x768.png` | HC: same chrome; high contrast |
| `planning/app/shots/image-retouch-mirage-1366x768.png` | Prior retouch re-review surface (Mirage) |
| `planning/app/shots/image-retouch-light-1366x768.png` | Retouch Light: Undo last stroke / Show original / Reset readable |
| `planning/app/shots/image-retouch-hc-1366x768.png` | Retouch HC: same controls readable |

Code Read (residue claims): `ImageWorkspace.tsx` metadata Checkbox + Popover; `imageWorkspaceParts.tsx` Merge “?” only (no always-visible mode paragraph); `imageMasksUi.tsx` `MaskOutline` + conditional `mask-undo-stroke`; `imageThumbnailUi.tsx` / `imageSocialTemplatesUi.tsx` title “?” popovers.

Builder harness claim (not re-run this session): STAB-image-residue `image-masks-ui` ALL PASS after `scrollIntoView` on `clickSel`.

## Residue checklist

| Prior item | Expected after STAB / FIX | App evidence | Status |
|---|---|---|---|
| Social cards overlap / nested scroll / preview+actions below fold | Readable cards; one scroll; preview + Export/Open in frame | Social Mirage shot: list titles readable, preview frame+band+title visible, footer actions visible | **cleared** |
| Thumbnail preview + Export below fold; always-visible size essay | Preview + Export A / A+B in frame; size detail behind “?” | Thumbnail Mirage shot: preview ×0.23 + three footer buttons; no long size paragraph in body | **cleared** |
| Merges always-visible mode paragraph + “?” | Mode help only in “?” | **Code:** Mode row + Popover only. **Shot:** still shows old “Blend exposure brackets…” line → stale PNG | **cleared in code**; shot refresh deferred |
| Merges Jobs-progress shot | Evidence of Jobs while merge runs | Still absent (STAB deferred) | **MISSING** (evidence polish; not an app defect) |
| Masks on-canvas extent | `MaskOutline` dashed display | Code ships `MaskOutline`; radial/brush Mirage shots show MaskOverlay glow; dashed outline not clearly legible on solid-green fixture | **cleared in code**; visual legibility low |
| Undo last brush stroke | Named button when paint parts exist | Code: `mask-undo-stroke` when `paint` parts. Brush Mirage shot is Radial+Brush tools without paint parts → button correctly absent | **cleared** (conditional) |
| Brush controls clipped in shot | Soft/Hard/Airbrush/Detail + engine sliders in view | Brush Mirage shot shows presets + Hardness/Opacity/Flow/Spacing/Smoothing/Pen pressure | **cleared** |
| REVIEW-1.7.2 M1 edited export drops EXIF/ICC | Keep by default; strip opt-in | Checkbox “Remove camera and location data” unchecked; “?” About export metadata; STAB cites `carryMetadata` | **cleared** |
| Light/HC/150% dialog shots | Themes for touched dialogs | Dialogs Mirage-only; studio opened + retouch prove Light/HC for export honesty + retouch | **partial** (see L2) |
| No new Image features | Residue = layout/honesty/outline/undo + harness scroll | Shots show same first-slice tools (Thumbnail/Templates/Merge/Local/Retouch); no ImageV6 layers rail added | **ok** |

## Standing chrome (owner rules)

| Rule | App | OK? |
|---|---|---|
| Menu File Edit View Media AI Tools Window Help | Present on all Read dialog/studio shots | ok |
| Music Video naming | Studio pills include Music Video | ok |
| Brand + AI button | MONTAGE MIRAGE (+ DEV); AI on studio bar | ok |
| Page selector left | Image / Video / Music / Music Video left | ok |
| Help-text-out-of-the-way | Thumbnail/Social/Merges use “?”; Social keeps short dated-size honesty line | ok |
| Metadata honesty | Strip is opt-in; keep default; original never changed (caption + popover) | ok |
| No “incognito” | Not present | ok |

## Difference table

| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| L1 | Merges Mirage evidence | Shot matches post-FIX dialog (Mode + “?” only) | `image-merges-mirage-1366x768.png` still shows always-visible HDR paragraph | Stale harness PNG; current `MergeDialog` has no that paragraph | low |
| L2 | Theme evidence for Thumbnail/Social/Masks/Merges dialogs | Mirage + Light or HC (task acceptance) | Dialogs Mirage-only; Light/HC proven on studio export strip + Retouch | Deferred by STAB as evidence polish | low |
| L3 | MaskOutline legibility | Dashed extent clearly readable on canvas | Green fixture + radial glow dominate; dashed outline not obvious in Read | Fixture/contrast, not missing code | low |
| L4 | Jobs progress / empty·error·protected masks / 150% dialogs | Extra evidence listed in STAB Deferred | Not produced | Evidence-only backlog | low |

**No high/medium differences** for the residue Goal (layout mediums from UIREVIEW-IMG-* are cleared in current Mirage dialog shots; remaining items are deferred evidence / low).

## Usability table

| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | Thumbnail vs Templates are different jobs side-by-side — OK | ok |
| Next step | Thumbnail/Social: Export/Open visible; Merge: Choose pictures…; Local: drag + Show original | ok |
| Honest metadata | Unchecked strip + “?”; caption “original stays untouched” | ok |
| Themes | Studio + Retouch Light/HC readable; dialog themes deferred | low (L2) |
| 1366×768 | Thumbnail/Social actions + preview in frame after FIX | ok |
| New feature sneak-in | None vs prior Image Studio first-slice surface | ok |

## Review-loop / FIX Ids

None. Verdict PASS with lows only — do **not** open a FIX round for L1–L4 (review-loop cap / STAB already deferred evidence polish to hold).

| Id | Role |
|---|---|
| — | No FIX. If manager wants Light/HC dialog re-shots or a fresh merges PNG, name e.g. `1600b20a-FIX-STAB-image-evidence` (evidence only; no product change) |

## Verdict

**PASS.** Image residue layout mediums for Thumbnail and Social are cleared in the Mirage 1366 shots (preview + pinned actions). Metadata honesty cues are present (strip opt-in + “?” + keep-default copy). Mask outline and undo-last-stroke exist in code; brush engine controls are in-frame on the brush shot. Remaining gaps are stale merges PNG + missing Light/HC dialog evidence already deferred by STAB — lows only, no FIX round.

## Entry note

`git status` dirty on entry (large pre-existing planning/shots/checks/reports/queue deletes and untracked tmp files). Those paths were **not** committed. Only Owns: this report + STATE/Status on `planning/CODEX-TASK.md` + one `CODEX-LOG.md` line + `planning/CODEX-REPORT.md`.
