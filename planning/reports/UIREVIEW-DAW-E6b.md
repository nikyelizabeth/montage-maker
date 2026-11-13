# UIREVIEW-DAW-E6b — Plugins dialog hosting controls + slot dialog after a shared-host crash

Agent: claude-opus (independent reviewer; did not build DAW-E6b)
Date: 2026-11-12
Result: done
Verdict: **FAIL** (1 medium, 4 low; no high). One fix task queued: `planning/queue/35661a-FIX-DAW-E6b-review.md`.

## Journey status
Music Studio > Tools > Plugins > choose how plugins run / isolate a crashing plugin: works end to end (harness 16/16 at build time; review check 9/9 in three sizes below). No regression of earlier Plugins dialog behaviour seen.

## Evidence read (all images Read by the reviewer)
- Builder shots: `planning/app/shots/daw-e6b-hosting-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`, `daw-e6b-shared-ready-1366x768.png`, `daw-e6b-crash-isolated-1366x768.png`; help image `docs/help/music/images/plugins-hosting.png` (same as the mirage shot).
- Reference: `planning/app/shots/uireview-daw-e2-mirage-1366x768.png` (earlier Plugins dialog review).
- New review evidence (copy of the check, `planning/app/checks/uireview-daw-e6b.mjs`, run by the reviewer):
  - `uireview-daw-e6b-alone-1366x768.png`, `-1440x900.png`, `-1366x768-150.png` (Run alone on, list note "(your choice)")
  - `uireview-daw-e6b-focus-mode-<size>.png` (keyboard focus on "Each alone"), `uireview-daw-e6b-focus-switch-<size>.png` (keyboard focus on the Run alone switch)

Review check output (verbatim summary lines):
```
uireview-daw-e6b 1366x768: 9/9 passed
uireview-daw-e6b 1440x900: 9/9 passed
uireview-daw-e6b 1366x768-150: 9/9 passed
```
Key facts from it: Tab walk from search = `Scan -> All -> Each alone` (filter row is one tab stop; mode row reached, `:focus-visible` true); Run alone switch reached by Tab with `:focus-visible` true; axe on the dialog: `[]` serious/critical in all three runs; caption font 11px vs body 13px; "Hosting" dt box 24px vs switch row 16px, centres equal (547/547) but the dt text sits at the top of its box; dialog bottom 736 of 768 (fits).

## Difference table
| # | Element | Reference | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Selected plugin "Hosting" line after a crash | ux-guidelines: a control's state must match what it shows; labels understandable | "Run alone" switch is **Off** directly next to "Runs alone after 1 crash · Forget" (daw-e6b-hosting-*.png) | The switch label says Run alone, is off, yet the plugin does run alone. A user reads that as a contradiction and may switch it on/off to "fix" it. The automatic isolation needs to read as a separate, explained state (e.g. switch reflects effective state with "(automatic after 1 crash)" or the note reworded "Isolated automatically after 1 crash" with the switch captioned "Always run alone") | **medium** |
| 2 | "Hosting" dt vs its row | Other dt/dd pairs share a baseline (Vendor..File) | "Hosting" text ~4 CSS px above "Run alone" (all themes; clearer at 150 %) | dt not baseline-aligned with the switch row (dt 24px box, text top) | low |
| 3 | "Run plugins" caption | Body text 13px; Performance dialog "Sort by" uses the same SegmentedControl showLabel | 11px caption, muted | Consistent with the shared component (Sort by), small but readable in every theme incl. HC | low (no change; shared component) |
| 4 | Slot dialog after a shared-host crash (daw-e6b-crash-isolated) | DAW-E3 crash card | Slot 1 "Bypassed after a crash" + Re-enable; slot 2 running; nothing in the slot dialog says slot 1 will now run alone or that slot 2 was restarted (the notice goes to the bell) | Missing one-line context; the bell carries it, so low | low |
| 5 | Empty list area under one plugin row | E2 dialog had no fixed empty area | ~60px empty band between the one list row and the details | Pre-existing list min-height (not E6b) | low (out of scope) |

Checks that pass:
- Priority tier: only in Tools > Plugins (Advanced); explanation lives behind the "i" tip (3 short paragraphs), no paragraphs in the dialog body from E6b.
- Labels "Run plugins", "Each alone", "Per track", "Shared", "Run alone", "Forget" (Forget has a title tooltip explaining it) understandable; default "Each alone" shown.
- All-themes gate: mirage, studio, hardware, light, gray, pink, hc: segmented row, i icon, Found badge, switch track and note text readable; active segment visible; no clipping.
- Keyboard: mode row and switch reachable, focus rings visible (focus shots).
- Sizes/scales: 1366x768, 1440x900, 150 % — row fits inside the dialog, dialog inside the window.
- axe: 0 serious/critical.
- Plugin names never leave the editor window: window title "Montage Mirage" (no plugin name); names only shown inside the dialog.
- Shared components only: SegmentedControl(showLabel), Switch, Button ghost, Badge, InfoTip.

## MISSING (with stated reason)
- 125 % scale shot: not taken; 100 % and 150 % bracket it and the layout is a single flex row with no breakpoints.
- "i" tip popover open shot: not taken; text read from source (PluginBrowser.tsx:130-134), three short paragraphs.
- Per track active state shot: not taken; same SegmentedControl state as Each alone/Shared.
- Out-of-scope note: the summary line "1 plugin · each file is scanned in a separate process; a crash never takes down the app" is an explanation sentence in the dialog body (help-text rule) but predates E6b (603fa7ad, UX-mixer-plugin-manager); not raised here.

## Follow-up
- `planning/queue/35661a-FIX-DAW-E6b-review.md` (items 1 and 2). Items 3–5 low: no further review round (review-loop cap); item 4 noted in the fix task as optional.
