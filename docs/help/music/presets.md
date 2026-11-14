# Factory presets

Music Studio ships a first-party **factory preset bank**: original synthesis settings for the built-in instrument and for today’s insert processors, plus 808/909-style drum **recipes** waiting on the content-licence gate before any WAV files are added. Nothing in this bank is scraped from third-party packs.

## Use it

### Built-in instrument (PolySynth)

1. Open a MIDI, instrument or drum track in the [piano roll](piano-roll.md).
2. Use **Instrument** in the piano-roll toolbar (see [Hear and export MIDI](instruments.md)) to pick a built-in preset.
3. Play or **Mix as WAV** — the same voice is used for both.

Today the on-screen picker still shows the four compiled starters (**Init**, **Keys**, **Pad**, **Bass**). The factory bank under the app’s preset assets also authors a larger first-party set (extra bass, leads, pads, keys, plucks and FX voices). Those extra files are licence-clean and ready to load once the bank is wired into the picker; until then they do not appear in the list.

### Insert effects

In a strip's **Effects on <track>** dialog, choose a factory preset from **+ Insert** (adds the effect with it), or from an open effect's **Presets ▾** (see [built-in effects](effects.md)), for example **Vocal presence**, **Drum glue**, **Small room**. Applying a preset is one undoable change. Every built-in effect type and its factory presets are offered, including the parametric EQ, chorus, flanger, saturation and utility. **Save as preset…** in the editor keeps your own settings in your profile.

### Drum kits (synth recipes)

Two first-party kits — **808-style** and **909-style** — are authored as synthesis recipes (kick, snare, hats, toms, and so on). They are **not** playable sample kits in the [Sampler](sampler.md) or [Drum rack](drum-rack.md) yet: rendering WAV from those recipes is blocked until the content-licence manifest (SL1) lands, and the product flag `factorySynthKits` stays off until then.

## Shortcuts

There is no dedicated Command Search entry for “Factory presets” in this release. Offline help search / Ctrl+K help entries for this page are planned with SL4 / HD-3. Existing instrument commands (**Freeze track**, **Bounce to audio**, and so on) are unchanged — see [instruments](instruments.md).

## Limits and troubleshooting

- Unknown preset ids saved in a project stay saved and show as a custom/kept voice; playback uses the default instrument voice until a known id is chosen again.
- Insert presets cover the built-in effects (EQ and parametric EQ, filters, compressor, limiter, gate, delay, reverb, chorus, flanger, saturation, utility). Future effect devices stay feature-flagged until built.
- Synth drum kits have no PCM on disk yet; do not look for `.wav` factory drums in the Sampler.
- No third-party or commissioned sample packs are part of this bank.

## Interface levels

Quick / Standard / Pro do not hide factory preset data. Music Studio itself remains behind the development `musicStudio` flag.

## Evidence

Bank authored as task **DAW-GAP-SL2-builtin-presets** (2026-11-10): `assets/music/presets/` (26 PolySynth JSON, 18 insert JSON, 2 kit recipes) with `test/presetsLoad.test.ts` load + reopen-hash coverage. No new harness screenshot: the picker UI is unchanged until a loader follow-up wires the bank.
