## STATE (updated 2026-11-07 by claude)
Last commit: (this commit) 1.6.8 UX: Music transport master meter bridge (UX-fidelity-music-b cp1 partial)
Done: cp1 meter bridge (real outputPeak from onMeters, hold, dB readout)
Next action: cp1 remainder (overview strip; loudness readout stays MISSING: engine sends no LUFS), then cp2 arrangement visuals in Arrangement.tsx/ArrangementLanes.tsx.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-fidelity-music-b
Release: 1.6.8
Lane: A
Size: large
Depends: UX-fidelity-music (cp1 partial committed c25e250a)
Owns: src/renderer (Music Studio arrangement, transport, mixer visuals)
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

## Manager decisions (already made)
- Mirage counter lives in TransportBar (`.transport-counter/.transport-time/.transport-tempo`), bars from `counterBars` in shared/music/arrangementView.ts. Lanes whose feature is not built (Linked video, Chords, Lyrics, Sampler tab) stay hidden, never faked.

## Checkpoints (remaining from UX-fidelity-music; target planning/designs/concept/Main.png)
1. Transport remainder: meter bridge + loudness readout (real engine meter data only), overview strip. Done when: harness screenshot shows them, or each is MISSING with the backing task id.
2. Arrangement visuals: colour-banded track headers (record, M, S, FX, dB, meter), clips tinted by track colour with real waveforms, take lanes, automation lane under the track. Done when: Arrangement tests + uiReachability pass and screenshot matches.
3. Docked mixer labelled rows (Input, Effects, EQ, Dyn, Sends, Pan, Out), tall meters/faders (Mixer.tsx).
4. Lower panel piano roll look + velocity lane (LowerPanel.tsx, PianoRoll.tsx).
5. Fidelity gate: side-by-side PNG in planning/reports/fidelity/, Light/High-contrast, 1366x768/2560x1440/150% shots, full npm test + build, report planning/reports/UX-fidelity-music.md.
