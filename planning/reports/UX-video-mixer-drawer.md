# UX-video-mixer-drawer (1.6.8)

Agent: claude
Result: done

## What
Advanced Video Studio now has the board's mixer drawer under the timeline.
- `MixerDrawerBar`: "Mixer ▾/▴" toggle (shared Button) + summary of real mix settings (Master dB, Limiter on/off, loudness target or "not normalized").
- `MixerDrawer`: one strip per audio track + "Video sound" + Master: colour dot (tokens `--video/--audio/--gif/--accent-2`), name, dB, Mute (shared Button, selected/warn), horizontal fader (shared `Slider`, −40..+12 dB, double-click = 0 dB) wired to the real `editMix` / `editTrack` operations (one undo step per drag via coalesce keys), shared `Meter` on Video sound and Master.
- Open/closed state is remembered (`localStorage` `mm.mixerDrawerOpen`, store/mixer.ts `useMixerDrawerOpen`).
- The old header "Mixer" button (which opened the side panel) is replaced by the bar toggle. Nothing was removed: the full side mixer (EQ, loudness, per-source levels) stays reachable via "Full mixer…" in the drawer and View > Mixer / Ctrl K.

Touched: `components/MixerDrawer.tsx` (new), `AdvancedView.tsx`, `MixerPanel.tsx` (export `Meter`), `store/mixer.ts`, `styles.css`, `planning/app/checks/ux-video-fidelity-shot.mjs` (opens the drawer, logs strips).

## Tests (real output)
- `npm run typecheck`: clean.
- `test/ui/qaUi.test.ts` + `test/uiReachability.test.ts`: 10/10 pass (first full run found 5 raw controls in the new file; fixed by using shared Button/Slider).
- Full suite: 2857 tests. Run 1: 2855 pass, 1 fail (qaUi raw controls, fixed above). Run 2 (after fix): 2856 pass, 1 fail `profilePrivacy.test.ts:193` "no trace of a hidden profile ... bytes of reg\profiles.bin"; re-run alone: 8/8 pass. Unrelated to this change (no code touched in that area); looks like a flake (random bytes vs needle) — needs follow-up, not quarantined.
- `npm run build`: ok.
- Harness (`ux-video-fidelity-shot.mjs`): `PASS mixer-drawer {"strips":["Video sound","Voiceover","Music","Effects","Master"],"meters":2,"bar":"Mixer ▾Master 0.0 dB · Limiter off · Loudness not normalized"}`.

## Evidence
`planning/reports/fidelity/video-advanced-app.png` (app), `planning/reports/fidelity/video-advanced.png` (app left, board right). Light/HC shots regenerated alongside.

## MISSING (not faked)
- Solo per track: tracks have no solo in the project format.
- Per-track meters: preview engine reports only panel/music/master group levels.
- Ducking summary on the bar: no ducking setting exists.
- Strip heights differ slightly between strips with and without Mute/meter (polish).

## Follow-ups
- Investigate `profilePrivacy` test flake (record in docs/FLAKY.md if it recurs).
