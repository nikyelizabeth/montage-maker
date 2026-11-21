# 3715c1b1aa-FIX-hw-insert-tooltip-side-warn-contrast

Agent: claude-opus
Result: done

## Journey status
No journey stage changed. Music Studio hardware-insert editor only: the shared-mode tooltip no longer covers the rate warning, and warn text reads at >= 4.5:1 in every theme.

## What / why
- D3 (tooltip covered "Measured at 44.1 kHz; the device runs at 48 kHz"):
  - `src/shared/popover.ts` `placePopover(..., align, prefer = 'below')`: new optional preferred side. `'above'` mirrors the existing rule: above when it fits (or has at least as much room), otherwise below; still clamped inside the viewport. Default path is byte-for-byte the old rule.
  - `usePopoverPlace(open, align, prefer = 'below')` passes it through; `Tooltip` gets one optional prop `side` (default `'below'`).
  - `InsertEditor.tsx`: only the shared-mode icon Tooltip uses `side="above"`. Every other caller keeps the default.
- D6 (Light warn text 3.47:1):
  - New `--state-warning-text` token, mirroring `--state-error-text`: `:root` = `var(--warn)`; `:root[data-theme='light']` = `color-mix(in srgb, var(--warn) 75%, black)`; `:root[data-skin='gray']` = `color-mix(in srgb, var(--warn) 60%, white)`. `.ui-tone-warn` now uses it for text. `--state-warning` (fills/icons) unchanged.
  - **Claude decision:** Gray override added. The new contrast row (every surface + `--surface-raised`) showed plain `--warn` on Gray's raised surface is ~3.7:1 (a real bug in the same component, not in the task text). Safest fix is a Gray-only text mix; all other dark skins keep plain `--warn` (Mirage 4.59, HC 5.18, Pink 5.59, Studio/Hardware pass in the unit test).

## Deviations from Owns
- `src/shared/designTokens.ts`: `tokens.css` is GENERATED from it (`npm run ui:tokens`, header "Do not edit by hand"); the token had to be added there. Added `STATE_WARNING_TEXT_TOWARD = { light: 0.25, gray: 0.4 }`.
- `test/themeContrast.test.ts`: the only contrast test (the Owns glob `test/ui/*contrast*.test.ts` matches no file); the warn-text row was added there.
- Gray override block beyond "one token per theme block" (see decision above).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/popover.test.ts test/hardwareInsertEditor.test.tsx`: tests 21, pass 21, fail 0 (new: "placePopover prefer above: above when it fits, falls back below when not; default unchanged").
- `node --import ./test/ts-hooks.mjs --test test/themeContrast.test.ts`: tests 18, pass 18, fail 0 (new: "every theme: --state-warning-text reads on every surface and on --surface-raised (4.5:1; 3715c1b1aa D6)").
- `npm run typecheck`: clean.
- `npm run build`: built (main/preload/renderer).
- Full `npm test`: first run exited 1, but its output was truncated before the summary, so the failing test could not be identified. Immediate re-run: `tests 6532, pass 6521, fail 0, skipped 11`. Treat the first run as an unidentified possible flake (it ran right after the qa:ui harness).
- `npm run docs:map`: regenerated (1-line change).

## In-app checks
`planning/app/checks/hw-insert-shared-warning.mjs` (via planning/hw.ps1):
- D3 INFO line turned into gated checks `<theme>: tooltip does not cover the rate warning` (tooltip open, no overlap, tooltip bottom <= icon top) and `<theme>: warn text contrast >= 4.5:1`.
- Mirage tooltip read as null at measure time in 3715c1b1a: cause is focus emulation, which only starts with the first capture. Fixed with a throwaway warm-up capture into the temp scratch folder before measuring, plus up to 3 re-focus/measure retries.
- Gray and Pink added to THEMES (all-themes rule).
- 1366x768 100 %: passAll true (5 themes). Tooltip box t 364.2 b 391, icon top 391, warning top 421.1. Contrast: Mirage 4.59, Light 5.23, HC 5.18, Gray 4.61, Pink 5.59.
- 1366x768 150 % (run with 3 themes, before Gray/Pink were added): passAll true; tooltip b 392.7 = icon top; contrast Mirage 4.59, Light 5.23, HC 5.18.
- Shots: planning/app/shots/hw-insert-shared-warning-{mirage,light,hc,gray,pink}-1366x768.png, hw-insert-shared-warning-{mirage,light,hc}-1366x768-150.png.
- Read the Light shot: warn line is a dark amber/brown (#744400), still reads as a warning. Read the Gray shot: pale amber, reads as a warning.
- Help image refreshed: docs/help/music/images/hardware-insert-shared-warning.png (from the Mirage shot, via `npm run help:shot`).

## qa:ui smoke
`npm run qa:ui -- --matrix=smoke`: PASS (pass 142, fail 2, untested 5, blocking 0). The 2 fails are `browser-{mirage,light}-1366x768@100` visual diffs (1.6 %, region x31-975 y88-262): the Browser page loads live google.com with a changing `?zx=` URL timestamp and tab title. Unrelated to this change (no warn text on that page). No baseline refreshed. The qa-ui shots/results rewritten by the run are not committed.
The smoke matrix covers Mirage/Light/HC only. Gray/Pink warn text was checked on the hardware-insert editor (above) and for every surface in the unit test, not on a second screen: the other warn-notice checks (provider-settings, la-controls) are outside Owns and shoot Mirage only.

## Notes for the queued UIREVIEW (3715c1b1b)
- With `side="above"` the open tooltip (left-aligned with the icon) now covers the tail of the "812 samples (18.4 ms at 44.1 kHz)" readout above the Ping row while it is open. It is transient (hover/focus) and no longer hides the warning; the reviewer should judge it. A right-aligned or narrower tooltip would need a second Tooltip prop (out of this task's "one optional prop").
- `.ui-tone-warn` is shared: Light and Gray warn text on other screens (audio setup notices, FX preset browser, Online AI privacy notice, Arrangement mute button text when unselected) changes colour slightly too.

## Follow-ups
None required. Manager: no delete.
