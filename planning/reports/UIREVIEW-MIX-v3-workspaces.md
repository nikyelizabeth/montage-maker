# UIREVIEW-MIX-v3-workspaces

Agent: claude-opus
Result: done
Verdict: **FAIL (medium)**: 2 medium, 9 low. No high.
Release: mixer-v3
Reviewed commit: 6cda8a6b6 MIX-v3-workspaces

## Method
- Boards read as images: MixerV3.png, MixerV3-recording.png, MixerV3-mastering.png, MixerV3-live.png, MixerV3-vocal.png.
- App shots: **none exist** (planning/NO-APP-HARNESS: harness paused; the builder's report lists no shots). I judged from code and tests:
  `src/renderer/src/components/music/mixerConsole.tsx` (whole file), `mixerConsoleModel.ts` (whole), `Mixer.tsx` 960–964 and 1115–1244, `mixer.css` 73–91, `mixerNav.tsx:44`, `src/shared/commands.ts` (recording/monitor ids).
- Clip-content rule: the Mixer has no clips. Thumbnails and waveforms are not affected.

## Difference table

| # | Element | Board | App (from code) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Esc in Live / mix focus | "Mix focus · Unrelated chrome hidden · Esc exits": Esc leaves **focus** (the hidden chrome) | Focus is the whole Live workspace, so Esc (`useConsoleCommands` keydown, mixerConsole.tsx:70-76) leaves **Live**: large M/S/R, scenes and banks all go | One stray Esc during a performance (closing a tooltip, a mistaken key) drops the performer out of the performance layout. The board means Esc exits focus only. | **medium** |
| 2 | Esc with VCA spill open in Live | (n/a) | Spill Esc (Mixer.tsx:1003) and focus Esc both listen on window and neither calls `preventDefault`, so **one Esc closes the spill and leaves Live** | One key does two different things. Esc should undo only the innermost state. | **medium** (same fix as #1) |
| 3 | Channel list preference | Live/Vocal show the list; other boards don't | `set()` calls `setChannelNavOpen(consoleLayout(id).nav)` on **every** switch (mixerConsole.tsx:46), which overwrites the per-profile "Channel list" choice. Picking Recording, Mastering or Mixing closes a list the user opened. | A layout switch silently changes a remembered user preference. The fix should restore the user's own choice when leaving Live/Vocal. | low (bundled into the fix) |
| 4 | Overview row in Live | Overview swatch row still visible (MixerV3-live.png y≈219) | `!layout.focus` hides `MixerOverview` (Mixer.tsx:1196) | The app hides more than the board does. The board's "unrelated chrome" is the Add row and the dock, not the navigator. | low (bundled) |
| 5 | Switcher order | Recording · Production · Mixing · Mastering · Live · More ▾ | Mixing · Recording · Mastering · Live · More ▾; Production disabled under More | Order differs. This was the builder's choice (default first, unbuilt console not shown as a primary pill). Acceptable. | low |
| 6 | Focus banner action | "Fullscreen mixer" button on the right | "Exit focus" button; no fullscreen | Fullscreen is not built (taskbar-safe rule; outside Owns). The Exit button is clearer. | low |
| 7 | Recording console | Input monitor, Auto on record, Rec armed ×3, Punch, Loop takes, Countdown 1 bar | Punch, Punch in/out, Record source…, Recorder & inputs…, Talkback | No registry commands exist for input monitor, auto input, loop takes or count-in (checked commands.ts). Pointing to Tools is the honest choice. The cheap **Rec armed ×N** readout is missing. | low |
| 8 | Headphone mixes · Talkback | Cue 1–4, Talkback, Dim speakers, TB mic · Interface | Talkback + a text pointer to the monitoring bar | Cues and Dim are already on the always-on monitor bar, so leaving them out avoids duplicate controls. OK. | low |
| 9 | Mastering dock | Master chain + Effects on Master… + A/B/C; Loudness history sparkline + I/S/TP; Reference: Ref A, Match LUFS, Width, Tone | Chain list + Effects on Master… + Mix / Reference + Mastering tools…; "Loudness history is beside the Master strip" | The loudness card already exists beside Master, so it is not duplicated. Match/Width/Tone do not exist as features. A/B/C = header snapshot pills. | low |
| 10 | Dock tabs (Monitoring/Metering/Mastering/…/Controller) | Tabbed dock, workspace selects the tab | Single workspace panel under the strips | Product has no tabbed dock; recorded in DESIGN-DECISIONS. Already in the builder's follow-ups. | low |
| 11 | 1366×768 header row | One header row | ConsoleSwitcher (label + 4 pills + More) added to `.mx-view`, which already holds filter, search, Narrow/wide, view menu, Views, Snapshots and up to 4 snapshot pills | Probably wraps to two rows at 1366 px. This cannot be verified while the harness is paused. Check it on the next harness run. | low (unverified) |

Matches (no difference): CONSOLE label + selected pill (`selected` → aria-pressed); More ▾ summary shows "Vocal ▾" selected (as MixerV3-vocal.png); Live 32 px M/S/R (`.mx-big`); channel sidebar on in Live/Vocal; scenes from saved mixes with "+ Scene" (`music.mixSnapshotSave`, one undo per recall); Bank 1–8 / 9–16 jump only; MCU shown as disabled "Control surface" with LAN-only opt-in tooltip (honest UI); every panel button is a shared `Button` running an existing registry command; 5 held `music.console*` commands are registered (Ctrl K) and kept out of shortcuts; the Esc handler skips inputs, open menus and dialogs.

## UX checks
- Duplicate controls: Talkback (monitor bar + Recording panel) and scenes (Live panel + header snapshot pills) are two access points to one command. The boards show the same duplication. OK.
- Priority tier: Mixing default unchanged. Unbuilt consoles are disabled labels under More (Rare tier). OK.
- Labels: clear and truthful. "Recorder & inputs…" and "Mastering tools…" dispatch `mm-open-mixer-tools` instead of a command. That is acceptable (same as the existing Tools opener).
- Keyboard/focus: shared Button/DetailsMenu. Esc scope is wrong (#1, #2).
- 1366×768: unverified (#11).

## MISSING (with reason)
- Input monitor / Auto on record / Loop takes / Countdown: no command exists; they live in Tools › recorder.
- Reference Match LUFS / Width / Tone, Fullscreen mixer, tabbed dock, insert-chain presets: features not built (builder's follow-up list).

## Follow-up
- Fix task: `planning/queue-hold/2160a06b-FIX-MIX-v3-workspaces-review.md` (items #1–#4, #7 readout). It requires re-review `2160a06bb-UIREVIEW-MIX-v3-workspaces-fix.md`. Named per AGENT-PROMPT rule 9 (own prefix 2160a06a + letter), so it sorts before 2160a07. Review-loop cap: this is the one FIX round.
- Next harness run: shoot the 5 workspaces at 1366×768 and 1920×1080 (item #11).

## Tests
None run. This is a review only; no product code changed (Must-not-touch src/test). Builder's quoted results: typecheck clean, mixerV3Workspaces 6/6, full npm test 7522 / 0 fail.

In-app: harness paused (planning/NO-APP-HARNESS).
