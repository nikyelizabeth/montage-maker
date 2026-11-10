# UX-music-edit-layout-density
Agent: Claude
Result: partial (code done and tested; harness shots at 1366/1920 not taken)

## What
- F11: `lowerAutoCollapsed` (src/shared/music/lowerPanel.ts) + LowerPanel.tsx: MIDI Editor tab stays collapsed to its tab row while the song has only audio tracks (or none), until the user opens it. Height and tab preserved.
- F22: styles.css: Mix page strips flex 92px..160px; master keeps right edge.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/lowerPanel.test.ts`: 4 pass, 0 fail.
- `npm test` (CSS change): tests 3215, pass 3214, fail 0.

## Not done
- Harness shots at 1366 and 1920 and ui:inventory regeneration: Bash allowed only simple commands here and no harness run was done. UIREVIEW should shoot music-edit/music-mix.
