// check: oneoff owner=ux-music-mix-shot-1366 retire-after=never
// Same as ux-music-mix-shot.mjs at 1366x768.
process.env.MIX_SIZE = '1366x768'
await import('./ux-music-mix-shot.mjs')
