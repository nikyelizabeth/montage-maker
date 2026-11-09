# UIREVIEW-UX-one-page-selector-left — independent UI review

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 2 medium, 8 low). Fix task queued: `planning/queue/3451yi1x1a-FIX-UX-one-page-selector-review.md`.

The core of the change is right. Every studio bar and page bar has exactly one "● <name> ▾" pill at the left, the centred page menu is gone, the centre shows only the project name and save status, and Home keeps its own tab row. The two medium findings are about the Video | Music | Music Video tabs next to the pill. On page bars they show the wrong current state, and Music Video Studio does not show them at all.

## Journey status
Switching between studios and pages works from every bar, as the shots and the builder's in-app run show (92/92, `ux-one-page-selector-shots.mjs`). I did not re-run the harness: the task allows a re-shoot only when a shot is missing, and none was missing. No journey regressed.

## Images read (checkpoint 1)
Boards: planning/designs/concept/MainV3.png, VideoEditorV3.png, BrowserV3.png, HomeV2.png.
App shots (planning/app/shots/), all read:
- ops-video-mirage-1440x900, ops-video-mirage-1366x768, ops-video-light-1440x900, ops-video-light-1366x768
- ops-video-advanced-mirage-1440x900, ops-video-advanced-mirage-1366x768
- ops-library-mirage-1440x900, ops-library-mirage-1366x768, ops-library-light-1440x900, ops-library-light-1366x768
- ops-browser-mirage-1440x900, ops-browser-mirage-1366x768, ops-browser-light-1440x900, ops-browser-light-1366x768
- ops-music-mirage-1440x900, ops-music-mirage-1366x768, ops-music-light-1440x900, ops-music-light-1366x768
- ops-home-mirage-1440x900, ops-home-mirage-1366x768, ops-home-light-1440x900, ops-home-light-1366x768
- Also: test/ui/baselines/combined-mirage-1366x768@100.png (Music Video Studio bar, committed by the builder in f63b253e). No ops-* shot exists for that studio.

Code read for behaviour: `src/renderer/src/components/Header.tsx` lines 320–374 (`pagePill`, `pagePillItems`, `studioTabs`).
Side-by-sides: planning/reports/fidelity/uireview-one-page-selector-browser.png (BrowserV3 vs ops-browser-mirage-1440x900), planning/reports/fidelity/uireview-one-page-selector-video.png (VideoEditorV3 vs ops-video-mirage-1440x900).

## Board vs app (checkpoint 2)

| # | element | board | app | difference | severity |
|---|---|---|---|---|---|
| D1 | Studio tabs on page bars (Library, Browser) | BrowserV3: pill only, no studio tabs | "● Library ▾" / "● Browser ▾" pill, then Video \| Music \| Music Video with **Video shown active** (pressed, `aria-checked=true`, Header.tsx:365) | Two controls at the left give two different answers to "where am I": the pill says Browser and the tabs say Video. A screen reader announces "Video, radio, checked" while the user is on the Browser page. The active look belongs to the current destination. | **medium** |
| D2 | Studio tabs in Music Video Studio | MainV3 / VideoEditorV3: the tabs show all three studios, with the current one active | Music Video Studio bar (baseline combined-mirage-1366x768@100): pill only, **no tabs** (`studioTabs` returns null when `p.studio === 'combined'`, Header.tsx:344) | The tabs are there in Video and Music Studio but disappear in the third studio of the same group. A user who reached Music Video with a tab loses the tab row to go back. DESIGN-DECISIONS only gives "as before" as the reason, which is not a usability reason. | **medium** |
| D3 | Pill label on pages | BrowserV3 "● Browser studio ▾" | "● Browser ▾" | Manager decision: pages are not studios. Accepted. | low (accepted) |
| D4 | Pill dot colour | BrowserV3 / VideoEditorV3: green dot (Browser), blue dot (Video), pink dot (Music) | White/neutral dot on every pill | The dot does not carry the studio colour. | low |
| D5 | Browser breadcrumb (tab row, right) "Home · Library · Player · Browser · Documents" | shown | not shown | MISSING, and it was missing before this task too. The pill covers the same destinations, so it would duplicate the selector. Recommend it stays omitted. | low |
| D6 | Video Quick < 1440 px | VideoEditorV3: tabs beside the pill | Tabs hidden at 1366 (Quick only); Advanced 1366 and Music 1366 keep them | Inconsistent between Quick and Advanced at the same width, but the reason is recorded (the AI button was clipped by about 20 px) and the pill still lists the studios. Accepted manager decision. | low (accepted) |
| D7 | Home tab row | HomeV2: Home Library Player Browser Documents | Home Library Player Browser Split Convert Jobs (shared list) | Documents is not built. Split/Convert/Jobs come from the shared list. Correct. | low |
| D8 | Centre | "Summer Road Trip · Montage 1" + Saved / "Research · Coast" + Saved | project name + Saved, no page menu | Matches the task (centred menu removed). | none |

### Standing owner rules (checked)

| rule | seen | status |
|---|---|---|
| One page selector, at the left | 1 pill at the left on every bar, no centred menu, in all 22 shots | OK |
| "Music Video" naming | tabs and pill read "Music Video", and "Music Video studio" in the baseline | OK |
| AI button + estimate chip in bars with Export | Video Quick and Advanced: "Est. export: up to 3 s" + Export + AI; Music Video baseline: "Est. export: 2 s" + Export + AI | OK |
| AI button in place of "···" | Video Advanced shows **both** AI and a "···" button (ops-video-advanced-*) | low, not from this change (pre-existing, outside the parent's Owns) |
| Menu row File Edit View Media AI Tools Window Help | Video Studio adds Timeline, Clip (light) and also Trim, Playback (mirage shots); Library/Browser/Music show the 8 owner menus | **pre-existing, not from this change**: the parent task had "menu row contents" in Must-not-touch. Recorded as a manager item (M-1 below), not in the fix task. |

### MISSING items with reason
- D5 Browser breadcrumb: omitted on purpose. It would be a second page selector on the Browser page, which is the duplicate the owner removed on 2026-11-08 23:09.

## UX check (philosophy addendum)

| check | finding | severity |
|---|---|---|
| Duplicate controls | Pill + studio tabs: accepted studio shortcut per the task. On page bars, though, the pair disagrees about the current state (D1). | medium (D1) |
| Look-alike buttons, different behaviour | None. Pill and tabs look different; the Home tabs (navigation) and studio tabs (radiogroup) are visually distinct. | — |
| Priority tier | The pill is Primary and always visible. The tabs are a Secondary shortcut, so hiding them at narrow Quick widths is acceptable. | — |
| Labels / tooltips | Pill title "Switch studio or page", aria-label "Page: <name> (switch studio or page)". Clear. On pages the aria-label "Page: Browser" is correct; on studios it reads "Page: Video studio" (slightly odd but it matches the manager decision). | low |
| Registry / Ctrl K | Every pill item runs a registry command (`studio.*`, `file.home`, `workspace.*`, `player.open`; Header.tsx:338–340), and the builder's unit test checks each command is registered. | OK |
| Small window 1366x768 | No clipped bar element in any 1366 shot. Video Quick drops the tabs (D6); Lock Browser drops its label (recorded earlier). | OK / low |
| Keyboard / focus | The pill is a shared Menu with menuitemradio items. The builder's harness checked Tab reaches it and ArrowDown moves Video Studio → Music Studio. The tabs are a roving-tabindex radiogroup with Left/Right arrows (Header.tsx:349–364). On page bars the roving tab stop sits on "Video", which repeats D1 for keyboard users. | covered by D1 |

## Manager items (not in the fix task)
- M-1: the menu row in Video Studio has extra top-level menus (Trim, Timeline, Clip, Playback) against the owner rule "File Edit View Media AI Tools Window Help". Mirage and light shots of the same studio also show different sets: Trim/Playback appear only in the mirage shots. This is outside this change and outside the parent's Owns. It needs its own task.
- M-2: Video Advanced shows "···" next to AI (owner rule: AI where "···" was). This is pre-existing.

## Commits
- Report + side-by-sides + fix queue file: see CODEX-LOG line for the sha.

## Deviations
- No product code changed, and no baseline touched.
- I updated planning/CODEX-TASK.md (STATE/Status), CODEX-REPORT.md and CODEX-LOG.md as the finishing rules require (outside the task's Owns line, which lists deliverables only).
