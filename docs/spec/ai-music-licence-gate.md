# Licence-gated AI music (SF-26) — written design

**Release:** 1.8.5  
**Companion report:** `planning/reports/AU-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** proposed `5027-SF26-licence-gate`, `5028-SF26-generation` → **AU-ai-music**

## Goal

Ship a **licence gate** that decides whether AI music generation is offered, and generation **only when** the chosen model/licence allows **commercial + permissive** use. Otherwise: keep the interface in code, **hide** the UI, and record `planning/roadmap/DEFERRED-FEATURES.md`.

## Already ships (patterns to reuse — not SF-26)

| Pattern | Paths |
|---|---|
| Online AI master switch + confirm | `OnlineAssistantSettings` (“Use online AI”); off by default |
| Cloud keys sealed per profile | `src/main/ai/cloud.ts`; connection tests require `optIn: true` |
| Model manifest + hash pin + opt-in download | `src/shared/models.ts`; model manager |
| Feature flag gating | `musicStudio` / `FLAGS` — AI music may use a dedicated flag later |
| Content-licence gate (factory kits) | SL1 drum-kit style — **pattern only**, not SF-26 generation |

## Gate rules (binding) — senior-engineer amend

1. **Read licence at pin/download time** from the model package / licence URL revision; record text + revision in the manifest row. Fetching a licence URL is a **network call** and waits for the same user opt-in as downloads.
2. **Allow UI** only when licence is both **commercial-use OK** and **permissive** for proprietary redistribution of generated beds under Mirage’s terms (MIT/BSD/Apache-class or explicit commercial grant). Not legal advice — agent records evidence; ambiguous ⇒ **hide**.
3. **Hide** (not disable-with-tease) when gate fails: no menu entry, no Ctrl K surfacing of a fake generator, no decoy leakage.
4. **Opt-in** before any network call or model download; keys only via existing sealed patterns (`cloud.bin` / model manager) — **no second key file**.
5. Protected projects: generated beds / stems / temps sealed; never plaintext shared cache. Protected stems are **never uploaded**. `CloudClient.allowsProtected()` hard-refuses; a cloud music API that accepts audio is a **new egress** and is **out of this activation**.
6. Nothing new in `docs/automation/exposed-commands.json`. Decoy fail-closed on existing deny path.

## Generation (only if gate passes)

```
requestAiMusic(prompt, constraints) -> job -> library/project bed asset
```

- **Local preferred** (hash-pinned weights via `models.ts`).
- Output labelled as AI-generated in Library metadata.
- Undoable add-to-project; failure leaves project unchanged.
- No GPL/AGPL model weights or runtime in product builds.
- If no commercial+permissive pin: ship **hidden gate only**; generation → 1.8.5b (no fake generator).

## Split if blocked

If no commercial+permissive model is available at activation: ship **gate + hidden stub** in 1.8.5; move generation to **1.8.5b** per `90-DEFERRED.md`. Never ship fake generation.

## Amp / vocal (creative FX) — insert-kind decision (same review pack)

Recorded here so one senior-engineer pass covers amp-sim kinds:

| Surface | Decision (activation default) |
|---|---|
| Convolution reverb | **Shipped** (`convReverb` kind 14, `Convolver.h`, Acoustic Space Designer) — **do not** re-queue |
| Vocal chain | **Factory presets** composing existing strip processors (de-esser, compressor, EQ, conv rooms) — **no** new native insert kind. Apply must fail honestly when the strip cannot hold the chain inside `kMaxInserts` (6) |
| Amp + cabinet | **Fixed ids: 18 = amp, 19 = cabinet.** Bump `MAX_INSERT_KIND`, `kTypeCount`, and `kProtocolVersion` together (from 42). `requiredVersion()` demands the new version when `kind >= 18` (same pattern as hardware). Kernels/IRs built on the **control** thread and attached as heavy buffer before publish (`InsertParams::conv` pattern); `process()` never allocates/loads/waits. Report latency; preview/export parity test. Type strings must match `isForeignType` so older builds round-trip as unavailable and `availability.ts` refuses the mix render. Do **not** reuse `convReverb` (14) or saturation (10) as the cab. Stamp `requires-features` on first save of amp/cab. No GPL amp libs; cabinet IRs original or listed in `docs/THIRD-PARTY-AUDIO.md` |

## Modules

| Module | Verdict |
|---|---|
| `src/shared/aiMusic/` licence + request types | **new** |
| `src/main/aiMusic*.ts` orchestration | **new** (reuse model broker / opt-in) |
| Renderer AI music panel | **new**, hidden when gate fails |
| `DEFERRED-FEATURES.md` | **row** if generation blocked |

## Explicit non-goals

- Purchasing models/accounts.
- Bundling non-commercial or copyleft weights “for research” in product UI.
- Surfacing AI music before unlock / in decoy.
