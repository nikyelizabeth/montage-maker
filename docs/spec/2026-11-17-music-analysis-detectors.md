# Music analysis detectors: "Detect tempo" and "Key & chords" (NF-6)

Status: checkpoint 1 (detectors and fixture tolerances). Source: `src/shared/music/musicDetect.ts`; tests: `test/musicDetect.test.ts`.
Patent form: planning/legal/PATENT-CHECKLIST.md section E (only the listed forms). Analyser id `key-chords-tempo` v1 (`MUSIC_ANALYSER`).

## Where it runs
- Pure TypeScript, offline, on decoded mono samples in a job. Never on the real-time audio thread; the engine never reads the result.
- Input limit 10 minutes (`MUSIC_MAX_SECONDS`); a longer file is refused with a message, never half-analysed.
- Same input gives the same output (no clock, no randomness).

## Method
1. Decimate by `floor(rate / 22050)` (box average) to an analysis rate of 22.05 or 24 kHz.
2. Onsets: Hann STFT, 1024 points, hop 256 (about 11 ms). Onset strength = sum over bins of the half-wave-rectified
   increase of log(1 + 100|X|) (spectral flux), minus a 0.5 s moving mean, rectified, scaled to max 1.
3. Tempo: autocorrelation of the onset strength; each candidate 60..200 bpm (0.1 bpm grid, then 0.005 bpm refinement)
   scores the sum of the autocorrelation at 1, 2, 3 and 4 periods (comb), times a broad log-tempo preference centred on
   120 bpm (one octave standard deviation) that breaks the half/double tie.
4. Beats: pulse-train phase alignment (the phase whose impulse comb collects most onset strength), each grid beat snapped
   to the strongest onset within a sixth of a period, then a least-squares line through the snapped beats gives the final
   period and phase (accepted only within 3 % of the comb estimate). Beat positions are shifted by one hop: the flux peaks
   one hop before the attack (measured on the fixtures at both analysis rates).
5. Chroma: Hann STFT, 4096 points, hop 2048; every spectral peak (local maximum above 1 % of the frame peak) in 65..2100 Hz,
   parabolically interpolated, adds its magnitude to its nearest pitch class.
6. Key: the summed chroma is correlated (Pearson) with the 24 rotations of the Krumhansl-Kessler major and minor profiles.
7. Chords: chroma summed per beat (per half second when there is no confident beat grid), matched by cosine similarity with
   binary templates maj, min, 7, maj7, min7 on 12 roots. Seventh templates are scaled by 0.96 so a triad's overtones do not
   read as a seventh. Below cosine 0.6, or below 2 % of the loudest segment's energy, the segment is "no chord" (N).
   Adjacent equal chords merge.

## Confidence (0..1)
- Tempo: (autocorrelation at one and two periods minus the mean over all candidate lags) / (1 minus that mean), times the
  share of grid beats that found an onset. White noise: 0.08; click tracks: 0.74..0.94.
- Key: max(0, best correlation) x min(1, (best - runner-up) / 0.1). Noise: 0.20; progressions: 0.89..0.98.
- Chord segment: mean cosine score of its beats; 0 for N.

## Fixture tolerances (labelled; all fixtures synthesised in the test, so labels are exact)
Tempo within 0.5 bpm; 95 % of labelled clicks have a detected beat within 25 ms; mean signed beat error within 5 ms;
tempo confidence above 0.2 on clicks and below 0.2 on noise; key exact; key confidence below 0.5 on noise; chords: 85 % of
labelled beats carry the labelled chord. Silence: no tempo, no key, only N chords.

Result of `node --import ./test/ts-hooks.mjs --test test/musicDetect.test.ts` (2026-11-17, 6/6 pass):

| Fixture | Label | Detected | Conf. | Beat hits (25 ms) | Mean beat error |
| --- | --- | --- | --- | --- | --- |
| clicks 70 bpm @ 48000 | 70 | 70 | 0.743 | 100 % | -0.2 ms |
| clicks 90 bpm @ 48000 | 90 | 90 | 0.83 | 100 % | -0.2 ms |
| clicks 100 bpm @ 48000 | 100 | 100 | 0.752 | 100 % | -0.0 ms |
| clicks 120 bpm @ 48000 | 120 | 120 | 0.84 | 100 % | -0.1 ms |
| clicks 128 bpm @ 44100 | 128 | 128 | 0.775 | 98 % | -0.2 ms |
| clicks 140 bpm @ 48000 | 140 | 140 | 0.802 | 100 % | -0.2 ms |
| clicks 160 bpm @ 48000 | 160 | 160 | 0.822 | 100 % | -0.1 ms |
| clicks 97.5 bpm @ 44100 | 97.5 | 97.49 | 0.943 | 100 % | -1.4 ms |

| Fixture | Label | Detected | Conf. |
| --- | --- | --- | --- |
| C major I-IV-V-I | C major | C major | 0.981 |
| G major I-IV-V-I | G major | G major | 0.981 |
| Eb major I-vi-IV-V | Eb major | Eb major | 0.975 |
| A minor i-iv-V-i | A minor | A minor | 0.901 |
| E minor i-iv-V-i | E minor | E minor | 0.894 |
| F# minor i-VI-iv-V | F# minor | F# minor | 0.964 |

| Fixture | Label | Detected | Mean conf. | Beats correct |
| --- | --- | --- | --- | --- |
| triads 100 bpm | C Am F G Dm Em | C Am F G Dm Em | 0.94 | 24/24 |
| sevenths 120 bpm | Dm7 G7 Cmaj7 A7 Dm7 G7 | Dm7 G7 Cmaj7 A7 Dm7 G7 | 0.90 | 24/24 |
| white noise 10 s | none | 119.66 bpm / A minor | 0.08 / 0.198 | - |

## Cache, corrections and storage (checkpoint 2)
- Results: `AnalysisData` (additive optional fields `lengthSamples`, `tempoConfidence`, `key`, `chords`; validator in
  `analysis.ts`) under analyser `key-chords-tempo` v1, key from `analysisCacheKey` (content hash + analyser version), so
  a new detector version never reads an older result. Store logic: `src/shared/music/musicAnalysisStore.ts`.
- Corrections (`MusicCorrection`: bpm, a marked beat, key or "no key", chord labels over spans) are stored beside the
  detection, never in it; `effectiveMusic` lays them over it (corrected values have confidence 1). Null = reset to detected.
- Protected media (protected Library areas, protected audio refs): detection and corrections live in the private
  in-memory maps, never in the shared cache or the shared snapshot, and are cleared on lock; a result that finishes after a
  lock is dropped. Items in a protected Library area are also written as one sealed record per item
  (`PrivateMusicRecord`: detection + correction + content key) by `src/main/library/musicAnalysisSealed.ts`: MMENC2 chunked
  encryption with the area key, file `<Library>/cache/<area>/music/music-<sha256(item id)>.json.mmenc`. Read back only while
  the area is unlocked (after unlock or a restart); a record of older content, a damaged file or a wrong key is ignored.
  Protected audio refs outside an area stay in memory only. Non-protected items: the shared entries are saved in the profile app file `musicanalysis`
  (`.enc`, sealed with the profile's data key while encryption is on; `.json` while it is off, like the other app files),
  at most 2000 entries, validated on load (bad or foreign entries dropped).
- Main process: `src/main/library/musicAnalysis.ts` (on request, one job per content), `musicAnalysisLive.ts` (Library
  lookup and in-memory decode shared with "Find loop"; detection in the `music-worker` thread, never the main thread or
  the audio thread). IPC `library:musicStored`, `library:musicDetect`, `library:musicCorrect` (the `library:` prefix
  keeps the section lock and decoy default deny); preload `window.api.library.music*`.

## UI (R14-analysis-NF6-ui)
- `src/renderer/src/components/music/MusicAnalysisPanel.tsx`, under the picked sample in the Sample library (Sampler).
  Analyse button and Ctrl K `library.analyseMusic` (bound only while a sample is picked; not exposed to automation).
- Shows bpm, key and the first 16 chord segments ("N" = no chord) with confidence; below `UNCERTAIN_CONFIDENCE` (0.5) a
  muted "uncertain" chip. Corrections: Halve / Double / typed bpm (20..400), key or "No key", chord over one segment;
  every change sends the whole correction (`correctionOf` / `withChord`), "Reset to detected" sends null.
- Help: docs/help/music/detect-tempo-key-chords.md.

## Known limits (honest)
- Protected audio refs outside a Library area (no area key) keep their corrections in memory only until lock or restart.
- Fixtures are synthetic (clicks, harmonic pads). Real mixes with weak percussion, swing or tempo drift will score lower;
  the user correction (checkpoint 2) is the remedy. No real-music corpus is bundled (licensing).
- Tempo is one constant tempo per file; a tempo map from anchors is the separate "Tempo anchors" feature.
- Tempi above about 170 bpm can be reported at half speed (and below 70 at double) because of the 120 bpm preference:
  the usual octave ambiguity. The user can halve or double in the correction.
- Chords: five qualities only (no sus, dim, aug, inversions shown as such); the key is one global key per file.
