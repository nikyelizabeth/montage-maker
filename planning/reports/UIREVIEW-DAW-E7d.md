# UIREVIEW-DAW-E7d: automation modes, recording, plugin lanes (independent UI review)

Agent: claude-opus
Result: done
Verdict: **FAIL** (1 high, 1 medium) -> fix task `planning/queue/3570c1a-FIX-DAW-E7d-review.md`

Screens reviewed: Music Studio mixer strip automation mode button (tracks + Master), arrangement track header mode button, automation lane (plugin dry/wet lane, slot-gone notice), plugin slot menu "Automate dry/wet", mode menu, Ctrl K entry.

## Evidence (all Read by me)
- Boards: `planning/designs/concept/MixerV2.png`, `planning/designs/concept/MainV3.png`.
- Builder shots (1366x768): `planning/app/shots/daw-e7d-automation-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`, `daw-e7d-automation-menu-mirage-1366x768.png`.
- Review shots, taken with the new review-only check `planning/app/checks/uireview-daw-e7d.mjs` (isolated temp MM_DATA, test-only Mirage Stub Gain):
  `planning/app/shots/uireview-daw-e7d-{slot-menu,off,write,focus-button,focus-menu,ctrlk,compact,notice}-1366x768.png` and the same set `-1366x768-150.png` (150 %).
- Runs: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e7d.mjs` -> `uireview-daw-e7d 1366x768: 23/23 passed` (final run); `... --dpr=1.5` -> `uireview-daw-e7d 1366x768-150: 22/22 passed` (run before the Ctrl K close step was added). Key lines quoted below.

Key harness output (1366x768):
```
PASS lane notice shown after the plugin is gone {"box":{"x":2190,"right":2568,"y":342},"vw":1366,"laneW":2400,"visibleAtPoint":false,"hitClass":"mixer docked","t":"The plugin slot of this lane was removed. The lane is kept but not played.","clipped":false,"w":378,"label":"Plugin · Dry/wet"}
PASS Enter opens the mode menu; focus lands on (recorded) {"tag":"BUTTON","text":"Off","role":"menuitemcheckbox","checked":"false","inStripMode":true,"visible":true}
PASS mode menu inside the window {"top":556,"bottom":746,"left":1031,"right":1191,"vh":768,"vw":1366,"checkGlyph":[{"t":"Read","before":"none","bg":"rgba(0, 0, 0, 0)","weight":"400"}]}
PASS Tab reaches the strip mode button with a visible focus ring {"reached":{"text":"Automation mode of Audio 1: Read","visible":true}, ...}
PASS Escape returns focus to the mode button
PASS axe: mixer, automation mode buttons (no serious/critical) []
PASS axe: mixer, all serious/critical (recorded; pre-existing ids) ["label-content-name-mismatch:5","listitem:1"]
PASS axe: arrangement (no serious/critical) []
PASS Ctrl K lists the automation mode command ["Automation mode Edit"]
PASS slot menu after the lane exists (recorded) [..."Automate dry/wet" still offered, no checked/disabled state]
```

## Difference table (board / spec vs app)
| # | element | board | app | difference | severity |
|---|---|---|---|---|---|
| 1 | Lane notice when the plugin is missing / slot removed | MainV3: lane is a labelled sub-row; spec (DAW-E7d manager decision): unapplied lane "with its notice" | Notice is `position:absolute; right:8` inside the lane, whose width is the whole timeline (2400 px): it renders at x=2190..2568 in a 1366 px window, so it is never seen at normal zoom (`visibleAtPoint:false`). The lane keeps the full accent line, so it looks exactly like a playing lane; only the label changes to "Plugin · Dry/wet" (shot `uireview-daw-e7d-notice-1366x768.png`). | The user cannot tell the lane is not played. | **HIGH** |
| 2 | Mode menu current state | ux-guidelines: checked/selected state visible; task: state readable without colour | `aria-checked="true"` on the current mode but no glyph, background or weight (`before:none, bg transparent, weight 400`). On open, focus + accent ring land on the first item "Off", so with Touch active the menu looks like "Off" is selected (`daw-e7d-automation-menu-mirage`, `uireview-daw-e7d-focus-menu`). Library `MenuList` (src/renderer/src/ui/Controls.tsx) draws no check and always starts on the first enabled item. | Current mode invisible in the menu; misleading highlight. | **MEDIUM** |
| 3 | Automation line colour | MainV3: "Vox volume automation" line drawn in the track colour (amber) | Every lane uses the accent pink (`rgb(255, 79, 154)`) regardless of the track (Audio 1 is blue) | Lane not visually tied to its track | low |
| 4 | Lane header | MainV3: indented sub-row under its track, name + "automation" kind word | Flush label "MirageStubGain · Dry/wet" at x=16, no track-colour edge, no kind word | Weaker parent link | low |
| 5 | Strip mode button | MixerV2: no automation control (predates feature); M S R row under the dB | 52x20 "Read/Touch/…" menu button between dB and M/S, Master too; not clipped at 100 % / 150 % | Flexible placement (DESIGN-DECISIONS 2026-11-12) | none |
| 6 | Track header mode button | MainV3: no control; row "M S FX dB" | 48 px button on the name row; hidden in compact (S) height (shot `uireview-daw-e7d-compact-1366x768-150.png`), mixer + Ctrl K still reach it | Documented decision | none |
| 7 | Record-mode state (Touch/Write/Latch) | n/a | Accent border + fill + the word; Off muted; Read neutral. Readable in all 7 themes incl. HC and Light | Not colour alone (word always shown) | none |

## Usability findings
| # | finding | evidence | severity |
|---|---|---|---|
| U1 | Unapplied lane (plugin missing / slot gone) is indistinguishable from a playing lane (same as #1) | notice shot, harness `visibleAtPoint:false` | HIGH (#1) |
| U2 | Mode menu: current mode not shown, initial focus on "Off" (same as #2); keyboard users also land on Off, Enter would switch to Off | `focus lands on ... "Off" checked:"false"` | MEDIUM (#2) |
| U3 | Strip in Off: its lanes are ignored for playback and Mix as WAV, but the lane is still drawn at full accent | `uireview-daw-e7d-off-1366x768.png` | low |
| U4 | Slot menu keeps offering "Automate dry/wet" after the lane exists, with no checked/"show lane" state; clicking it again gives no visible feedback (no duplicate is created, correct) | `slot menu after the lane exists` | low |
| U5 | Ctrl K lists "Automation mode" in group "Edit" although it is a mixer/strip command | `["Automation mode Edit"]`, `uireview-daw-e7d-ctrlk-1366x768.png` | low |
| U6 | Track header: "Read" mode button sits one row above the "R" record-arm button; different behaviour, similar letter. Tooltip/aria disambiguate ("Automation mode of Audio 1: Read") | builder shots | low |
| U7 | Mixer axe: 5x `label-content-name-mismatch` (plugin chip list, clip indicator) + 1x `listitem` are serious but pre-existing and not in the E7d controls; mode buttons and arrangement: 0 serious/critical | harness | low (pre-existing, outside E7d; for the A11Y per-studio follow-ups) |
| ok | Keyboard: Tab reaches the strip mode button with a visible ring, Enter opens, Escape returns focus | harness | pass |
| ok | 150 %: no clipped mode buttons, menu inside the window (bottom 747 of 772) | harness `--dpr=1.5` | pass |
| ok | Duplicate controls: strip + header + Ctrl K all reach one command/state (`music.automationMode`); no look-alike button with different behaviour beyond U6 | harness, unit test in DAW-E7d | pass |
| ok | All themes: text, buttons, lane line and diamonds readable in Mirage, Studio, Hardware, Light, Gray, Pink, HC | 7 builder shots | pass |

## Decisions
- Review-loop cap: one fix round only. #1 and #2 go to the fix task; lows #3, #4, U3, U4, U5 are added to the same fix task as optional "if cheap" items, else to queue-hold (no second UIREVIEW). U6 and U7 are not E7d defects (U7 belongs to the A11Y per-studio follow-ups).
- #2 is a shared-library fix (`MenuList` in src/renderer/src/ui/Controls.tsx): the fix task owns that one component in addition to 3570c's Owns, per the "fix it in the library first" rule; it changes every checkable menu (desired).
- No product code changed in this task.

## Follow-ups
- `planning/queue/3570c1a-FIX-DAW-E7d-review.md` (Opus, lane A).
- Manager: SIGNOFF after the fix.
