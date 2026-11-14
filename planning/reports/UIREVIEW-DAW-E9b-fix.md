# UIREVIEW-DAW-E9b-fix — Stretch & pitch warp-marker rows (after FIX-DAW-E9b-review)

Agent: claude-opus · Date: 2026-11-12 · Result: done · **Verdict: PASS** (all 3 medium fixed, 4 low fixed; 3 new low/note items, held for polish)

Independent review: I did not build this fix. Last round under the review-loop cap; no fix task queued in planning/queue. Remaining low items held in `planning/queue-hold/3580b1c-FIX-DAW-E9b-polish.md`.

## Evidence read (each image opened and inspected)

- planning/app/shots/daw-e9-stretch-edited-1366x768.png (edited-but-not-applied, focus in the new marker field)
- planning/app/shots/daw-e9-stretch-mirage-1440x900.png
- planning/app/shots/daw-e9-stretch-mirage-1366x768.png
- planning/app/shots/daw-e9-stretch-studio-1366x768.png
- planning/app/shots/daw-e9-stretch-hardware-1366x768.png
- planning/app/shots/daw-e9-stretch-light-1366x768.png
- planning/app/shots/daw-e9-stretch-gray-1366x768.png
- planning/app/shots/daw-e9-stretch-pink-1366x768.png
- planning/app/shots/daw-e9-stretch-hc-1366x768.png
- planning/app/shots/daw-e9-stretch-focus-mirage-1366x768.png
- docs/help/music/images/clip-stretch.png (now the 1440x900 shot, full marker row)
- docs/help/music/images/clip-stretch-warp.png (now the edited shot)
- docs/help/music/time-stretch.md (Grep for Original / Plays at / Remove marker / Add marker / source)
- Previous review planning/reports/UIREVIEW-DAW-E9b.md, fix report planning/reports/FIX-DAW-E9b-review.md (check output quoted there: `pass: true`, `afterAdd.inside: true`, `focused: insp-clip-warp-target-0`, `namesUnique: true`, `wordingOk: true`)

No shot was missing, so the check was not re-run. No code read or changed. No board exists for these controls; judged against the main Stretch row, ux-guidelines and the owner UX philosophy.

## Difference table (items of UIREVIEW-DAW-E9b)

| # | element | previous review | now | difference | severity |
|---|---|---|---|---|---|
| 1 | Marker row layout | text, field and Remove on three different baselines (medium) | "Marker 1 · Original 0.5 s · Plays at (s)" is the field's label above the input; "Remove marker" sits at the same offset from its input as Apply/Remove stretch from the Stretch input (1440x900: input y≈775 / button y≈764; main row input y≈707 / button y≈696). Reads as a second row of the same form | none | fixed |
| 2 | Look-alike buttons | "Remove" vs "Remove stretch" (medium) | "Remove marker" vs "Remove stretch": each says what it removes; on different rows | none | fixed |
| 3 | Accessible names | every field "Plays at (s)", every button "Remove" (medium) | field name = its unique visible label "Marker N · Original X s · Plays at (s)" (label-in-name kept), button aria-label "Remove marker N"; check `namesUnique: true` | none (not verified with a screen reader; check asserts names) | fixed |
| 4 | New row at 1366x768 after Add marker | input half cut at panel bottom (low) | edited shot: whole marker row visible, field focused with pink ring; check `afterAdd.inside: true`. Theme shots still cut the field at the bottom because the check scrolls the heading to the top (manager decision: accepted) | Side effect: in the edited shot the "Stretch & pitch" heading is half scrolled off the top (`block: 'nearest'`) — see N1 | fixed |
| 5 | Number precision | "0.500" vs "1.5" (low) | "Original 0.5 s" and field "1.5": one trimmed format; typed "1.50" → "1.5" on blur (check) | none | fixed |
| 6 | Wording "source X s" | jargon (low) | "Original X s" in UI and help. The pre-existing Clip line under the group still says "source offset 0 s" (not this task's text) — see N3 | none in scope | fixed |
| 7 | Main row width | note only (low) | unchanged: Apply stretch · Remove stretch · Add marker in one row, ~130 px spare at 1366 | none | — (note) |
| 8 | Help images | clip-stretch.png clipped marker field; no edited-not-applied shot (low) | clip-stretch.png = 1440x900, full marker row; clip-stretch-warp.png = edited shot with Apply stretch enabled; help alt text and step 2 quote the visible label exactly | none | fixed |

## Must-not-regress items

| element | previous | now | difference | severity |
|---|---|---|---|---|
| Heading "Stretch & pitch" | present | present in all 7 theme shots, focus shot and 1440x900 (half scrolled in the edited shot only, N1) | none | fixed (kept) |
| "Remove stretch" label | present | present, all shots | none | fixed (kept) |
| Input + Apply + summary visible at 1366x768 | visible | Stretch field, Apply stretch (disabled when unchanged, enabled in edited shot), summary "Stretched 2.000 s → 5.000 s (240000 samples)." all visible in every 1366 shot | none | fixed (kept) |
| Focus ring | solid 2px ring on Stretch field | focus shot: ring on Stretch field; edited shot: ring on the new marker field | none | fixed (kept) |

## New observations (this round)

| # | element | now | severity |
|---|---|---|---|
| N1 | Scroll after Add marker | `scrollIntoView({block:'nearest'})` leaves the "Stretch & pitch" heading half cut at the top of the lower panel (edited shot). Content is still clear; the heading is one scroll away | low |
| N2 | Vertical rhythm | Marker label line sits only ~3–4 px below the summary line "Stretched … samples)." (1440x900 y≈731 → 748; edited shot 657 → 674), so the status line and the next label read as one block; the main row has ~14 px above its labels | low |
| N3 | Wording consistency | Clip-tab line under the group: "Length 5 s · source offset 0 s" still says "source" while the group now says "Original" (pre-existing text, outside the fix's scope) | low (note) |

## UX check (ADDENDUM-UX-DESIGN-PHILOSOPHY)

| check | finding | verdict |
|---|---|---|
| Alignment marker row vs main row | label-over-input + button, same offsets | ok |
| Look-alike buttons | "Remove stretch" / "Remove marker" distinct | ok |
| Unique accessible names | asserted by the check; visible label = name | ok |
| Small window (1366x768) after Add marker | row scrolled into view and focused (edited shot, `afterAdd.inside`) | ok (N1 low) |
| Number format | one trimmed format, normalised on blur | ok |
| Wording vs help page | help quotes "Marker 1 · Original 0.5 s · Plays at (s)", **Add marker**, **Remove marker**, **Apply stretch** exactly as in the UI | ok |
| All 7 themes readable | Mirage, Studio, Hardware, Gray, Pink: light text on dark, disabled Apply distinguishable; Light: dark text, buttons outlined; HC: white outlines on black, all labels white. Studio/Hardware render like Mirage in this region (as noted in the previous review, consistent with other Music studio shots) | ok |
| Keyboard / focus | Ctrl K → Stretch field ring; Add marker → focus moves to the new field with ring | ok |
| Duplicate controls / priority tier | none / Add marker secondary on main row | ok |
| Help text in UI | no explanation paragraphs added | ok |

## Verdict

PASS. All three medium findings and all four low findings of UIREVIEW-DAW-E9b are fixed; the must-not-regress items are kept in every theme. Remaining items are low (N1–N3) and go to `planning/queue-hold/3580b1c-FIX-DAW-E9b-polish.md` (visual polish v5) under the review-loop cap.

## Not done / manager

- No SIGNOFF line written (manager only). No side-by-side composed: no board exists for these controls.
- Screen-reader announcement not heard live (no Narrator/NVDA run in this session); names verified by the check's `namesUnique` assertion only.
