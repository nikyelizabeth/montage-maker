# UIREVIEW-MIX-v3-customize-clipboard

Agent: claude-opus
Result: done
Verdict: **PASS**: 0 high, 0 medium, 12 low.
Release: mixer-v3
Reviewed commit: 13b00aa1d MIX-v3-customize-clipboard

## Method
- I read both boards as images: MixerV3-inspector.png (right column "Customize mixer", plus the "Channel · Vox" column) and MixerV3.png (header More ▾).
- App shots: **none exist**. The harness is paused (planning/NO-APP-HARNESS), and the builder's report lists no shots. I judged from the code and tests:
  `src/renderer/src/components/music/mixerCustomize.tsx` (whole file), `mixerClipboardModel.ts` (whole file), the diff of `Mixer.tsx` (header line 1170, board line 1242; `consoleOn` at 962), `mixer.css` 88–95, `stripSections.tsx` `setStripSection`, `stripSectionsModel.ts` `sectionOpen`, the 4 new ids in `src/shared/commands.ts`, and `test/mixerV3Clipboard.test.tsx`.
- Clip-content rule: the Mixer has no clips. Thumbnails and waveforms are not affected.

## Difference table

| # | Element | Board | App (from code) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Header More ▾ position | Far right, after Verse A / Chorus B / Inspector | Inline after the snapshot pills, with a status note beside it (up to 28ch) | It is not right-aligned, and the Inspector button is absent because there is no channel inspector yet. Same menu, different spot. | low |
| 2 | Layout widths | Standard strips / Compact / Wide | Wide strips / Narrow strips | The product has 2 widths. The third is not built (builder's MISSING with reason). | low |
| 3 | Section checkboxes | ☑ Inserts, ☑ Mini EQ, ☑ Sends, ☐ Advanced meters, ☐ Spectrum, ☐ Channel nav sidebar | Inputs & inserts, Mini EQ, Sends, Channel list (live); "LUFS / true peak on strips" and Spectrum disabled with a "not built yet" tooltip | The labels follow the app's existing names (Channel list), and unbuilt options are honest disabled rows. Correct choice. | low |
| 4 | Meter modes | Peak / RMS / LUFS / TP pills | Peak / RMS / Peak + RMS; "VU, K-system…: Tools › Meters" | Per-strip LUFS/TP is not built, so it is not drawn as a live button. Heading "Meter type" vs "METER MODES". | low |
| 5 | Console workspace | Mixing / Recording / Mastering / Live / Vocal / Drum / Video | 5 real pills + Production / Drum / Video Audio disabled | Matches the ConsoleSwitcher (one command set, 2 access points as on the board). Note: a switch here still overwrites the "Channel list" checkbox. That is already item #3 of the queued fix 2160a06b. | low |
| 6 | Save as template… | Button | Hint "saved layouts: Views ▾" | No duplicate control. Views ▾ already saves layouts. | low |
| 7 | Colours / density | "Accent · Mirage pink" field + "Follow app theme & UI scale" | Text: "Follows the app theme and UI scale" | Accent is brand-locked (NOTES #84), so no control is the safe choice. | low |
| 8 | Channel · Vox inspector column | Effects/EQ/Dynamics/Sends/Routing tabs, chain, EQ curve, sends, routing, notes | Not built; the Customize card sits beside Master/loudness | Out of this slice's scope (builder follow-up). Per the board, the clipboard's "inspector" entry point is therefore only More ▾ and Ctrl K. | low |
| 9 | Plain "Paste settings" scope | (not specified) | Pastes every part, including **Output** and **Colour & icon** | Copy Kick (→ Drum bus) and paste onto Vox, and Vox is re-routed to Drum bus and recoloured. It is labelled ("Paste every setting…"), reported in the status line and undone in one step, so it is not data loss. Still, routing changes are surprising from a plain Paste. Recommendation: plain Paste leaves Output and Colour & icon out, and Paste special keeps them. | low |
| 10 | Keyboard / focus on Customize | — | The panel is a non-modal `<aside>` placed **after** the strips, Master and loudness in DOM order. Opening it does not move focus, and Esc does not close it. | A keyboard user has to Tab through every strip to reach the panel. ✕ and Ctrl K "Customize mixer…" do work. Recommendation: focus the panel heading on open, and Esc (when focus is inside) closes it and returns focus to More ▾. | low |
| 11 | Status note | — | "Copied Kick settings" / "Pasted to 3 strips…" stays until the next copy or paste | A stale line remains in a crowded header. Recommendation: clear it after a few seconds or on selection change. | low |
| 12 | 1366×768 header | One header row | More ▾ + note added to `.mx-view` (which already holds filter, search, width, views, Snapshots, up to 4 pills, ConsoleSwitcher) | It probably wraps. The 280 px panel also takes strip width at 1366 (the board does the same with its 280 px column). **Unverified** while the harness is paused. Shoot at 1366 and 1920 on the next harness run. | low (unverified) |

Matches (no difference): the "Customize mixer" title + ✕ close; the 280 px card; uppercase section heads; "Switching never changes audio settings" text; Paste special in More ▾ (board NOTES) with a shared `Dialog` + `Checkbox`; Plug-ins / Automation shown as disabled rows with truthful tooltips; Copy is disabled unless exactly one strip is selected, and Paste / Paste special are disabled with a reason in the tooltip; every control writes an existing per-profile store (no new pref format, no project change); the clipboard is memory only and never copies the strip note; paste is ONE `batch` command (one undo) with a per-part model check (a locked strip keeps level/pan/trim/sends/output, and refused parts are listed per strip); effects get fresh ids and a return never sends to itself; 4 commands registered in `src/shared/commands.ts` (Tools category, therefore held; no shortcuts; Paste ones need `project-writable`); only shared `Button` / `Checkbox` / `Dialog` / `DetailsMenu`, no raw controls; main window only (`consoleOn` = not docked, not view window).

## UX checks
- **Duplicate controls:** the console pills (switcher + panel) and the width toggle (header button + panel) are two access points to one store. The board shows the same pairing. OK.
- **Priority tier:** Customize and the clipboard sit behind More ▾ (Advanced tier) and Ctrl K. They do not add to the primary header except the status note (#11). OK.
- **Labels:** clear and truthful. Disabled rows explain why. "More ▾" appears twice in the header (console More and mixer More), as on the board. The accessible names differ ("More mixer options"). OK.
- **Command registry:** all 4 actions are registered and reachable via Ctrl K. OK.
- **Clutter:** the status note (#11) and header width (#12) are the only concerns.
- **Keyboard/focus:** see #10.
- **Read-only project:** the header Paste buttons do not check `project-writable`. A refused `musicCommand` surfaces as "Not pasted: …", so the outcome is honest. Low, not listed separately.

## MISSING (with reason)
- Third strip width, per-strip LUFS/TP meters, the spectrum overlay, the accent control, Save as template (Views ▾ covers it), the channel inspector column, and plug-in state / automation paste. These features are not built or are brand-locked; they are on the builder's follow-up list.

## Follow-up
- No fix task (no high or medium). The 12 lows go to the manager; #9 and #10 are the most worthwhile polish items.
- Next harness run: shoot the Mix page at 1366×768 and 1920×1080 with Customize open and the Paste special dialog (#12).
- Manager SIGNOFF requested.

## Tests
None run. This is a review only; no product code changed (Must-not-touch src/test). Builder's quoted results: typecheck clean, mixerV3Clipboard 5/5, gate set 137 pass, full npm test 7527 / 7515 pass / 0 fail / 12 skipped, build ok.

In-app: harness paused (planning/NO-APP-HARNESS).
