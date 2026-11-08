Task: SA3-colour-resource-policy · Result: partial (docs and types committed; ARCH-3 parity gate has one failing fixture, see below)

Changes:
- `docs/spec/2026-11-05-colour-policy.md` (new): working spaces (linear-light target, sRGB display, Rec.709/PQ/HLG export), premultiplied alpha inside the engine, bit depths, five-stage capability model (import/edit/preview/playback/export), SDR/HDR boundary (HDR stays on FFmpeg until 10-bit is proven), stills ICC plan, parity tolerances.
- `docs/spec/2026-11-05-resource-tiers.md` (new): tiers 1–5 (real-time audio and live output never wait on scheduler.ts), mapping from the addendum's six-level list, hardware classes (defined by measurement, placeholders), memory/VRAM budgets, encoder sessions acquired on demand with fallback, engine lifecycle (lazy start, idle shutdown, per-profile caches), thermal/battery rules, reuse of hardware.ts, perf.ts, scheduler.ts.
- `docs/spec/2026-11-05-limits-register.md` (new): 27 limits with value, `file:line`, reason, status and how to raise (MAX_PANELS 64 and the assistant's 12, sample rates, RES_MAX 8192, H.264 4096, sharp pixel limits, extract 16–16384, NVENC sessions 3, WAV 4 GB, ORT WASM only, byte arithmetic rule, and others). Open rows are marked [todo].
- `src/shared/colour/policy.ts` (new): types only (BitDepth, Transfer, Primaries, Chroma, WorkingSpace, AlphaMode, ColourStage, ColourCapability with specification/detected/tested, StageColour) and `HDR_PREVIEW_ALLOWED = false`.
- `src/shared/resources/tiers.ts` (new): types and constants only (ResourceTier 1–5, TIER_NAMES, NEVER_WAITS_ON_SCHEDULER, HardwareClass, EngineState, EncoderSessionLimit).
- No change to `scheduler.ts`, `render.ts`, preview, export or any existing file.

Commits: 741e111 "1.6.5 engine: SA3-colour-resource-policy: colour and alpha policy spec ..., resource tiers and engine lifecycle spec ..., limits register; policy and tier types; no behaviour change"

Checks:
- `npm run typecheck`: clean (no errors).
- `npm test` (full, once before commit): 2034 tests, 2033 pass, 0 fail, 1 skipped.
- `npm run build`: OK.

Agent findings: none consulted.

Deviations / open questions:
- **ARCH-3 parity gate: one failure.** `node planning/app/checks/arch3-parity.mjs` gave 13/15 passed. FAIL `VOR look.contrastSharpen`: mean 3.906, max 8 (gate is mean < 3). This fixture was added as "ready" in SA1 (044e32f), so this looks like a preview/export difference that predates SA3. My change touches no render or preview code, but I did not run the parity check at the previous commit to prove it, so this is unconfirmed. Needs a look before SA2/SA3 are called clean. (The other FAIL, P4b, is the labelled "old harness grab one frame late" information line, not a gate; P4 passed at mean 1.988.)
- Ran the parity check on the built app with the isolated instance; stopped it afterwards.
- Task text says the specs are in `planning/roadmap/`; the addenda are actually in `docs/roadmap/` (tracked). I read them from there.
- Tier count: TASK asks for five tiers. The addendum's six-level list is mapped into them (optional AI sits inside tier 5, after export). Recorded in the resource-tiers spec §2.
- Bundled FFmpeg version: `ffmpeg-static` package is 5.3.0. The binary's `ffmpeg -version` line is NOT recorded: running `node_modules/ffmpeg-static/ffmpeg.exe` was denied by the Bash permission in this run (two forms tried). Marked [todo] in the limits register (L-21). The per-frame size test (L-17) is therefore not written.
- Not verified in code during this run (marked [todo] in the register): L-03 "16 preview panel audio channels" (reported by the audit, constant not located), L-08 music timebase caps values, L-19 Chromium canvas limits, L-18 GPU texture limits.
- Two inconsistent still limits found (L-13 0x3fff² in images.ts vs L-14 0x3fffffff in clipImage.ts) and two MAX_PANELS constants (64 in types.ts vs 12 in the assistant digest). Recorded, not changed.
- `src/renderer/src/styles.css` (modified) and `.vscode/` (untracked) were already present before this task; left out of the commit.
- HANDOFF/CHECKLIST not updated: TASK.md did not ask for it.
- Colour-policy and resource-tier specs contain design choices (e.g. encoder-session reservation for tier 2, "tier 4–5 may not take the last reserved session") that need owner review before implementation.

In-app checks:
- ARCH-3 parity suite (`planning/app/checks/arch3-parity.mjs`, the render/preview harness): 13/15 pass, 1 gate FAIL (contrastSharpen, see Deviations), 1 information FAIL (P4b). No screenshots from this script.
- No new UI checks (no UI change).

Manual checks needed:
- Decide on the `look.contrastSharpen` parity failure (is it a known difference to record in the fixture, or a real preview/export mismatch to fix).
- Run `ffmpeg -version` on the bundled binary and record the line in the limits register (L-21).
- Review the design choices in the two specs (tier mapping, session reservation, colour working-space target).
