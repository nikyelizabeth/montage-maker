# Codec alternatives — feasibility and decision matrix

Task RESEARCH-codec-alternatives-feasibility (queue 3514e), 2026-11-10. **Engineering feasibility only.**
Nothing here is a legal opinion, a clearance, or a decision to change export defaults or the FFmpeg build.
Nothing is "legally cleared" because it works technically. Public distribution stays behind the
licensing-review gate (planning/legal/PUBLIC-DISTRIBUTION.md).

Evidence: [../benchmarks/codec-alternatives-1.6.10.md](../benchmarks/codec-alternatives-1.6.10.md),
`planning/reports/codec-audit.{md,json}` (`npm run codec:audit`), `planning/reports/codec-bench-*.json`.
Earlier sourced pages: [../CODEC-LICENSING.md](../CODEC-LICENSING.md), [SBOM.md](SBOM.md),
[LICENCE-ACTIONS.md](LICENCE-ACTIONS.md), [LEGAL-REVIEW-PACKET.md](LEGAL-REVIEW-PACKET.md),
[FFMPEG-COMPLIANCE.md](FFMPEG-COMPLIANCE.md).

**Source status.** The agent session that wrote this had **no web access**. Licence and patent statements
marked *(sourced)* repeat what CODEC-LICENSING.md / SBOM.md already cite with dates. Statements marked
*(unverified)* come from general knowledge and must be checked against the primary source (with date and a
short quote) before they go into the counsel packet — that is checkpoint 1 of follow-up 3514ec.

**3514ec update (2026-11-11).** The follow-up session had **no web access either** (no fetch/search tool). Every
*(unverified)* marker below therefore stays, for one reason: *primary page not fetched, no web access in 3514ec*.
The pages to fetch are listed in §7. The interop and long-form parts of 3514ec were measured. They change
the Interop column of rows 2–6, 9, 17 and 19 (marked **[3514ec]**).

## 1. What the packaged build really contains (verified 2026-11-10, `npm run codec:audit`)

| Delivered file | Version / identity | Used for | Codec implementations of note |
|---|---|---|---|
| `resources/ffmpeg/ffmpeg.exe` + `ffprobe.exe` | `6.1.1-montage-mirage`, self-built (GPL v3 build: `--enable-gpl --enable-version3`), sha256 `c152efa4…` / `ac80f792…` | export, convert, probe (resolved first at runtime, `src/main/ffmpeg.ts:20`) | libx264, libx265, libvpx, libaom (enc+dec), libopus, libmp3lame, libvorbis, native aac/ac3/flac/alac, prores_ks/aw, dnxhd, cfhd, ffv1, utvideo, png/tiff/exr/dpx, NVENC/QSV(libvpl)/AMF. **No** Media Foundation, libopenh264, libdav1d, libsvtav1, libfdk_aac. |
| `resources/app.asar.unpacked/node_modules/ffmpeg-static/ffmpeg.exe` | gyan.dev `6.1.1-essentials_build`, 82.8 MB, sha256 `04e13079…` | **nothing in a packaged build** (fallback only when the self-built binary is missing) | everything above **plus** `h264_mf`, `hevc_mf`, `aac_mf`, `mp3_mf` (`--enable-mediafoundation`), libopenjpeg, libxvid, opencore-amr, vo-amrwbenc, librubberband, avisynth, SRT/SSH/ZMQ network libs, … |
| `resources/app.asar.unpacked/node_modules/ffprobe-static/bin/win32/{x64,ia32}/ffprobe.exe` | FFmpeg **4.0.2** (2018), 63.1 MB + 45.5 MB | **nothing in a packaged build** (fallback only) | `--enable-libmfx`, libshine, libbluray, … ; provenance not established (SBOM.md) |
| `ffmpeg.dll` (Electron 45.2.3 / Chromium) | sha256 `fc2e3525…`, 3 097 600 bytes, identical to `node_modules/electron/dist/ffmpeg.dll` | `<video>`/`<audio>` playback in the renderer | name strings for h264, hevc, aac, mp3, vp8, vp9, av1, opus, vorbis, flac, theora, mpeg4 (heuristic, not a decoder list). This is Electron's default build with proprietary codecs; no `electronDist` override is configured. |
| `resources/audio-service/mm-audio-service.exe` | native, JUCE | audio | no video codecs |

**Finding F1 (high, cheap to fix): the installer still ships three unused FFmpeg builds** (~191 MB) through
`build.asarUnpack` (`node_modules/ffmpeg-static/**`, `node_modules/ffprobe-static/**`). `src/shared/notices.ts`
says the npm packages are a "fallback only when a self-built binary is absent", but they are physically
distributed in every Windows build. Consequences (engineering view, not a legal conclusion):
- copyright: we distribute two more GPL builds (gyan 6.1.1 essentials and a 4.0.2 build of unknown
  provenance) whose corresponding source we do not publish with the release (the release attaches only the
  `montage-mirage` source archive);
- patents: the gyan build adds Media Foundation encoder wrappers and other codecs we never use;
- size: about 191 MB of the unpacked install.
Fix proposal → follow-up **3514eb**: exclude both npm binaries from packaged builds (keep the dev fallback),
make the release audit fail if they reappear, update SBOM/notices. No change to what the app runs.

**Finding F2:** `docs/codec-evidence/*.txt` still describe the gyan build (they list `h264_mf` etc.). They no
longer describe the binary the app uses; refresh from `npm run codec:audit` (in 3514eb).

**Finding F3:** the configure line embedded in the shipped `ffmpeg.exe` contains the builder's local path
(`/c/Users/nickh/Projects/montage-maker-laneb/...`). Harmless, but it leaks a user name into every release
(`ffmpeg -version`). Note for the FFmpeg build script owner (lane B).

## 2. Fit with interchangeable backends (3514d)

3514d ("backend registry / build-time distribution profile") **has not landed**: the queued file was
superseded (`planning/_to_delete/3514d-superseded-ui-only-profile.md`) and no registry exists in `src/`.
Agent decision: this research does not need the registry to exist, only its shape. Every candidate below
maps onto one of four backend kinds, so a future registry needs exactly these slots:

| Backend kind | Selected by | Candidates | Build-time removable? |
|---|---|---|---|
| **FFmpeg encoder** (same process model as today) | `-c:v`/`-c:a` name per format | libx264, libx265, *_nvenc, *_qsv, *_amf, *_mf, libopenh264, libaom/svtav1, libvpx, prores_ks, dnxhd, cfhd, ffv1, utvideo, png/tiff/exr/dpx, aac/opus/flac/mp3/pcm | yes: configure flags of the self-built FFmpeg (`--disable-encoder=…`, drop `--enable-libx265` …). A public profile needs its **own FFmpeg build**, not a hidden option. |
| **External user-installed tool** | path chosen by the user | Bring-your-own FFmpeg, HandBrakeCLI, frame serving to an encoder over a pipe | n/a — nothing shipped |
| **Hand-off** | "Send to…" / watch folder | Resolve, Adobe Media Encoder, HandBrake (all installed on the test PC), platform upload APIs | n/a |
| **Runtime-downloaded component** | explicit user opt-in | Cisco OpenH264 binary | the download URL/feature can be compiled out |

Formats then resolve to an ordered list of backends (e.g. `mp4-h264` → nvenc → qsv → amf → mf → libx264 →
openh264), each tagged with the distribution profiles it may appear in. That matches the codec-architecture
rule (owner 2026-11-09 13:50) and needs no export-engine rewrite: the export path already builds FFmpeg
argument lists per format.

## 3. Candidate decision matrix

Legend — Class: **a** solves a real licensing issue, **b** mainly adds capability, **c** both.
Tech: **V** verified by a test run here, **P** partly verified, **N** not tested.

| # | Candidate | Class | Tech | Quality / performance (this PC) | Licence (copyright) | Patent / agreement questions | Interop / availability | Readiness |
|---|---|---|---|---|---|---|---|---|
| 1 | **Stop shipping unused ffmpeg-static / ffprobe-static** | a | V (audit) | no runtime change | removes 2 extra GPL builds incl. one without provenance | removes MF encoder wrappers and other unused codecs from the distribution | none affected | **ready — 3514eb** |
| 2 | **DNxHR HQ/HQX/444 (FFmpeg `dnxhd`) in MOV/MXF** as Edit master alternative | c | V | 2x faster than prores_ks HQ at equal quality (45.1 vs 44.1 dB Y, 220 vs 233 Mbit/s); decode 400–640 fps | FFmpeg's own implementation (GPL build) *(sourced: CODEC-LICENSING.md)* | VC-3/DNx patent position unknown; Avid SDK not used, eval SDK not redistributable (owner re-scope) → counsel | **[3514ec]** VLC plays MOV and MXF; Chromium/Electron plays **neither** (same as the current ProRes master); Resolve/AME could not be automated, Premiere absent; long-form 1080p30 87 fps (2.9x realtime), 4K30 ≥ 0.76x | needs a by-hand Resolve/AME import check + counsel |
| 3 | **CineForm (FFmpeg `cfhd`)** | c | V | encode 33–42 fps; film3 near-lossless (56.9 dB Y); alpha works (gbrap12le); **FFmpeg decode only 30–64 fps @1080p** | FFmpeg's own implementation, not GoPro's SDK. GoPro SDK is MIT/Apache-2.0 *(owner text; unverified)*; any Apache patent grant attaches to GoPro's code, not to FFmpeg's — question for counsel | royalty-free status asserted by GoPro *(unverified)* | **[3514ec]** VLC plays 422 (RGB/RGBA: opens, no snapshot); Chromium no; FFmpeg keeps alpha (RGBA 50% → 129); Resolve/Premiere/AME import *(unverified: not automatable here)*; slow decode makes it a poor preview proxy in our own pipeline | good master/hand-off option; **not** a proxy codec unless the GoPro SDK decoder is used |
| 4 | **FFV1 v3 (MKV) archive master** | c | V | lossless, CRC per slice, 32 fps encode, 71 fps decode | FFmpeg implementation; FFV1 is an IETF standard (RFC 9043) *(unverified)* | no known pool *(unverified)* | **[3514ec]** VLC plays, Chromium no; long-form 1080p30 55 fps (1.8x), 4K30 ≥ 0.48x, 8.6 GB per 2 min at 1080p; Resolve reads FFV1? *(unverified: not automatable here)*; Premiere generally no | ready for "Archive (lossless)" profile, labelled as archive |
| 5 | **UT Video (lossless) proxy/cache** | b | V | 44 fps encode, **629 fps decode**, ~527 Mbit/s | FFmpeg implementation; UT Video codec GPL-2 *(unverified)* | none known *(unverified)* | **[3514ec]** VLC plays, Chromium no (cache would still need an x264/VP9 preview proxy for Chromium paths); editors need a VfW/QuickTime codec install → internal cache only | best internal cache/proxy candidate (feeds 3514k) |
| 6 | **Image sequence + WAV** (PNG 8/16, TIFF 16, OpenEXR half, DPX 10) | c | V | 11–33 fps encode; 3.5–8.3 MB/frame @1080p | FFmpeg implementations; PNG/TIFF/EXR/DPX formats openly specified | none relevant known *(unverified)* | **[3514ec]** PNG opens in VLC and Chromium (alpha kept); TIFF opens in VLC only; **EXR and DPX open in neither VLC nor Chromium** ("universally importable" holds for editors, not players; editor import still untested); multilayer EXR not available via FFmpeg | ready for a "Separate masters" profile (pairs with OTIO 3514g) |
| 7 | **Windows Media Foundation encoders** (`h264_mf`, `hevc_mf`, `aac_mf`) | c | P | h264_mf 74 fps, 38.0 dB at 16 Mbit/s (≈ nvenc); hevc_mf only via GPU MFT; **software HEVC MFT absent on this PC** | needs `--enable-mediafoundation` in our build (off today) | separates "OS provides the encoder" from "we distribute an encoder" — but whether Microsoft's licence covers Mirage's use is **not assumed**; Microsoft terms not fetched *(unverified)* → counsel | per Windows edition/extensions; must detect + fall back | needs build change + counsel |
| 8 | **Cisco OpenH264** (runtime download) | c | N | not in any binary; Constrained Baseline-class quality expected below x264 *(unverified)* | BSD-2 source; Cisco's binary licence covers only the binary **downloaded from Cisco** to the user's device, user can disable, attribution required *(unverified, to quote)* | Cisco pays AVC royalties for its binaries *(unverified)*; AVC "personal and non-commercial" notice still applies → counsel | needs FFmpeg built against a dynamically loaded `openh264.dll`, plus a download + consent UI | needs development + counsel |
| 9 | **Electron no-proprietary-codecs `ffmpeg.dll`** | a | N | — | Electron MIT; Chromium FFmpeg LGPL build | removes H.264/AAC/HEVC decode from Chromium | **[3514ec]** renderer paths audited (benchmark doc §8): editor preview uses x264 `.mp4` + AAC `.m4a` proxies, so a no-proprietary DLL would break preview itself, not only the Player. Swap **not tested**: the no-proprietary zip is not cached and there was no web access (§9). Needs WebM (VP9/AV1 + Opus) proxies first | blocked until the DLL is obtained; then `npm run codec:interop -- --electron <copy>` |
| 10 | **AV1 delivery** (av1_nvenc, libaom; add dav1d for decode) | b | V | av1_nvenc 80 fps, ~40% smaller than h264_nvenc at equal quality; **decode only 12 fps @4K** (no libdav1d) | libaom BSD-2; dav1d BSD-2 *(sourced/unverified)* | AOMedia grant vs third-party pool claims (Sisvel, Access Advance VDP) *(sourced: CODEC-LICENSING.md)* | broad on new devices; never the sole/default export (owner rule 23) | add dav1d to the FFmpeg build (lane B) before promoting AV1 |
| 11 | **VP9 + Opus in WebM** | b | V | VP9 good cpu4 ≈ AV1 size at 18 fps; realtime 54 fps at 1.7x size | libvpx BSD, libopus BSD + patent grant *(sourced)* | no blanket "patent-free" claim *(sourced rule)* | YouTube accepts WebM *(owner text)*; editors vary | ready as delivery option; platform-upload pairing (3514h) |
| 12 | **Platform upload of a royalty-free master** | c | N | — | platform API terms | platform transcodes to H.264/AAC on its side | YouTube/TikTok approval + user OAuth | plan in 3514h |
| 13 | **Send-to / watch folder hand-off** (Resolve, AME, HandBrake) | c | N (tools present) | intermediate = DNxHR/CineForm/ProRes | their licence, their encode | if the user's tool encodes H.264, that tool's licence applies | installed on test PC: Resolve, AME 2024, HandBrake, VLC; Premiere absent | 3514g |
| 14 | **Frame serving to a user-installed encoder** (pipe) | c | N | reuses our render→ffmpeg pipe | nothing shipped | user's encoder | FFmpeg/x264 CLI read stdin; GUI tools need a frameserver | prototype candidate |
| 15 | **Bring your own FFmpeg** | a | N | identical to today | we stop distributing x264/x265 for that user | auto-download from our server = we distribute | Audacity-style path setting | small feature; pairs with a public profile |
| 16 | **Direct licences** (Via LA AVC/HEVC/AAC, Access Advance, vendor SDKs, MainConcept) | a | — | — | — | the only route that answers H.264/HEVC/AAC encode for a public build directly | draft enquiry emails exist in LEGAL-REVIEW-PACKET; do not send/sign/pay | owner decision |
| 17 | x264 all-intra 4:2:2 10-bit **in MOV** | — | V | **broken**: tagged `ai13`, our decoder misdecodes (5.7 dB) | — | — | works in MKV (46.9 dB; VLC + Chromium play it); **[3514ec]** the MOV also draws an empty frame in Chromium | do not ship without forcing a tag + interop test |
| 18 | MJPEG proxy | b | V | 45 fps enc, 118 fps dec, 41.8 dB | FFmpeg | JPEG baseline royalty-free *(unverified)* | universal | weaker than UT Video for cache |
| 19 | Opus/MP3 in MP4 | b | P | muxes fine | — | — | **[3514ec]** VLC 3 and Chromium/Electron play and decode Opus-, MP3- and FLAC-in-MP4; Films & TV, phones, platforms untested; must be a separately labelled profile (owner) | low priority |
| 20 | AC-3 | b | V | encodes | FFmpeg | not assumed free (owner re-scope) | **[3514ec]** Chromium cannot open `.ac3` (nor decodeAudioData) | no action |
| 21 | WebView2 instead of Chromium | a | N | — | — | Microsoft runtime | large rewrite | low; research note only |
| 22 | GStreamer backend | b | N | — | LGPL core, plugins vary | — | second media framework | not recommended |
| 23 | AV2 | b | N | — | — | — | spec/encoders immature *(unverified)* | monitor only |
| 24 | WebCodecs | b | N | — | platform codecs only | — | preview/web edition | note only |
| 25 | Vulkan Video / NVIDIA SDK direct | b | N | FFmpeg 6.1.1 has no `*_vulkan` encoders (audit) | — | — | needs FFmpeg 7.x | no measured reason to change NVENC path |

Myths recorded as **not** solutions (owner item 32): "free app = no royalty", "open source = patent-free",
"company abroad avoids US patents", "the user compiles it so it's fine", "a hidden option is not distributed"
— the last one is shown concretely by finding F1: unused binaries are still distributed.

## 4. Recommendation (ranked)

1. **3514eb — stop distributing the unused FFmpeg builds (F1).** Class a. Verified finding, small packaging
   change, no user-visible change, removes ~191 MB and two GPL builds we can't fully source. Do first.
2. **Royalty-free professional masters: DNxHR (MOV/MXF) + FFV1 archive + image sequence/WAV, with CineForm
   as an option.** Class c. All four already work in the shipped binary (verified). DNxHR matches the current
   Edit master quality at twice the encode speed. Gives users a professional master that does not depend on
   prores_ks authorisation or H.264/HEVC encoders, and feeds Send-to (3514g). Needs editor import tests
   (3514ec) and counsel on VC-3/CineForm patents before any *public* labelling. Proposed build task:
   `planning/replan/proposed-tasks/PROPOSED-royalty-free-master-profiles.md`.
3. **Backend registry + build-time distribution profile (the 3514d intent), with OpenH264 and Media
   Foundation as registered-but-optional backends.** Class c. Without it no public profile can exist. MF
   needs only a build flag and a runtime availability check; OpenH264 needs a download/consent flow. Both are
   blocked on counsel for the licensing question, not on engineering. The manager should re-queue 3514d
   (it was superseded and never landed).

Also recommended, smaller: add **libdav1d** to the self-built FFmpeg (AV1 import is unusable at 4K
without it); use **UT Video** as the candidate for the internal media cache benchmark (3514k).

**3514ec changes to the recommendation (measured 2026-11-11):**
- Ranking unchanged. Item 2 is stronger on speed: long-form DNxHR HQX is 2.9x realtime at 1080p30 (the 6 s
  numbers were capped by reading the FFV1 reference). It still needs a by-hand Resolve/AME import check,
  which could not be automated here.
- New constraint for item 2: **no professional master plays in Chromium** (ProRes, DNxHR, CineForm, FFV1,
  UT Video, MXF). Opening an exported master in Mirage's own Player only works through an x264 proxy.
  Switching ProRes → DNxHR does not make this worse, but a "Separate masters" profile with EXR/DPX would not
  preview at all without a proxy (VLC can't open EXR/DPX either).
- New for the no-proprietary Chromium route (row 9): the **editor preview itself** depends on H.264/AAC
  (x264 `.mp4` and AAC `.m4a` proxies), not only the Player. Any public profile without the proprietary
  `ffmpeg.dll` first needs WebM preview proxies (VP9 or AV1 + Opus). Chromium already plays and decodes
  those here. Proposed in follow-up 3514ec2 (measure first, no switch).
- Alpha preview proxies (VP9 yuva420p WebM) are drawn with the BT.601 matrix in Chromium while opaque HD
  proxies use BT.709. Small preview-only colour shift on alpha clips; check against export in 3514ec2.

Public vs internal configuration (engineering proposal, not a legal position):
- **Internal / tester builds** (still distribution — owner item 7): as today minus F1.
- **Public build candidate:** everything in the internal build that counsel clears, plus DNxHR/FFV1/image
  sequence masters, VP9/AV1/Opus/FLAC delivery, BYO-FFmpeg and Send-to; H.264/HEVC/AAC encode only through
  whichever route counsel accepts (direct licence, OpenH264 download, OS encoders, or BYO). Decoders stay a
  separate open question (Chromium ffmpeg.dll, finding 9).

## 5. Questions for counsel (to add to LEGAL-REVIEW-PACKET after 3514ec quotes sources)

Kept in the three required categories.

**(1) Copyright / open-source licences**
- Does shipping unused GPL binaries (F1) create source-offer obligations for every past release that
  contained them, and what remediation is appropriate for already-distributed tester builds?
- FFmpeg's `cfhd`, `dnxhd`, `ffv1`, `utvideo` encoders are part of our GPL FFmpeg build; any extra
  obligation beyond the existing corresponding-source archive?

**(2) Codec patents and agreements**
- VC-3 / DNxHR: is encoding DNxHR with an independent implementation covered by any Avid or SMPTE patent
  programme, and is a licence needed for free and for paid distribution?
- CineForm: does GoPro's licence (MIT/Apache-2.0) give any patent comfort for an independent FFmpeg
  implementation, or only for GoPro's SDK code?
- Media Foundation: when the encoder is the OS's (or the GPU vendor's MFT), does Mirage need its own AVC/HEVC/
  AAC licence for calling it? (Do not assume Microsoft's licence extends to Mirage.)
- OpenH264: does Cisco's binary licence plus the AVC notice cover professional/commercial use by our users?
- Chromium `ffmpeg.dll`: is shipping Electron's proprietary-codec build a decoder distribution that needs a
  licence?

**(3) Trademarks, certification, compatibility**
- "DNxHR", "CineForm", "Avid", "GoPro" naming in the UI (compare the ProRes rule: true identity in
  diagnostics/docs, neutral user-facing names).

## 7. Primary sources still to fetch (3514ec CP1: blocked, no web access)

Each row stays *(unverified)* until a session with web access adds a short quote, the URL and the fetch
date. Every date in the patent-expiry table must also say "unverified until counsel confirms".

| Item | Primary page to fetch | Used in |
|---|---|---|
| Cisco OpenH264 binary licence + AVC notice | openh264.org (licence/BINARY_LICENSE page) | row 8 |
| Microsoft Media Foundation / HEVC Video Extensions terms | Microsoft Learn MF docs; Microsoft Store HEVC extension licence terms | row 7 |
| GoPro CineForm SDK licence | github.com/gopro/cineform-sdk (LICENSE files) | row 3 |
| Avid DNx SDK terms | Avid developer / DNxHD codec pages | row 2 |
| FFV1 | IETF RFC 9043 (rfc-editor.org) | row 4 |
| UT Video licence | UT Video author's distribution page / FFmpeg `utvideo*` source headers | row 5 |
| dav1d licence | code.videolan.org/videolan/dav1d (COPYING) | row 10 |
| Sisvel AV1 pool | sisvel.com AV1 programme page | row 10 |
| Via LA AVC/HEVC/AAC (small-developer terms, royalty caps) | via-la.com licensing programme pages | row 16 |
| Access Advance (HEVC Advance, VDP pool) | accessadvance.com | rows 10, 16 |
| Per-country AVC/HEVC/AAC patent expiry (original item 13) | pool patent lists (Via LA attachment 1 lists) | counsel packet only, never a release basis |
| Third-party encoding services, vendor codec packs, commercial SDKs: fees, coverage, indemnity (items 20/27/34/35/46) | vendor pricing/licence pages (e.g. MainConcept, cloud transcode services) | row 16 |
| Platform codec acceptance (items 24/4): YouTube, Vimeo, TikTok API | each platform's upload-spec help page | rows 11, 12 |
| AV2 status (item 44), dated | aomedia.org news | row 23 |
| Insurance and opt-in unit counting (items 31, 30) | counsel questions, no page | LEGAL-REVIEW-PACKET |

## 6. Not done here (moved to follow-up 3514ec)

3514ec status (2026-11-11): VLC/Chromium interop, long-form runs and the renderer playback audit are done
(benchmark doc §7–8). Still open, moved to **3514ec2**: primary-source quotes (§7), the no-proprietary
`ffmpeg.dll` swap, item 39 (audio headroom while previewing), the alpha-proxy matrix check, and by-hand
Resolve/AME imports.

3514ec2 status (2026-11-11): **alpha matrix measured** (benchmark doc §8b: the alpha proxy is correct; untagged SDR
exports and x264 proxies of RGB sources are shifted, FIX proposed in
planning/replan/proposed-tasks/FIX-sdr-colour-matrix-rgb-sources.md). **Item 39 measured, not quiet** (benchmark
doc §8c: no audio deadline misses with an H.264 preview, UT Video or DNxHR decode next to the engine; indicative
only). Still **blocked: no web access** (no fetch tool, `curl` refused): the §7 primary-source quotes and the
no-proprietary `ffmpeg.dll` swap; so every *(unverified)* marker keeps its stated reason and matrix row 9 keeps the
prediction. Resolve/AME imports: still "could not automate" (no desktop control in the session).

3514ec3 status (2026-11-11): **item 39 re-measured with a loaded song** (benchmark doc §8c-2: 8- and 32-track WAV mixes
with EQ/compressor/reverb loaded through the Music Studio's `playback.sync`; 0 overruns, 0 late commands, 0 xruns in every
case, worst callback peak 7% of the budget; null clock, not quiet, indicative). The Scarlett/QUIET run and the two
web-access items (§7 quotes, no-proprietary `ffmpeg.dll`) are still blocked in agent sessions (no fetch tool, `curl`
refused, `hw.ps1` not runnable) and move to **3514ec3b**. No ranking or recommendation changes.

3514ec3b status (2026-11-11): **item 39 measured on the real Scarlett Solo 3rd gen** (benchmark doc §8c-3: WASAPI shared,
48 kHz, 512 frames, driver 4.65.5.658; 8 and 32 tracks x 4 preview cases, 60 s each: 0 overruns, 0 late commands, 0 missing
frames, 0 device xruns, worst callback peak 2.2% of the budget; NOT quiet, lane B active). Only the QUIET repeat is left
(the agent cannot move planning/QUIET away). §7 quotes and the no-proprietary `ffmpeg.dll` test stay blocked (no fetch tool,
`curl` refused, nothing placed under %TEMP%) and move to **3514ec3c**. No ranking or recommendation changes. Original list:

Primary-source licence quotes with dates (items 1, 3, 13, 16, 20, 21, 27, 31, 35, 46); editor import tests
(Resolve, AME, HandBrake, VLC installed; Premiere not installed); Chromium playback test of each output and
the no-proprietary `ffmpeg.dll` swap test; 2–5 min long-form runs on a quiet PC; OpenH264 and dav1d/MF build
experiments (need the lane B FFmpeg build); platform codec acceptance table; CLAP/WASAPI-exclusive notes
(item 15: tracked by the ASIO/plugin tasks, not codec work).
