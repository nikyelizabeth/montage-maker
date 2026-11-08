# UX-component-library-and-tokens-b
Agent: Claude (Sonnet 5.5)
Result: partial

## Done
- Checkpoint 1: Fader, Knob, Combobox, Menu, MenuList, ContextMenu, Toolbar (+ helpers sliderKey, filterOptions, splitOverflow, toolbarLabel) in src/renderer/src/ui/Controls.tsx, styles in ui.css (tokens only), exported from ui/index.ts. Commit 4561ae09.
- Fader uses shared/musicUi dbToFader/faderToDb: unity at 0.75 of travel, +6/+12 dB top, -inf bottom; role=slider, aria-valuetext "x.x dB"; Shift = fine, Page x10, Home/End, double-click/Enter reset.
- Toolbar/Menu items run a callback or a shared commandId through runCommand; overflow goes to a "More" menu.
- Tests: `node --import ./test/ts-hooks.mjs --test test/uiLibrary.test.ts` -> tests 12, pass 12, fail 0. `npm run typecheck` clean.

## Not done (queued as 3434c)
Checkpoints 2-5: gallery view + harness check (needs a small main/index.ts + main.tsx hook, outside the previous Owns), duplicate migration, docs, full npm test/build.

## Codex decision
Gallery needs the same test-hook guard as the music gallery; added to the follow-up Owns instead of widening this session.
