# FIX-splitClip-alts-shared

Agent: cursor  
Result: done  
Release: 1.6.15

## What / why
`structuredCloneClip` spread-copied a clip and only deep-copied `crop` / `effects` / `kf`. After `splitClip` (also duplicate/move), both halves shared one `alts` array by reference, so Alt+] / `cycleAlternate` on one half mutated the other half's stack.

## Change
In `src/shared/montage/edit.ts`, `structuredCloneClip` now deep-copies nested mutable fields: `crop`, `transition`, `look`, `dynamic`, `effects`, `overlays`, `eq`, `kf`, `alts` (fresh array of fresh entries), `game`. Used a `function cloneNested<T>` (not a generic arrow) so `scripts/check-boundaries.mjs` Babel/JSX parse does not treat `<T>` as JSX.

## CM-wave2 local workaround
Left in place (`src/renderer/src/store/musicVideo/cmWave2Takes.ts`). It still advances each stacked alternate's `in` after a cut so takes stay in sync with the second half; only the isolation half of that map is redundant. Not in `Owns:`.

## Tests (verbatim)
Targeted:
```
ℹ tests 24
ℹ pass 24
ℹ fail 0
```
(`test/splitClipAlts.test.ts` + `edit` + `clipAlternates` + `cmWave2Takes`)

After JSX parse fix:
```
ℹ tests 9
ℹ pass 9
ℹ fail 0
```
(`architectureScaffolding` + `splitClipAlts`)

Full `npm test` (final):
```
ℹ tests 5995
ℹ suites 7
ℹ pass 5985
ℹ fail 0
ℹ skipped 10
```

`npm run typecheck`: exit 0.

## Follow-ups
None required for this bug. Optional later: drop the redundant array rematerialisation in cmWave2Takes `cut` if a dedicated music-video task owns that file (keep the `in` advance).

## Decisions
- Kept CM-wave2 workaround (still needed for alt `in` sync; outside Owns).
- Deep-copied all nested clip objects, not only `alts`, per task text.
