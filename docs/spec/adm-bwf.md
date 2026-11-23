# ADM BWF open interchange (IMM-ADM contract)

Status: **written contract outline for 1.8.8 first slice.** Product modules (`admMapping.ts`, `admImport.ts`, `admExport.ts`) and fixtures are **missing** at activation. Prefer pure-TypeScript chunk reader/writer; any library needs a verified non-GPL licence in `docs/DEPENDENCIES.md`.

Related: [immersive-objects.md](immersive-objects.md) · [immersive-limits.md](immersive-limits.md) · [iamf-evaluation.md](iamf-evaluation.md) · PATENT-CHECKLIST §C (ADM BWF listed clear/low risk — not a legal conclusion)

## Goal
Open **Audio Definition Model** interchange in Broadcast Wave / RF64 (BW64): ITU-R BS.2076 **axml** + **chna** — map Mirage beds as DirectSpeakers and objects with position blocks; hostile-input-safe import; export to RF64/BW64; unknown ADM retained or clearly listed. **Dolby Atmos ADM profile deferred.**

## Citations (implement against)
- ITU-R BS.2076 (ADM) — XML model for beds/objects/packs.
- EBU Tech 3306 / RF64 — large-file WAV (already partly in `channelMask.ts` `needsRf64`).
- chna chunk — channel-to-ADM track association.
- Product already writes multichannel WAV + RF64 ceilings: [immersive-limits](immersive-limits.md) IMM-F1/F2/F4.

Exact clause pins and mapping tables are locked in IMM-ADM checkpoint 1 against these citations (this contract names the subset; builders fill tables without inventing Atmos profiles).

## Supported subset (first slice)

| ADM concept | Mirage mapping | Notes |
|---|---|---|
| DirectSpeakers bed | Bed tied to a `STANDARD_LAYOUTS` / bus format id we already pan (≤7.1.4 for spatial) | Unknown speaker labels → listed, not silently dropped |
| Objects | IMM-objects position blocks (azimuth/elevation/distance/size) | Same coordinate convention as surround |
| Pack formats / HOA / binaural packs | **out of subset** | Clear reject or “retained unknown” list |
| Dolby Atmos ADM / DAMF | **deferred** | Adapter slot only; DEFERRED-FEATURES; no UI names/logos |

## Import
- **One** size-capped parser (bounded memory). Prefer a streaming or chunked XML path; if a DOM API is used it must still enforce a hard size cap, reject `DOCTYPE` / entity expansion, and never grow unbounded. Malformed, truncated, or hostile-size fixtures fail with clear errors — never crash.
- Original media never modified; source hash / metadata retained.
- Protected projects — bind to `docs/PHASE-D-INTEGRATION.md` hazard 9: `stagingTemp` / `outputStaging` throw in strict mode; job scratch is `privateJobDir()`; retained XML/IR goes through `writeEncrypted` or a sealed project field; lock runs `clearStaging` and zeroes keys. **No new temp directory.** Decode temps and derived ADM XML never plaintext on disk or shared cache (fail closed). Jobs off the RT thread.
- Unknown elements: retain where safe or list in an import report — never silent drop of supported-looking content.

## Export
- RF64 when data exceeds classic RIFF limits (reuse `needsRf64` / existing WAV writer patterns).
- Emit axml + chna for the supported subset only.
- No Dolby names, logos, or Atmos profile markers in UI or file metadata we author.

## Additive project fields
- Optional ADM provenance / retained-unknown lists on the project — additive only.
- Nothing new in `docs/automation/exposed-commands.json`; decoy reaches no new import channels.

## Licensing
- Prefer pure-TS RIFF/RF64 + XML parse (DOMParser / existing safe XML patterns in-repo).
- No GPL/AGPL. LGPL only if dynamically linked and replaceable (unlikely needed).
- Never commit vendor SDK trees. Dolby only if licence verified + executed (then 1.8.8b — do not expand mid-flight).

## Tests (downstream IMM-ADM)
- `test/adm*.test.ts` + `test/fixtures/adm/` (small generated).
- Round-trip model → ADM structure → model for supported subset.
- Hostile fixtures; protected-import plaintext denial.
- Typecheck; DEPENDENCIES row if a library is chosen.

## Downstream owner
**IMM-ADM** (`2350a12`, lane A). IAMF product stays deferred unless [iamf-evaluation.md](iamf-evaluation.md) says implement-now (it does not for this cut).
