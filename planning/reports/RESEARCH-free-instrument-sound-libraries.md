# RESEARCH-free-instrument-sound-libraries

**Agent:** cursor  
**Lane:** C (docs/planning only — no builds, npm test, native, GPU, or in-repo downloads)  
**Date:** 2026-11-10  
**Brief:** `planning/replan/briefs/FACTORY-INSTRUMENT-LIBRARY-BRIEF-2026-11-10.md` (authoritative)  
**Result:** done (research + proposals; engine render-eval deferred — Lane C cannot run Music Studio)

## Executive recommendation

Ship a **~250 MB compressed factory** built from (1) **original PolySynth / synth-rendered** presets for electronic categories, plus (2) **licence-verified CC0 subsets** curated under the existing 64-zone sampler limit, with (3) **large libraries as independently versioned optional packs** (sha256, user library folder). Do **not** bundle Philharmonia or Pianobook. Treat Virtual Playing Orchestra as **conditional / deferred**. Raise or work around **MAX_SAMPLER_ZONES = 64** before loading Meta Piano / Salamander-class SFZs.

---

## 1. Verified candidate-library licensing table

Date checked: **2026-11-10**. Quotes are from primary publisher pages/repos unless marked otherwise.  
Policy target: 3489e allowlist (own / CC0 / PD / redistributable with attribution) — task still queued; this research assumes that policy as stated in the brief.

| Candidate | Primary source | Licence (quoted) | Redistribute in closed-source commercial app? | Attribution? | Size / format (publisher) | Verdict |
|---|---|---|---|---|---|---|
| **VCSL** | https://versilian-studios.com/vcsl/ | “Creative Commons 0 (zero)… Public Domain… even make commercial software… integrating it in… DAWs… and samplers.” | **Yes** (explicit) | No | ~5 GB; SFZ + samples | **ALLOW** (curate subsets for factory; full as pack) |
| **VCSL Keys** | https://versilian-studios.com/vcsl-keys/ | “Creative Commons 0 (CC0)… No royalties, attribution, or credit… commercial and non-commercial” | **Yes** | No | 680 MB HDD (FLAC); SFZ | **ALLOW** (optional piano/keys pack; too large whole for 250 MB factory) |
| **VSCO 2 CE** | https://versilian-studios.com/vsco-community/ + https://github.com/sgossner/VSCO-2-CE/blob/master/LICENSE | Site: “Creative Commons 0”; GitHub LICENSE: **CC0 1.0 Universal** | **Yes** | No | ~3 GB WAV/SFZ; also 256- and 50-sample packs | **ALLOW** (compact packs for factory; full as Orchestra pack) |
| **Karoryfer free index** | https://shop.karoryfer.com/pages/free-samples | “All our free sample libraries are under a Creative Commons Zero license… Only Marie Ork has a different license” | **Yes** for CC0 packages | No (CC0) | Per package (SFZ/WAV; GitHub forks common) | **ALLOW with per-package LICENSE check** before ship; index claim verified 2026-11-10 |
| **Marie Ork** | Same index + product page | Explicitly **not** CC0 (Alter/Ego voice bank) | **No** for Mirage sampler bundle | N/A | ~652 MB download | **EXCLUDE** |
| **Meta Piano / Nylon / Steel** | https://github.com/facebookincubator/Meta-open-sound README + per-collection LICENSE | Instruments: **CC0 1.0**; “use them commercially, change them, and redistribute them” | **Yes** | Not required (CC0) | Piano WAV zip **717 MB**, OGG **46 MB**; Nylon WAV **404 MB** / OGG **16 MB**; Steel WAV **633–634 MB** / OGG **24 MB** (GitHub Releases API 2026-11-10) | **ALLOW**; factory needs **compressed subset** (full WAV = packs) |
| **Meta Oculus Audio Pack** | Same README | **CC BY 4.0** | **Yes** if attribution + license text preserved | **Yes** (ATTRIBUTION.md) | WAV **343 MB**, OGG **43 MB** | **ALLOW as optional FX pack** (credits screen must satisfy BY) |
| **FreePats Spanish Classical Guitar** | http://freepats.zenvoid.org/Guitar/acoustic-guitar.html | “Creative Commons **CC0 1.0** public domain dedication” | **Yes** | No | SFZ FLAC **4.5 MiB**; SFZ WAV 6.9 MiB; SF2 9.5 MiB | **ALLOW** — strong factory guitar |
| **FreePats (site-wide)** | http://freepats.zenvoid.org/licenses.html | Mixed: CC0, CC BY, deprecated GPL+exception | Per instrument only | Per instrument | Varies | **Per-instrument verify** — never assume site-wide CC0 |
| **Salamander Grand Piano** | https://sfzinstruments.github.io/pianos/salamander/ + GitHub LICENSE | **CC BY 3.0** | **Yes** with attribution + mark modifications | **Yes** (Alexander Holm; SFZ remap credit kinwie) | 16-bit WAV **394 MB**; 24-bit **1.18 GB**; SFZ/FLAC remaps exist | **ALLOW as optional piano pack** (attribution); too large as sole factory piano |
| **Philharmonia** | https://philharmonia.co.uk/resources/sound-samples/ | “free to use… commercial work. The only restriction is that they must not be sold or made available ‘as is’ (i.e. as samples or as a sampler instrument).” | **No** (raw samples / sampler instrument forbidden) | Site also historically referenced CC BY-SA (conflict risk) | Orchestral MP3/WAV sets | **EXCLUDE** (brief + primary page) |
| **Pianobook** | https://www.pianobook.co.uk/terms-conditions/ §5 | Licence “expressly forbids resale or other distribution of the Products… reformatted for use in another sampler…” | **No** | N/A | Community packs | **EXCLUDE** |
| **Virtual Playing Orchestra** | https://virtualplaying.com/virtual-playing-orchestra/ | Mixed sources (Sonatina Sampling+, Philharmonia, VSCO CC0, CC BY-SA, …); redistribution “complicated”; keep free + credit | **Conditional only** — mixed / Sampling+ / Philharmonia provenance | Likely yes for redistribute | SFZ multi-GB | **DEFER / do not auto-include** |
| **Freesound CC0 packs** | freesound.org per-file | Must filter **CC0 only**; many NC/BY | Only CC0 files | CC0: no | Varies | **ALLOW only after per-file CC0 + provenance**; high curation cost — not first factory source |
| **Own PolySynth / rendered** | Mirage | Own work | **Yes** | Credits: Montage Mirage | Preset JSON ≈ negligible | **ALLOW** — preferred for synth categories |

**Codex decision:** Treat Karoryfer **index** as strong evidence of CC0 for free libraries other than Marie Ork, but require opening each package’s LICENSE before packaging (older zips may still contain superseded text). Never guess a licence: mark UNVERIFIED if primary text cannot be opened.

---

## 2. Instrument coverage and quality comparison

| Category | Competitive free DAWs (summary) | Mirage factory plan | Quality note (desk research; **not** engine-A/B yet) |
|---|---|---|---|
| Acoustic piano | GarageBand / Logic-grade grands; Ableton Intro smaller; Studio One Prime Presence basics; Cakewalk SI/TTS | Meta Piano **subset** or FreePats compact + optional Salamander/VCSL Keys/Osiris packs | Full Meta WAV is strong but 717 MB; Salamander 16 vel layers is reference-quality optional |
| Electric keys | GarageBand EP/organ; FL FLEX/FL Keys | **PolySynth** EP/organ/clav first | Synthesis-first per brief |
| Drums | GarageBand kits + Drummer; FL packs; Ableton Drum Essentials; Cakewalk SI Drums | Karoryfer acoustic kit subset + **synth 808/909** | Acoustic kits need RR; electronic = synth |
| Bass | GarageBand smart bass; FL BooBass/FLEX | Karoryfer Meatbass / Black & Blue subset | Priority expressive bass (brief) |
| Guitar | GarageBand smart guitars; FL Core Guitars | FreePats Spanish + Meta nylon/steel **subset**; full Meta = pack | FreePats tiny & CC0; Meta chromatics heavy |
| Strings / orch | GarageBand Smart Strings; FL Core Strings; Ableton orch packs paid | VSCO CE curated + VCSL strings | Full VSCO/VCSL = Orchestra pack |
| Brass / WW | Limited in free tiers | VCSL / VSCO CE subsets | Factory sketch-quality; packs for depth |
| Choir / world | GarageBand world (pipa/erhu/…); limited elsewhere | VCSL world/perc + synth choir pads | Realistic choir = gap (commission flag) |
| Synths / FX | Strong in FL/Ableton/GarageBand | **Own presets** + optional Oculus FX pack (BY) | Do not burn sample budget here |

---

## 3. Recommended ~250 MB factory collection

Flexible allocation (brief table). Prefer **FLAC** (or lossless-compressed) assets the sampler can decode/stream; **dedupe** inaudible RR/velocity layers.

| Slot | Target MB | Content | Source / licence |
|---:|---:|---|---|
| Acoustic piano + keys | 60 | One upright/grand **sparse** map (≤64 zones): e.g. Meta Piano FLAC from OGG/WAV with 2 velocity layers + every 2nd/3rd note stretch, **or** FreePats compact piano if Meta remap fails zone budget | Meta CC0 / FreePats CC0 |
| Acoustic + electronic drums | 40 | One acoustic kit (Karoryfer Big Rusty or Virtuosity **subset**) + synth 808/909 kit | Karoryfer CC0 + own |
| Guitars | 35 | FreePats Spanish Classical (4.5 MB FLAC) + Meta Nylon **subset** | CC0 |
| Bass | 25 | Meatbass or Black & Blue **subset** (fingered + one artic) | Karoryfer CC0 |
| Strings / orch | 35 | VSCO CE **50- or 256-sample** curated strings + light brass | VSCO CC0 |
| Brass / WW | 20 | VCSL solo WW/brass subset | VCSL CC0 |
| Choir / world | 20 | VCSL kalimba/perc/world + synth choir pad bank | VCSL CC0 + own |
| FX / textures | 15 | Own risers/impacts + tiny CC0 one-shots (**not** full Oculus in factory) | Own / CC0 |
| **Total** | **250** | | |

**Installer vs library:** factory assets live in the app content tree and are counted in installer size; optional packs do not.

**Synthesis-first list (document reproducible params in presets):** synth bass, analog leads, pads, electronic percussion, sub, plucks, synth brass, atmospheres, risers/sweeps, FX. Align with queued `3489g` / `DAW-GAP-SL2`.

---

## 4. Optional expansion toward 500 MB (justified)

Only expand factory toward 500 MB when measurements show gain. Priority order (brief):

1. **Better piano** — add 3rd–4th velocity layers and/or denser key map (measure: blind A/B vs 2-layer sparse; LUFS consistency; playability on velocity sweeps). Expect +40–80 MB FLAC.
2. **Drums** — more RR + cymbals (measure: fast-repeat click reduction).
3. **Guitar/bass articulations** — muted/harmonics/slides if samples exist under CC0.
4. **Orchestral dynamics** — second dynamic layer for strings.
5. **Choir/world variety**.
6. **Percussion / production textures**.

If piano alone wants Salamander-class depth (**≥394 MB**), put it in **PACK-PIANO** instead of expanding factory past usefulness for other categories.

---

## 5. Per-instrument source and compressed-size estimates

| Instrument (factory) | Source | Est. compressed | Est. installed | Zones (must ≤64 until FIL-SAMPLER-1) |
|---|---|---:|---:|---|
| Factory Piano | Meta Piano curated FLAC | 45–70 MB | 60–100 MB | Sparse remap required |
| EP / organ / pads / leads | PolySynth presets | ~0 | ~0 | N/A (synth) |
| Acoustic kit | Karoryfer subset | 20–30 MB | 30–50 MB | Kit map ≤64 |
| 808/909 kit | Own rendered | 2–8 MB | 3–12 MB | Low |
| Classical guitar | FreePats Spanish FLAC | 4.5 MB | ~5 MB | Low |
| Nylon subset | Meta Nylon FLAC subset | 15–25 MB | 25–40 MB | Cap zones |
| Electric/upright bass | Karoryfer subset | 15–25 MB | 25–40 MB | Cap zones |
| Strings sketch | VSCO compact | 20–35 MB | 30–50 MB | Cap zones |
| WW/brass sketch | VCSL subset | 15–20 MB | 25–35 MB | Cap zones |
| World/perc | VCSL subset | 10–15 MB | 15–25 MB | Cap zones |
| FX one-shots | Own + CC0 | 5–10 MB | 8–15 MB | One-shots |

| Optional pack | Source | Est. size | Licence |
|---|---|---:|---|
| PACK-PIANO | Meta Piano full WAV, Salamander, VCSL Keys, Osiris Piano | 0.4–2+ GB | CC0 / CC BY 3.0 / CC0 |
| PACK-ORCHESTRA | VSCO 2 CE full + VCSL orch | 3–8+ GB | CC0 |
| PACK-DRUMS | Karoryfer drum suite full | 0.5–2 GB | CC0 (per pkg) |
| PACK-BASS-GUITAR | Meta Steel/Nylon full + Karoryfer guitars/basses | 1–2 GB | CC0 |
| PACK-WORLD-CHOIR | VCSL world + experimental | 1–3 GB | CC0 |
| PACK-FX | Oculus Audio Pack | ~343 MB WAV | CC BY 4.0 |

Exact MB after FLAC encode: **UNVERIFIED until packaging task downloads to a staging dir outside the repo** (Lane C downloaded nothing).

---

## 6. Sample format, compression, streaming recommendations

| Recommendation | Rationale |
|---|---|
| Prefer **FLAC** (or existing FLAC banks) for factory | Lossless; VCSL Keys already ships FLAC; FreePats offers SFZ FLAC |
| Keep **WAV** masters in pack staging for QA | Bit-exact reference |
| **OGG** Meta previews useful for audition UI only until decode path proven | Not default production samples unless engine already decodes Vorbis |
| Stream from disk for large instruments; avoid loading entire multi-hundred-MB kits into RAM | Measure RAM per instrument + 12-track project (owner metric) |
| Dedupe velocity/RR layers that fail A/B | Saves budget without audible loss |
| SFZ as interchange; ship **Mirage patch JSON** derived from SFZ for factory | Existing `parseSfz` path; unsupported opcodes reported |

**No new third-party sampler runtime** (brief).

---

## 7. Sampler compatibility and capability-gap analysis

Evidence from code (read-only):

| Capability | Status | Evidence |
|---|---|---|
| Key zones (`lokey`/`hikey`/`key`) | **Supported** | `src/shared/music/samplerPatch.ts`, `samplerZones.ts` |
| Velocity layers (`lovel`/`hivel`) | **Supported** | same |
| Round-robin (`seq_length`/`seq_position`) | **Supported** | `samplerPatch.ts`; native `LiveSamplerSource` RR counters |
| Amp envelope (`ampeg_*`) | **Supported** | `samplerPatch.ts` |
| Sustain pedal CC64 | **Supported** | `native/audio-service/src/SourceHost.h` |
| **Max zones** | **64** | `MAX_SAMPLER_ZONES = 64` (`audioProtocol.ts`); `kSamplerMaxZones = 64` (`SourceHost.h`) |
| `loop_*` opcodes | **Unsupported** (reported) | `parseSfz` docs: loop_* → unsupported |
| `trigger=release` / release samples | **Unsupported** | not in mapped opcode set |
| `#include` / `#define` | **Unsupported** | explicitly noted |
| Pan / filters / FX opcodes | **Unsupported** | reported, not dropped silently |
| SFZ import UI | **Exists** | Sampler editor + `sampler:openPatch` |

**Gap impact:** Meta Piano = **352** samples → **cannot** load as 1:1 SFZ today. Salamander-scale maps likewise.  
**Scoped fixes (no new sampler architecture):**

1. Raise zone limit (e.g. 512 or 1024) with measured RAM/load-time budgets — **FIL-SAMPLER-1**.
2. Factory maps use **sparse key centers + pitch stretch** to stay ≤64 until (1) ships.
3. Optional: sustain-loop points + release triggers as **small** opcode additions if eval shows clicks/tails — **FIL-SAMPLER-2** (only with evidence).

---

## 8. Optional downloadable pack roadmap

Sound Library Manager (contracts first — no cloud platform):

1. **Manifest schema** (align 3489e / DAW-GAP-SL1): pack id, version, licence, sha256 per file, install root, attribution blob.
2. **Install location:** user-chosen sound library folder (default under user data).
3. **Verify** on install/update; resume interrupted downloads; remove pack safely.
4. **Host:** private Mirage release assets **or** upstream URLs (Versilian / GitHub Releases) with pinned version + sha256.
5. **First-run offer:** optional pack picker; factory remains usable offline without packs.
6. Packs versioned **independently** of app installer (owner: keep app updates small).

Pack order for private builds: **PACK-PIANO** → **PACK-ORCHESTRA** → **PACK-BASS-GUITAR** → **PACK-DRUMS** → **PACK-FX** → **PACK-WORLD**.

---

## 9. Automated licence-manifest and attribution requirements

Must land with / before any binary content (depends **3489e** / `DAW-GAP-SL1`):

Per-file fields (brief): source URL, publisher/creator, library+version, licence name+version, licence URL + preserved text, attribution/notices, original filename, content hash, modifications, destination instrument/preset, approval status.

CI: refuse unknown licence / missing hash / orphan files under content root.  
Credits screen: sufficient for **CC BY** (Salamander, Oculus) including links and modification notices — review in FIL-ATTRIB-1.

---

## 10. Comparison with established DAWs (entry / free tiers)

| Product | Included instrument experience (public sources, 2026-11-10) | Mirage stance |
|---|---|---|
| **GarageBand** | Broad Touch Instruments: piano/EP/organ, guitars, basses, drums (+ Drummer), strings, world instruments | Match **category coverage**, not Apple library size; synthesis + CC0 subsets |
| **FL Studio** (Fruity+) | Stock packs + FLEX Core (pianos, bass, guitars, strings, winds, 808s…) + Loop Starter; Cloud optional | Emphasize immediate presets + drums/bass/keys; optional packs ≈ FLEX expansions |
| **Ableton Live Intro** | 8 instruments; ~5+ GB packs (Chop and Swing, Drum Essentials, …) | Smaller instrument count OK if presets feel musical; packs for GB-scale content |
| **Studio One Prime** | Presence XT with **limited** built-in set; large Core Library not included | Same pattern: useful factory + downloadable Core-like packs |
| **Cakewalk / BandLab** | TTS-1 GM, SI Drums/strings/EP historically | GM-like coverage via VSCO/VCSL sketch + synth; better acoustic via packs |

**Goal:** enjoyable production immediately after install; not GB-for-GB parity.

---

## 11. Licensing risks and excluded sources

| Risk | Action |
|---|---|
| Philharmonia “as is / sampler instrument” ban | **Excluded** |
| Pianobook redistribution ban | **Excluded** |
| VPO mixed Sampling+ / Philharmonia / BY-SA | **Conditional only**; do not bundle |
| Karoryfer Marie Ork | **Excluded** |
| FreePats non-CC0 banks | Verify per instrument |
| Freesound NC/BY mix-ups | CC0 filter + hash manifest only |
| CC BY packs without credits UI | Block until attribution surface ready |
| Older Karoryfer zip licence text | Re-read LICENSE inside each package |
| “Royalty-free use” ≠ redistribute | Always check redistribution clause |

---

## 12. Recommended implementation tasks and dependencies

Proposed under `planning/replan/proposed-tasks/` (manager places into queues):

| Id | Purpose | Depends |
|---|---|---|
| **FIL-SAMPLER-1** | Raise sampler zone limit + tests; document RAM budget | none (engine) |
| **FIL-SAMPLER-2** | Optional loop/release opcode support **only if** eval proves need | FIL-SAMPLER-1; FIL-EVAL-1 |
| **FIL-EVAL-1** | Automated Music Studio render eval (MIDI sweeps, LUFS, pitch, load/RAM/CPU) | sampler + content staging |
| **FIL-FACTORY-1** | Curate ≤250 MB factory set + per-file manifest rows | 3489e / SL1; FIL-SAMPLER-1 or sparse maps |
| **FIL-SYNTH-1** | PolySynth factory presets (bass/leads/pads/EP/perc/FX) | 3489g / SL2 alignment |
| **FIL-PACKS-1** | Sound Library Manager **contracts** + pack manifest (no cloud platform) | 3489e |
| **FIL-PACKS-2** | First optional packs (PIANO, ORCHESTRA) hosting + sha256 | FIL-PACKS-1; FIL-FACTORY-1 |
| **FIL-ATTRIB-1** | Credits screen CC BY adequacy | FIL-PACKS-1 / Salamander or Oculus |

Update existing proposed `DAW-GAP-SL3` size text to **250 MB factory / packs uncapped** (owner 00:49) when manager next edits that file.

---

## Engine / S49 evaluation status (owner 00:52)

Owner asked for **automatic** Music Studio path eval (chromatic + velocity sweeps, sustain, CC64, RR stress, 64-voice polyphony, LUFS/peak, pitch cents, loop clicks, load/RAM/CPU) — **not** manual S49 playing.

**Lane C cannot run the engine.** Status: **DEFERRED → FIL-EVAL-1**.  
Listening notes / A/B: **UNVERIFIED — manager/build lane to verify**.  
S49 remains MIDI device enumerate-only in hardware matrix.

---

## Metrics to record when packaging (separate columns)

Per owner decision 00:49:

1. Compressed sound-library size  
2. Total application installer size  
3. Installed disk usage  
4. Runtime RAM (per instrument + typical 12-track)  
5. Load time cold/warm  
6. Audible quality (blind A/B vs reference when possible)

---

## Commits / evidence

- Primary pages fetched 2026-11-10 (Versilian VCSL/VSCO/VCSL Keys, Karoryfer free index, Meta-open-sound README + GitHub Releases sizes, FreePats Spanish guitar, Philharmonia, Pianobook EULA, Salamander SFZ Instruments page, VPO licensing page).
- Sampler limits confirmed in-repo: `MAX_SAMPLER_ZONES = 64`.
- No samples downloaded into the repo; nothing purchased.

**Commits:** `17af3b52` (report + FIL-* proposals); `506d17a8` + `4b9f484b` (STATE/log shas).  

**Agent:** cursor  
**Result:** done
