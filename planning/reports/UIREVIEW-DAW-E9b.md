# UIREVIEW-DAW-E9b — Stretch & pitch warp markers + "Stretch and pitch…" command

Agent: claude-opus · Date: 2026-11-12 · Result: done (review complete) · **Verdict: FAIL** (3 medium, 4 low; no high)

Fix task queued: `planning/queue/3580b1a-FIX-DAW-E9b-review.md`, followed by review `3580b1b-UIREVIEW-DAW-E9b-fix.md` (written by the fix task; review-loop cap: one fix round, further polish to queue-hold).

## Evidence read (images opened and inspected)

- planning/app/shots/daw-e9-stretch.png
- daw-e9-stretch-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (7 themes)
- daw-e9-stretch-focus-mirage-1366x768.png
- daw-e9-stretch-mirage-1440x900.png
- docs/help/music/images/clip-stretch.png, clip-stretch-warp.png
- planning/reports/DAW-E9b.md (check output), src/renderer/src/components/music/ClipStretchControls.tsx lines 15-42, 102-115 (labels/tooltips only; no code changed)
- Comparison for theme rendering: daw-e3b-fix-dialog-hardware-1366x768.png

No board exists for these controls; judged against the neighbouring Clip fields (main Stretch row), MainV3 lower-panel style, ux-guidelines and the DAW-E9 / DAW-E9-fix accepted fixes.

## Regression check of earlier accepted fixes

| accepted fix (UIREVIEW-DAW-E9 / -fix) | 1366x768 shots | status |
|---|---|---|
| Heading "Stretch & pitch" | present, all 7 themes | kept |
| "Remove stretch" label | present | kept |
| Input, Apply and summary visible together at 1366x768 | Stretch field, Apply stretch, summary "Stretched 2.000 s → 5.000 s (240000 samples)." all inside the panel | kept |
| Focus ring on Stretch field (Ctrl K target) | solid 2px pink ring visible (focus shot) | kept |

## Difference table

| # | element | expected | app | difference | severity |
|---|---|---|---|---|---|
| 1 | Marker row layout | Row reads like the main Stretch row: labels above fields in one line, or label/field/button on one baseline | "Marker 1 · source 0.500 s" is small muted text vertically centred, the "Plays at (s)" label sits above its input, Remove is centred on the input+label block; the three parts sit on three different baselines (clearest in 1440x900 and clip-stretch-warp.png) | Misaligned, looks unfinished next to the tidy main row | medium |
| 2 | Look-alike buttons | Different behaviours get distinct labels (ux-guidelines; owner UX check "look-alike buttons with different behaviour") | "Remove stretch" (main row) and "Remove" (marker row) are the same shared Button, stacked ~70 px apart; "Remove" alone does not say what it removes (tooltip only) | Ambiguous label; easy to hit the wrong one | medium |
| 3 | Accessible names of marker controls | Each control has a unique accessible name (zero critical a11y; screen-reader support approved 2026-11-12) | Every marker row's field is named "Plays at (s)" and every button "Remove" (code lines 24, 39); the marker number lives only in a separate span | With 2+ markers a screen reader hears identical controls; field/button not tied to "Marker N" | medium |
| 4 | Marker row at 1366x768 | Visible, or the panel scrolls to it on Add marker | The "Plays at (s)" input is cut at the panel's bottom edge ("1.5" half visible) in all 7 theme shots; reachable by scrolling | New row partly hidden right after the user adds it | low |
| 5 | Number precision | Same precision for paired values | label shows "source 0.500 s", field shows "1.5" (after typing) / "x.xxx" before | Minor inconsistency | low |
| 6 | Label wording "source X s" | Plain words (ux-guidelines) | "source" is jargon-ish; help page explains it | Consider "Original 0.500 s" | low |
| 7 | Main row width | Main row not crowded | Apply stretch · Remove stretch · Add marker in one row; fits 1366x768 with ~130 px spare | OK now; a further button would wrap | low (note only) |
| 8 | All themes (Mirage, Studio, Hardware, Light, Gray, Pink, HC) | Readable text, visible disabled/enabled states | All readable; disabled "Apply stretch" distinguishable in each; HC has white outlines; Studio/Hardware render close to Mirage in this region, consistent with other music-studio shots (e.g. daw-e3b hardware) | none | — |
| 9 | Menu row / brand | File Edit View Media AI Tools Window Help + A1 mark | Present on every shot | none | — |
| 10 | Help text in UI | No explanation paragraphs | Tooltips only; the "Length 5 s · source offset 0 s. Drag the clip edges…" line under the group is pre-existing Clip tab text, not from this task | none | — |
| 11 | Help images | Real app shots showing the marker row | clip-stretch.png = 1366 shot (marker field clipped, see #4); clip-stretch-warp.png = 1440x900 full row | clip-stretch.png should be re-taken once #1/#4 are fixed | low |

## UX table (owner philosophy 2026-11-08)

| check | finding | verdict |
|---|---|---|
| Duplicate controls | None: one Apply, one Remove stretch, one Add marker; command `music.clipStretch` reuses the same Stretch field (focus only) | ok |
| Look-alike buttons, different behaviour | "Remove" vs "Remove stretch" (#2) | medium |
| Priority tier | Add marker on the main row as Secondary next to Apply/Remove stretch: acceptable (markers only exist after it); markers' own controls in the marker area | ok |
| Labels / tooltips | "Plays at (s)" understandable with tooltip on Add marker; "source X s" jargon-ish (#6); tooltips on Remove / Add marker explain Apply is needed | low |
| Command registry / menu / Ctrl K | Edit › Music clip › "Stretch and pitch…", Ctrl K finds it and focuses `insp-clip-stretch-ratio` (check output: found, not disabled, focused) | ok |
| Next step obvious after editing a marker | Apply stretch enables while a target differs and the row is valid (`settingsProblem` gate); tooltip says Apply renders. No shot shows the edited-but-not-applied state (evidence gap; add one shot in the fix) | ok, evidence gap |
| Clutter at 1366x768 | Main row fine; marker row half-clipped (#4) | low |
| Keyboard / focus | Ctrl K → focus ring visible; tab order not shot. Field/button names not unique (#3) | medium (#3) |
| Every theme readable | Yes, 7/7 | ok |
| Accessibility | Visible label on the field exists (no missing-label violation), but names repeat across rows (#3) | medium |

## Not done / manager

- No SIGNOFF line written (manager only).
- No side-by-side composed: no board exists for these controls.
