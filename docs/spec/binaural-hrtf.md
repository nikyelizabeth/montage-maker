# Binaural HRTF source (IMM-HRTF-licences, 2026-11-21)

Decision for headphone monitoring of immersive/object mixes (journeys J1/J4).

## Decision
**Ship an owned, synthesised spherical-head model** (ITD from the Woodworth formula, frequency-dependent ILD via head-shadow shelf/low-pass filters, simple pinna notch). It needs no third-party data, so there is no data licence or attribution duty. It is the default and the only HRTF source in the first build.

**Adapter slot:** the binaural renderer takes an `HrtfProvider` (`name`, `licence`, `attribution`, `lookup(azimuth, elevation) -> {left, right impulse responses}`). The synthesised model is the built-in provider. A SOFA-file provider can be added later without touching the renderer, but only after a dataset row below reaches "usable" and a task adds it to DEPENDENCIES.md and the notices.

No third-party HRTF data or SOFA reader code is bundled by this decision. Nothing was downloaded or installed.

## Candidate table
**Evidence caveat.** This session had no web access. The licence terms below are from the agent's recollection of the publishers' terms and were **not re-read from the official pages on this date**. Every row therefore has verdict "needs verification" until someone with web access reads the cited URL and records the date. This is not a legal conclusion. "Verified from" gives the page to read.

| Candidate | Code licence | Data licence | Attribution / notice duty | Redistribution in proprietary product | Verified from (URL, date) | Verdict |
|---|---|---|---|---|---|---|
| Own synthesised spherical-head model | Ours | None (no data) | None | Yes | n/a, our own code | **usable (chosen)** |
| libmysofa (SOFA reader) | BSD-3-Clause (recalled) | n/a (reader only) | Keep copyright + licence text | Expected yes | https://github.com/hoene/libmysofa LICENSE file, **not fetched 2026-11-21** | needs verification |
| SADIE II | n/a | Recalled as CC BY 4.0 | Credit the University of York | Expected yes with credit | https://www.york.ac.uk/sadie-project/database.html, **not fetched** | needs verification |
| MIT KEMAR | n/a | Recalled as free use with a request to credit | Credit MIT Media Lab | Unclear; the terms are informal | https://sound.media.mit.edu/resources/KEMAR.html, **not fetched** | needs owner/legal |
| CIPIC | n/a | Recalled as research-use terms | Unknown | Unclear | https://www.ece.ucdavis.edu/cipic/spatial-sound/hrtf-data/, **not fetched** | needs owner/legal |
| ARI (Acoustics Research Institute) | n/a | Recalled as CC BY-SA 3.0 | Attribution plus ShareAlike | ShareAlike may reach derived data; unclear | https://www.oeaw.ac.at/en/isf/research/sound-and-vision/hrtf-database, **not fetched** | needs owner/legal |
| ITA (RWTH Aachen) | n/a | Recalled as CC BY 4.0 | Credit RWTH Aachen | Expected yes with credit | https://publications.rwth-aachen.de, **not fetched** | needs verification |
| Individual/measured user HRTFs | n/a | User's own file | None for us | User-supplied; we do not redistribute | n/a | usable later via the adapter slot |

## Consequences
- First build ships only the synthesised model. UI wording says "Generic head model", never "personalised".
- Any later dataset needs: official licence text read and dated, notice added to the shipped notices, DEPENDENCIES.md row, owner OK for anything ShareAlike or non-commercial.
- Tests for the binaural DSP (IMM-binaural) assert structure and measured ITD/ILD ranges, not dataset values.

## Remainder for IMM-binaural (IMM-contract, 2026-11-22)
Licence decision is **done enough to unblock DSP**. Product work lives in [immersive-binaural.md](immersive-binaural.md): monitor-path-only convolution, Monitoring UI on/off + licensed source list, export bytes unchanged. Third-party rows above stay "needs verification" until someone with network access dates the official pages; that does **not** block the owned-model first ship. Do not bundle SOFA readers or datasets in IMM-binaural unless a row reaches **usable** with dated evidence.
