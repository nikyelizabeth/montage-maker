# FIX-mixer-fader-alignment-overflow-review
Agent: claude-opus
Result: done

## Journey status
Music Studio → Mix and Music Video → Full mixer / drawer / pop-out: no crash or data loss; faders, mute and levels unchanged (no engine, gain or automation code touched). The Music Video song strips now look the same as the Music page strips in Mirage, Light and High contrast.

## What / why
Fixes the 5 medium differences of UIREVIEW-FIX-mixer-fader-alignment-overflow-c.
Touched modules: renderer `components/MixerPanel.tsx`, `styles.css` (mixer section + strip name rules), shared `windowPlacement.ts` (PANEL_SIZE.mixer default only), `test/mixerFaderLayout.test.ts`, new check `planning/app/checks/mixer-fader-alignment-d.mjs`.

| # | element | before | after | fixed |
|---|---|---|---|---|
| D1 | MV song strip names | `.mixer-section h4` leaked onto `h4.mx-name`: KICK/SNARE uppercase, left | rule scoped to `.mixer-section > h4`; names centred mixed case, weight 600, same computed colour as the Music page in all 3 themes (harness compares computed styles) | fixed |
| D2 | Pop-out Mixer window | 520x320: names under the header after scrolling, faders cut | `PANEL_SIZE.mixer` 900x560 (still clamped by `placeWindow` into the work area; a saved size wins). At scroll 0: names below the header, fader, dB, M/S, output of the first strips in view | fixed |
| D3 | Light strip names | 70 % track colour: Hats/Bass/Snare pale | Light uses 35 % track colour; measured 5.59–8.54:1 (Hats lowest) on both surfaces | fixed |
| D4 | High contrast evidence | none | HC shots of Music page, MV full mixer, drawer at 1366x768 and 1920x1080; names plain `--text` (18.32:1); faders/thumbs/meters/M checked; drawer thumbs inside, in view | fixed (see note) |
| D5 | Panel explanation paragraphs | "Only how loud…", "Normalization measures…", header "Levels: clip → …" always shown | each behind a shared `Popover` "?" next to its heading (text unchanged, body case), keyboard-focusable buttons; none visible in the panel | fixed |

Note D4: the focus ring was proven with `:focus-visible` on the Music page strips in HC (ring shown). On the MV panel the script focus came after pointer clicks, so Chromium did not apply `:focus-visible` (`"ring":"not-focus-visible"`, logged truthfully, not a pass claim). It is the same `music/Mixer` component and CSS; real-keyboard proof moved to the polish file (item 8).

## Shots Read (opened as images)
- `planning/app/shots/mixc-sbs-1366x768-100.png` (Music page | MV full mixer, Mirage) and `mixc-sbs-1920x1080-light.png` (Light): names identical in case, alignment, weight and colour on both halves.
- `mixd-mv-1366x768-mirage.png`, `mixd-mv-1366x768-light.png`, `mixd-mv-1366x768-hc.png`, `mixd-music-1366x768-hc.png`, `mixd-popout-1366x768.png` (900x560, whole strips incl. names and outputs at scroll 0).
- Also written: `mixd-music-*-{mirage,light,hc}.png`, `mixd-mv-1920x1080-*.png`.

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no errors).
- `node --import ./test/ts-hooks.mjs --test test/mixerFaderLayout.test.ts test/windowPlacement.test.ts`: tests 19, pass 19, fail 0 (3 new guards: section heading scope, Light/HC name colour, pop-out default size + "?" popovers / no paragraphs).
- `npm run build`: built (electron-vite, no errors).
- `node planning/app/checks/mixer-fader-alignment-d.mjs` (1366x768, 1920x1080; Mirage, Light, HC): `DONE all PASS`. First run had 3 FAIL: normalize "?" not found at 1366 (button scrolled off; check now scrolls it into view) and the HC MV focus-ring probe (see note D4).
- Full `npm test`: tests 4071, pass 4068, fail 0, cancelled 0.
- `npm run docs:map:check`: reports stale; regenerating changed only the inventory hash, which includes the untracked `test/j2kProbe.scratch.test.ts` (not mine, left untouched and uncommitted), so MAP.md was not committed.

## Deviations / decisions
- Owns named `src/shared/workspace.ts` for PANEL_SIZE; the constant lives in `src/shared/windowPlacement.ts` (default size only changed).
- The default is 900x560 for every project (main does not know whether a song exists); for a video-only project the panel simply has more room. Codex decision: one default is simpler and safe (saved sizes win, work-area clamp).
- Help page: no existing docs/help page covers this panel; the text is unchanged in the popovers. A new page is polish item 7 (docs/help was not in Owns).

## Not done → planning/queue-hold/3554n1b1c-POLISH-mixer-review.md
L1 Master gap (Music page), L2 panel over the studio bar, L3 125/150 % scroll, L4 board-only rows (list only), L5 drawer undo per gesture, L6 muted Video audio fader inert, remaining three explanation paragraphs (overlay, background, group), Music Video mixer help page, HC real-keyboard focus ring on the MV panel.

Dirty on entry (not mine, not committed): package-lock.json, planning/CODEX-TASK.md (task file), CURRENT-RULES.md, several planning/app/shots, UX-ORGANISATION-MAP.md, deleted queue files, test/j2kProbe.scratch.test.ts.
