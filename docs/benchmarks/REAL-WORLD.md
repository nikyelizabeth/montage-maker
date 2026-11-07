# Real-world quality benchmark protocol (QB-1..6)

Internal evidence, not marketing scores. Compare complete creator tasks using the same fixture/PC/settings where possible, record workarounds, and distinguish partial/manual comparison from automation. A feature count or source audit cannot earn9/10. [Journeys](../journeys/README.md) connect these tasks to end-to-end save/reopen stages; that document is created by the next task.

## Fixtures and integrity

`scripts/benchmark-fixtures.mjs` defines original deterministic synthetic data (CC0 fixture data, no competitor samples/UI/presets). Default prints the manifest only; explicit `--output` materializes files without replacing different existing files. Use an isolated TEMP directory. Checked-in [fixtures-manifest.json](fixtures-manifest.json) records exact SHA-256/length/recipe:4s48kHz stereo PCM16 with integer-period tones/markers,256x144 RGB gradient/checker and100-scene original text. Verify hash before every run; repeat expansion by documented count/offset rather than changing the base fixtures silently.

These base fixtures cover plumbing/deterministic timing, not realistic perceptual quality or a human voice/camera benchmark. A real-world run must add a reviewed licence-free/owner-created spoken/instrument/camera/RAW/high-res fixture pack, record its provenance/licence/hash, and use the identical pack in both apps. No unreviewed files from planning/spikes or installed-app content are assumed redistributable. Missing suitable footage/voice means partial, not a claimed quality comparison. Capture includes a deterministic source scene/counter with known marker times; a1h/2h run loops declared base content with exact timestamps.

## Studio tasks and measurable outcomes

| Studio / reference | Fixed tasks (4–8 per studio) | Fixtures and outputs |
|---|---|---|
| Music / REAPER and Ableton |M1 record8 tracks; M2 record/edit MIDI notes/CC with real instrument; M3 sample/drum edit; M4 mix EQ/compression/routing/plugins; M5 master loudness/true peak and export; M6 save/archive/reopen |Generated marker PCM for timing; real licence-free instruments/voice needed for quality; fixed tempo,48kHz and actual device buffer; WAV/stems/MIDI plus session hashes |
| Video / Resolve |V1 build3–5min multi-clip edit; V2 trim/speed/multicam sync; V3 colour/skin-tone/chart correction; V4 titles/captions/RTL; V5 preview/export delivery; V6 archive/relink/reopen |Synthetic chart/motion/time counters plus reviewed realistic source pack; same rational fps/colour/encoder target; reference frames/audio and project manifest |
| Capture / OBS |C1 region/window/screen capture; C2 separate system/mic tracks; C3 markers/save-last; C4 one-hour1080p60/1440p recording; C5 crash/disk-full/device-loss recovery; C6 quick trim/save/reopen |Same controlled moving-counter scene and hardware sources, consented capture; source timestamps/channel pulses; recovered file through failure point |
| Live / OBS |L1 scene/source/template setup; L2 filters/audio mix; L3 two-hour local stream simulation; L4 switch/rehearsal/panic; L5 source/network failover with local recording; L6 stop/post-stream package |Local isolated ingest/simulation only unless explicit broadcast authorization; deterministic source counters; no public streaming, platform posts or secrets in logs |
| Image / Affinity plus Krita/GIMP |I1 import/cull/ratings; I2 RAW develop/retouch/masks; I3 layered composite/text; I4 sync/batch edits; I5 colour-managed high-res export; I6 metadata-private social variants |Generated chart plus reviewed RAW/portrait pack; full resolution/layer counts fixed; lossless reference pixels, metadata and editable document hashes |
| Documents / LibreOffice Writer |D1 script/timecode links; D2 outline/reorder/comments/versions; D3 long500-page document; D4 mixed-script typography; D5 embedded media/table layout; D6 PDF/DOCX round-trip and reopen |Original100-scene script expanded with fixed page/style recipe; fixed fonts with recorded licences/hashes; extracted text/links, page count and rendered reference pages |

Score task completion independently from quality: unsupported/incomplete is a result. Log each detour/external tool/manual fix as a workaround with reason/time. A reference app may not support an identical feature; label non-comparable rather than awarding an invented win.

## Reference-app execution and current installation evidence

| Reference | Automation contract | Read-only check on this PC (2026-11-06) |
|---|---|---|
| REAPER |[Official ReaScript](https://www.reaper.fm/sdk/reascript/reascript.php); record generated API/version and actions used |Not found in checked standard paths/uninstall entries; no installation/trial started |
| Ableton Live |Use documented operations/outputs or scripted GUI only if permitted and repeatable; otherwise **partial** |Uninstall registrations11/12 Trial (11.0.0.0/12.0.0.0); checked Program Files directory contains USB driver only. Executable location, usable installation and trial terms/status unverified; registration is not proof it runs |
| Resolve |Inspect installed Developer/Scripting docs and actual edition/version permissions before automation; otherwise **partial** manual replay |Resolve.exe product21.1.2.10, uninstall21.1.20010; executable exists, no launch or benchmark. Scripting folder exists; README.txt at the guessed path absent, so no scripting availability claim |
| OBS |[Official obs-websocket](https://github.com/obsproject/obs-websocket) and [developer guide](https://obsproject.com/kb/developer-guide); explicit authenticated loopback test endpoint, never reuse live user scene/profile |obs64.exe32.1.2 and uninstall32.1.2; not launched/configured by this task |
| Affinity/Krita/GIMP |Use documented batch/CLI only when verified for installed version; otherwise **partial** manual tasks |Not found in checked standard paths/uninstall entries; no exhaustive disk scan or account/install |
| LibreOffice |[Official startup parameters](https://help.libreoffice.org/latest/en-GB/text/shared/guide/start_parameters.html): headless conversion with isolated user profile; GUI editing remains separate task evidence |Not found in checked standard path/uninstall entries |

Installed version does not mean available licence or permission to accept a trial/EULA. No agent installs software, creates accounts, purchases or accepts new terms. Record needed references for the owner. Results stay internal; review each app licence/EULA before publishing any comparison. Never copy reference UI/assets/presets/manuals. A reference-app launch that touches real projects/settings is not authorized by this protocol alone; use its verified portable/isolated profile mode or mark unavailable.

## Metric definitions and actual measurement support

Bundled FFmpeg observed6.1.1 essentials gyan.dev on this PC; `-filters` exit0 lists **libvmaf**, **ssim**, **psnr**, **ebur128**, **astats**, **amix** and **aphasemeter** (also apsnr/ssim360). Filter presence is not an end-to-end metric run or proof every required model/font/codec is present. VMAF model selection and actual libvmaf invocation must be recorded at run time. Missing filter/model/tool is explicitly unmeasured; never substitute a guessed score.

- Completion: exact final deliverable and reopened editable state match each task's assertions; yes/no/partial plus missing step.
- Time/steps: monotonic start-to-verified-durable-completion, cold/warm defined, input-action count, repeated trials, p50/p95. Include wait/export/save time and logged workaround time; do not count tool-call latency as human action latency without labelling it.
- Video: align frames/rational timestamps, dimensions, colour conversion and crop before FFmpeg SSIM/PSNR/VMAF. Preserve reference hash, filter graph/version and raw metric log. Lossy output isn't compared with an unrelated render or mismatched colour space.
- Audio: fixed sample rate/channel order and explicitly measured latency compensation; null test sums test output and inverted reference, records max/RMS residual per channel and length/offset. Bit-exact only where declared; otherwise documented tolerance, LUFS/true-peak via ebur128 with true-peak option verified at run. No automatic gain/offset fitting that hides a defect.
- Colour: declared working/display/output transform and reference chart; Delta E tool/implementation/version must be verified separately (FFmpeg filter presence alone does not establish it). Alpha/HDR metadata and per-op parity tolerances recorded.
- Text/layout: exact text/links/structure hashes, page count, line breaks/font fallback, rendered page comparisons with documented tolerances; no whole-file hash equality across legitimate package timestamps.
- Responsiveness: input event to visible feedback, scrub/playback/scroll fps and open/save time on the fixed large fixture; measure monotonic times and percentile sampling, not subjective claims.
- Stability/resources: crashes, dropped frames, xruns, lost recording samples, recovery duration and playable cutoff; CPU/GPU process and whole-suite RAM/VRAM peaks/trends, cache state and thermal/power settings. Unknown GPU metrics stay unknown.

## Result format and ratchet

Store `real-world/<studio>-<app-version>.md` and JSON with: schemaVersion, runId, operator/agent-run label, date, app/reference versions/editions, OS/hardware/drivers, fixture manifest/hashes/licences, exact steps/automation/profile isolation, settings/backend/capabilities, cold/warm/repeats, per-task completed/status/time/actions/workarounds, raw metric values/units/tool/commands/artifacts, errors/crashes/data loss, untested items and previous comparable baseline. Keep protected artifacts encrypted and logs redacted.

No results are invented by this scaffold; results folder starts with a README only. Regression against the previous comparable Mirage studio benchmark blocks QA; an initial gap against references becomes an evidence-linked candidate task in the next PLAN, not an automatic blocker. Previously passing creator journey regression independently blocks release. Non-comparable runs require a documented new baseline, never silently move a threshold to pass.

Schedule: Music1.6.9 then full1.6.12; Capture1.6.17; Documents1.6.18; Live1.7.0/1.8.6; Image1.7.2/1.8.12; Video1.8.1/1.8.13; full suite at health reviews and1.9.0. From commercial planning add real tester sessions before public quality claims. See HEALTH for trends; no9/10 claim without current benchmark and smooth journey evidence.
