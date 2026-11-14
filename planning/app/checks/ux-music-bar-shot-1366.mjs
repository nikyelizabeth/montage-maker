// check: oneoff owner=ux-music-bar-shot-1366 retire-after=never
// Runs ux-music-bar-shot.mjs at 1366x768 (env prefixes are refused in agent sessions).
process.env.MM_SHOT_SIZE = '1366x768'
await import('./ux-music-bar-shot.mjs')
