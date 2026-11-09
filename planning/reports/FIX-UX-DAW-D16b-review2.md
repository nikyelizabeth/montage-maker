# FIX-UX-DAW-D16b-review2 — piano roll More popover placement + bounce-control lows

Agent: claude-opus
Date: 2026-11-09
Result: done

## Journey status
Music Studio › piano roll › Freeze / Bounce (offline and real-time): no regression; at 1366x768 and 125 % the whole More popover (Instrument, Freeze/Bounce/Mode, Sampler, Transform/Scale/Delete MIDI clip) is now visible without scrolling anything.

## What / why
- **N1 (medium)**: `.piano-more-body` (PianoRoll.tsx) is placed with the shared `usePopoverPlace` hook (src/renderer/src/components/usePopoverPlace.ts, the same placement as the shared `Popover`/`Tooltip`/menus: `placePopover`). It is `position: fixed` with the computed left/top/max-height, so the lower panel's scroll area no longer clips it; it opens below the More button, flips above when there is no room below, stays inside the window (taskbar-safe), and scrolls itself only when the window is too small for it. z-index 30: above the panels, under the toasts (40), so the Saved toast is still on top (existing harness check). No new shared pattern; `<details>` kept (no outside-click close, so a running bounce is not hidden by a click on the grid).
- **N2 (low)**: `.piano-more-body > .sampler-editor { flex-basis: 100% }`: Sampler starts its own row; the status + Cancel row never moves it.
- **N3 (low)**: the Mode label uses `--state-disabled-opacity` (the token the shared disabled controls use) while its list is disabled (`:has(select:disabled)`).
- **N4 (low)**: checked: every disabled shared control uses `opacity: var(--state-disabled-opacity)` (0.4, tokens.css); the high-contrast theme has no own disabled-contrast rule (docs/spec/ux-guidelines.md, docs search) and WCAG exempts disabled controls. Decision: no token change (also outside this task's Owns). Recording-HC shot Read: disabled Freeze/Bounce/Mode are dim but legible.
- **N6 (low)**: InstrumentFreeze reads `busy` / `realtime` from the `instrumentBounce` store (`useSyncExternalStore`), which now also holds `startedAt` so the elapsed time survives a remount; a remounted pane does not steal focus (only the instance that started the bounce moves focus to Cancel). Found while testing it: the remount also reset the chosen Mode to Offline, so the next bounce silently ran offline: the Mode is now kept per track for the session in the same store (`chosenBounceMode` / `chooseBounceModeFor`). A second bounce cannot start while one runs (`getBounceUi().busy` guard; buttons disabled).
- Help: docs/help/music/instruments.md says the status/Cancel and the chosen Mode survive switching page and back; help image re-copied from the new 1280x800 recording shot.

Touched modules: renderer music components (PianoRoll.tsx, InstrumentFreeze.tsx, pianoRoll.css), renderer store (store/instrumentBounce.ts), test/instrumentFreezeUi.test.ts, planning/app/checks/rt-bounce.mjs, docs/help/music, docs/MAP.md (regenerated). Not touched: native/, src/main, audio protocol, encryption/protected media, commands.ts (no new command).

## Difference table
| Element | Review finding | App now (evidence) | Status |
|---|---|---|---|
| More popover at 1366x768 (Mirage/light/HC) | N1: body inside the lower panel's scroll area, rows clipped | fully visible bottom-right, all six sections inside it and on top (hit test), no own scroll; rt-bounce-idle/recording-{mirage,light,hc}-1366x768.png | fixed |
| More popover at 125 % | N1: top/bottom rows cut | fully visible (box 797,565 560x183 in a 1371x770 CSS viewport); rt-bounce-recording-mirage-1366x768-125.png, rt-bounce-idle-mirage-1366x768-125.png | fixed |
| More popover with the More button in view | — | flips above the button when there is no room below; rt-bounce-remount-recording-1366x768.png | ok |
| Sampler disclosure | N2: on the Freeze/Bounce/Mode row, jumps when recording | own row in idle and recording shots (harness `samplerOwnRow` true in every shot) | fixed |
| Mode label while busy | N3: full contrast | dimmed with the list in all three recording shots | fixed |
| HC disabled button text | N4: low contrast | checked, no token change (reason above) | no change (decision) |
| Status + Cancel after remount | N6: lost | Mix → Arrange during a real-time bounce: status + Cancel back, Cancel works, nothing added, Mode still Real-time; rt-bounce-remount-recording-1366x768.png | fixed |
| Saved toast vs popover | (regression found during this task: popover z 200 covered the toast) | popover z 30 < toast 40; harness check passes | fixed |

## Tests (real output)
- `npm run typecheck`: `tsc --noEmit`, no errors.
- `node --import ./test/ts-hooks.mjs --test test/instrumentFreezeUi.test.ts test/realtimeBounce.test.ts test/uiReachability.test.ts`: `tests 17, pass 17, fail 0` (new: "N6: a pane mounted while a real-time bounce runs … shows status + Cancel from the store").
- `npm test`: `tests 3032, pass 3031, fail 0, cancelled 0, skipped 1`.
- `npm run build`: ok (electron-vite, renderer built in 648ms).
- Harness `planning/hw.ps1 check planning/app/checks/rt-bounce.mjs`: **51/51 passed** (first run 40/50: the toast-over-popover check failed with popover z-index 200 and the remount reset the Mode to Offline so later bounces ran offline — both fixed, then 51/51).
- `npm run docs:map:check` reported stale → `npm run docs:map` regenerated (1332 files).

## In-app checks / shots (all Read)
planning/app/shots/: rt-bounce-idle-mirage-1366x768.png, rt-bounce-recording-mirage-1366x768.png, rt-bounce-recording-light-1366x768.png, rt-bounce-recording-hc-1366x768.png, rt-bounce-recording-mirage-1366x768-125.png, rt-bounce-remount-recording-1366x768.png, rt-bounce-recording-1280x800.png (others re-shot by the same run: idle-light/hc, done-1366/1280, ctrlk-cancel, idle-125). Help image docs/help/music/images/instrument-bounce-realtime.png = new 1280x800 recording shot.

## Codex decisions
- Kept `<details>` + shared `usePopoverPlace` instead of switching to the shared `Popover` component: `Popover` closes on any outside click, which would hide a running bounce's Cancel when the user clicks the grid; the placement code is the shared one either way.
- In the 1366 shots the lower panel is scrolled by 71 px (the harness focuses the note grid before Ctrl+S, which scrolls the panel), so the More button itself sits under the tab row while the popover is placed below it. The popover is still fully inside the window; the harness no longer scrolls anything itself. Left for the reviewer to judge (noted in 3452b1d).
- Mode memory is session-only view state (not saved in the project): safest, no project format change.

## Follow-ups
- `planning/queue/3452b1d-UIREVIEW-DAW-D16b-review2.md` (Opus) re-review.
