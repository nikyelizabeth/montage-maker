## STATE (updated 2026-11-23 by claude)
Last commit: see git log (AU-creative-fx)
Done: cp1 native amp/cabinet + protocol 43 + DSP/RT tests; cp2 editors via generic InsertEditor, factory presets, vocal chains + apply/undo; cp3 typecheck, test:dsp/rt/native, full npm test, build, notices
Next action: none (task done); AU-help-tutorials (lane B) documents amp/cabinet/vocal chains
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: AU-creative-fx
Release: 1.8.5
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: AU-contract
Owns: native/audio-service amp/cabinet insert sources only as named by AU-contract; src/shared/audioInserts.ts / audioProtocol.ts additive kinds; src/renderer music fx editors for amp/vocal chain presets; factory vocal-chain presets (licence-clean); test/*amp* *vocalChain* as added; planning/reports/AU-creative-fx.md; docs/MAP.md / docs/THIRD-PARTY-AUDIO.md / DEPENDENCIES if new deps; docs/FLAGS if temporary flag
Must-not-touch: re-implementing convolution reverb (already shipped); Auto Montage / mix-tools / quantize / ai-music Owns; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; bundling third-party IRs without owner table; GPL DSP
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test relevant new tests; npm run build:native + npm run test:native via planning/hw.ps1 when native touched; full npm test + build before final
Patent: check PATENT-CHECKLIST (amp sim)

# Goal
Ship **creative audio effects remainder** of MX-15: amp + cabinet simulator for DI guitar/bass, and vocal chain presets (podcast/rap/singing/voice-over) built from existing strip processors. Fold old 5022. **Do not** re-queue convolution (5021 shipped).

# Acceptance
- Amp/cabinet insert (or documented equivalent) with bypass, latency/PDC, automation; licence-clean factory presets only.
- Vocal chain presets compose existing MX-6 processors; apply = undoable; protected presets sealed.
- RT safety unchanged; video-only never starts audio; THIRD-PARTY-AUDIO / DEPENDENCIES updated if anything new.
- UI editors reuse shared fx editor patterns; all themes.

# Done when
Native + unit evidence quoted; typecheck green; convolution left untouched except optional preset references.

# Checkpoints
1. Native/protocol/insert kind + DSP tests. Done when bypass/latency fixtures pass.
2. Editors + vocal presets + protected. Done when harness or unit proves apply/undo.
3. typecheck + test:native; notices; commit.

# Manager rules (1.8.5 Audio + Auto Montage)
- Additive only; protected plaintext forbidden; no GPL/AGPL; no purchased IR packs; RT never waits; nothing in exposed-commands.json; OWNER-PRESENT for real-device.
- PREP version = next after 1.8.4b (ask manager if unclear); R Depends PREP + R-release-1.8.4b.

# Manager decisions
- Convolution = shipped (skip 5021); this Id is amp/vocal only.
- Model opus (native DSP). No separate UIREVIEW unless a wholly new primary screen appears (default: reuse Effects on &lt;track&gt;).
