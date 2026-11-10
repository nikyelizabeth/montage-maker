## STATE (updated 2026-11-10T13:10 by claude-opus)
Last commit: d7cef739 FIX-ARCH-B2: report, log, STATE, Status done; queue 3503c last UIREVIEW round (claude-opus)
Done: 1, 2, 3, 4 (review written; verdict PASS for the fix round; 2 medium polish items in queue-hold/3465v5-ARCH-B2-song-bar-polish.md)
Next action: none (task done; manager writes SIGNOFF)
Failing: none
Files in progress (uncommitted): none of mine (harness re-runs rewrote arch-b2-song-*/arch-b2-slice shots; not committed)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review
Owns: planning/reports/UIREVIEW-FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this fix; review it strictly and independently. This is the LAST review round for ARCH-B2 (review-loop cap, CURRENT-RULES 2026-11-10 04:20): do NOT queue another fix task. Anything still high/medium goes to `planning/queue-hold/` as one visual polish v5 item (file name `3465v5-ARCH-B2-<topic>.md`), anything low goes in the report only.

Screen: Music Video studio (Advanced), studio bar and preview toolbar, WITH a song loaded (`npm run fixture:demo -- --kind combined`, "Demo Combined").
Targets: SIGNOFF 2026-11-08 16:03/17:28 chrome (estimate chip, pink "Export video", More, AI gradient button all inside the bar), board intent planning/designs/concept/VideoEditorV3.png, and the previous review planning/reports/UIREVIEW-ARCH-B2-vertical-slice-music-video-bar-docking.md (#1 high: Export clipped at 1440 with a song; #2 medium: preview toolbar wraps at 1024).
Evidence: planning/app/shots/arch-b2-song-{1024x768,1366x768,1440x900,1920x1080}-{mirage,light,hc}.png and arch-b2-song-bar.json from planning/app/checks/arch-b2-song-bar.mjs; the fix report planning/reports/FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review.md. Re-run the check yourself after `npm run build`: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/arch-b2-song-bar.mjs` (must print ALL PASS). Also re-run planning/app/checks/arch-b2-slice.mjs (no-song bar + docking; must stay 11/11).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls on the same screen; look-alike buttons with different behaviour; control in the wrong priority tier (primary action buried, rare action prominent); unclear labels/icons/tooltips (in particular the compact âŠž Add panel / â¬š Draw panel icons at 1024: are tooltips and accessible names clear?); next step not obvious; clutter vs wasted space (e.g. empty space in the 1440 bar while TIMECODE and BAR|BEAT|TICK have given way); small-window (1024x768, 1366x768) usability; keyboard/focus. Builder deviations are OK only if Flexible-tier and recorded with a reason; a deviation touching the Protected tier is high.

## Checkpoints
1. Read EVERY target image and EVERY app shot yourself (Read the images; do not rely on the builder's report). Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row File Edit View Media AI Tools Window Help; "Music Video" naming; AI button + estimate chip before Export; one page selector on the left; honest UI; tokens/typography; all themes). **Done when** every shot is listed as read in the report.
2. Confirm Video studio is unchanged (G2): its Advanced preview toolbar and bar look the same as before (qa:ui video rows or a Video shot at 1024/1440). **Done when** the report states the evidence.
3. Write planning/reports/UIREVIEW-FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review.md: verdict PASS or FAIL, then a table: element | target | app | difference | severity (high / medium / low as in the template). MISSING items with their stated reason separately. **Done when** the report is committed (git add -f).
4. High/medium left: one queue-hold file (see Goal), no new fix task. Then set Status: done and append the CODEX-LOG line. The manager writes the SIGNOFF line.
Never change product code in this task.

## Manager decisions (made by the fix builder, FIX-ARCH-B2)
- Origin: the clipped Export predates B2. The parity oracle in test/studioRegistry.test.ts proves studioBarLayout is identical to the pre-B2 algorithm for every no-song input, and that algorithm never budgeted the song-only BAR|BEAT|TICK block or the Â« 1x Â» rate buttons. Not re-proven with a second build (Codex decision: the oracle is exact).
- The song case uses measured widths (HEADER_WIDTHS.songCentre); a new give-way item 'bars' (BAR|BEAT|TICK) goes right after Quick|Advanced, before the timecode. No-song layouts are unchanged (parity test still passes 0-2600 px).
- The fit stays conservative: at 1366 and 1440 with a song both counters give way (TIMECODE + BAR|BEAT|TICK return from about 1600 px). Recorded as a low "wasted space" item, not fixed (the static widths for tabs/estimate/export cannot change without breaking no-song parity).
- Preview toolbar fix is Music Video only: AdvancedView sets data-studio="combined" only for Music Video; a CSS container query (preview â‰¤ 620 px) makes Add panel / Draw panel icon buttons (text kept as accessible name, tooltips unchanged) and tightens icon padding/gaps. Video's toolbar is untouched (G2); it may still wrap at 1024 â€” that belongs to Video's B3 migration, not this loop.
- At 1024 the toolbar fits with 0 px to spare (415/415 px). At 125 %+ scale it may overflow; that is a polish v5 item if seen.
