# UIREVIEW-DAW-G2-fix — Plugins dialog Outputs section + "Show in mixer" (last review round)

Agent: claude-opus (independent reviewer; did not build FIX-DAW-G2-review)
Result: done
Verdict: **FAIL** (1 medium, 3 low, 0 high). All five findings of UIREVIEW-DAW-G2 are resolved or MISSING-with-a-valid-reason. One new **medium** shows up on the result screen (the linked strip's name is cut to "Lead O…" in the docked mixer). The review-loop cap applies (this is the last round), so the medium and low items go to ONE held polish file, `planning/queue-hold/35791c-FIX-DAW-G2-polish.md`, and not to a new fix round.

## Journey status
Music Studio multi-output instrument journey: works end to end, including finding the result (builder harness `daw-g2-outputs: 21/21`, read in planning/reports/FIX-DAW-G2-review.md; the shots below match its claims). No journey regressed.

## Images read (checkpoint 1)
I opened every image below with the Read tool myself:
- planning/app/shots/daw-g2-outputs-mirage-1366x768.png
- planning/app/shots/daw-g2-outputs-studio-1366x768.png
- planning/app/shots/daw-g2-outputs-hardware-1366x768.png
- planning/app/shots/daw-g2-outputs-light-1366x768.png
- planning/app/shots/daw-g2-outputs-gray-1366x768.png
- planning/app/shots/daw-g2-outputs-pink-1366x768.png
- planning/app/shots/daw-g2-outputs-hc-1366x768.png
- planning/app/shots/daw-g2-outputs-mixer-mirage-1366x768.png
- planning/app/shots/daw-g2-outputs-mixer-studio-1366x768.png
- planning/app/shots/daw-g2-outputs-mixer-hardware-1366x768.png
- planning/app/shots/daw-g2-outputs-mixer-light-1366x768.png
- planning/app/shots/daw-g2-outputs-mixer-gray-1366x768.png
- planning/app/shots/daw-g2-outputs-mixer-pink-1366x768.png
- planning/app/shots/daw-g2-outputs-mixer-hc-1366x768.png
- planning/app/shots/daw-g2-outputs-focus-mirage-1366x768.png
- planning/app/shots/daw-g2-outputs-mirage-1440x900.png
- docs/help/music/images/multi-output-instruments.png (same as the dialog mirage shot)
- docs/help/music/images/multi-output-instruments-mixer.png (same as the mixer mirage shot)
- Reference: planning/app/shots/daw-e3b-fix-dialog-mirage-1366x768.png. The other six E3b theme references were read in the previous round (UIREVIEW-DAW-G2). Only the latency span moved in the shared slot header, and the G2 theme shots cover that header.

I did not re-run `npm run harness:outputs`: every needed shot exists and comes from the fix commit 24cab799.

Code checked (read only): `InstrumentOutputs.tsx:37,52-58` ("Show in mixer" ghost Button with aria-label and title; a `role="status"` note when the strip is not on screen) and `Mixer.tsx:359` (the strip name has a full-name `title` tooltip).

## Standing owner rules
| Rule | Status |
|---|---|
| Menu row (File Edit View Media AI Tools Window Help) | ok in all 16 app shots |
| Brand mark + MONTAGE MIRAGE wordmark | ok |
| Shared components / tokens | ok: shared Section, Checkbox (new `locked` state), ghost Button; builder reports no raw colours |
| Help text out of the way | ok: only the short "Mixer channel: …" hint; the explanation is on the help page plus 2 real images |
| Honest UI | ok: the silent-outputs notice is suppressed while the instrument restarts (unit test); "Show in mixer" opens nothing else (harness) |
| Taskbar-safe | ok: the dialog is inside the window at 1366x768 (~425–941 x 103–665) and 1440x900 |
| All 7 themes readable | ok: dialog and mixer readable in Mirage, Studio, Hardware, Light, Gray, Pink and HC; the accent tick is visible in all of them, including the locked Output 1 in Light |

## Difference table (vs UIREVIEW-DAW-G2 findings)
| # | Element | Review finding | App now | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Linked channel discoverable | "Lead Output 2" was off-screen and the hint was plain text | "Show in mixer" sits beside the hint. After a click the mixer shows Audio 3, Audio 4, Lead, **Lead O…** (selected outline) and Master in all 7 themes | Fixed. New issue: the linked strip's name is cut to "Lead O…" (see U1) | none (fix) / **medium** (U1) |
| 2 | Slot header name | "Mira…" truncated | "MirageStubMultiOut" shows in full beside the Instrument badge. "10.0 ms · 480 samples" now leads the stats line | Fixed | none |
| 3 | Output bus names | Numbers only | Numbers only ("Output 2", "Output 3") | MISSING with a valid reason: the host protocol reports bus counts, not names. A protocol change is out of scope (manager decision) | MISSING (reason holds) |
| 4 | Output 1 tick in Light | Pale grey | Accent box and white tick in Light, the same as the live boxes; the label is muted | Fixed (see U2 about look-alike behaviour) | none |
| 5 | Transient silent notice | Could flash a stale count | Hidden unless the slot is ready and the report is current (outputsNotice tests 2/2, per the builder report). Not visible in any shot, as expected | Fixed (unit-tested only) | none |
| 6 | Focus ring | Untested | Output 2 checkbox shows a 2 px accent focus outline (focus shot) | Verified for the ring. Tab order is not proven (programmatic focus) | low (U5) |
| 7 | 1440x900 | No shot | Dialog centred, all sections visible, no clipping | Verified | none |

## Usability table (owner UX philosophy 2026-11-08)
| # | Check | Finding | Severity |
|---|---|---|---|
| U1 | Discoverability / label clarity of the result | After "Show in mixer" the selected strip reads **"Lead O…"** in all 7 themes at 1366x768 (and in the dimmed 1440x900 background). Linked channels are always named "<track> Output N", so the part that tells them apart is exactly what gets cut. With Output 2 and 3 both ticked, the mixer would show two identical "Lead O…" strips. The hover `title` holds the full name, but the user has to hover to see it | **medium** |
| U2 | Look-alike controls with different behaviour: locked Output 1 vs live boxes | Same accent box and tick. The only cues are the muted label and "(this track)". Clicking it does nothing and gives no feedback. The cursor/tooltip is not visible in shots. Acceptable, but a "not-allowed" cursor or a title such as "Output 1 always plays on this track" would remove the doubt | low |
| U3 | Look-alike: ghost "Show in mixer" vs plain hint text | At rest, "Show in mixer" looks like brighter body text next to the secondary hint. It has no border, underline or icon, so in a static view it reads as a label, not an action. It does have a title, an aria-label, focusability and the library's ghost hover | low |
| U4 | Duplicate controls | None. One Outputs control set; the mixer strip is the only other place to edit the channel (by design). No second page selector | ok |
| U5 | Keyboard / focus | Focus ring visible. Tab order Instrument → Outputs → Effects is not proven (the harness has no key-press API) | low (untested) |
| U6 | Priority tier | Secondary (inside the plugin dialog, only for instruments with more than 1 bus). Correct | ok |
| U7 | Small window 1366x768 | The dialog fits with margin. The mixer shows 5 strips, and the linked strip scrolls into view | ok (U1 aside) |
| U8 | "Not on screen" status | The `role="status"` note exists in code (`InstrumentOutputs.tsx:37,58`) but no shot covers it | low (untested, in polish file) |
| U9 | Themes | All 7 readable. The selected-strip outline is visible in every theme. HC keeps strong borders | ok |

## Review-loop cap (checkpoint 3)
This is the last DAW-G2 review round. The remaining items (U1 medium; U2, U3, U5/U8 low) are in ONE held file: `planning/queue-hold/35791c-FIX-DAW-G2-polish.md`. Nothing new went into planning/queue.

## Not done / handed on
- No product code changed (task rule).
- Manager: write the SIGNOFF line (manager only), and decide when to release 35791c from queue-hold.
- Bus names (#3) need a future native and protocol task: the host must report bus names. This is noted in the polish file as out of scope.
