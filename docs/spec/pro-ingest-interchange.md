# Pro ingest / interchange / offline-to-online conform (1.8.2)

Activation contract for RELEASE-MAP **1.8.2** / PLAN **4880**. Binding companion: `planning/reports/IX-contract.md`. Extend existing CE interchange + library/proxies/relink — **never** fork a second exchange or media engine.

## Criteria → task Ids

| Criterion | Acceptance (source) | Task Id | Notes |
|---|---|---|---|
| **PW-1** Professional project interchange | OTIO, FCPXML, CMX3600 EDL; AAF where licence-clean; unsupported reported never silently dropped; interchange report | **IX-contract** verifies CE; deepen only if ledger gaps; **IX-AAF-licence** for AAF | CE OTIO/FCP 7 XML/FCPXML/EDL + Send timeline already shipped |
| **PW-4** Professional camera/recorder ingest | Verified offload (checksum, dual dest, eject after verify), organise, metadata, TC + waveform sync, recorder match (BWF/iXML), proxies, ingest report | **IN-offload**, **IN-sync**, **IN-proxies** | Music LTC/MTC machine link is **not** PW-4 |
| **PF2-3** Offline-to-online conforming | Edit on proxies → reconnect originals by TC/reel/name/content hash; mismatch report; keep TC/rates/speed/effects/colour/editorial | **CF-conform** | New `src/shared/ingest/conform.ts` — **not** slow-mo `montage/conform.ts` |
| Help / honesty | Truthful help + tutorial for newly possible J4 stages | **IX-help-tutorials** | Existing interchange help stays; AAF honesty only |

No PW-1 / PW-4 / PF2-3 criterion is unmapped.

## Activation ledger (summary)

| Feature | Status | Primary symbols | Tests / evidence | 1900* owner |
|---|---|---|---|---|
| OTIO import/export | **shipped** | `writeOtio`, `parseOtio`, `buildInterchange`, `applyInterchange` | `test/interchange.test.ts` (22 pass 2026-11-22) | none — verify only |
| FCP 7 XML (xmeml) | **shipped** | `writeFcpXml`, `parseFcp7` | same | none |
| FCPXML | **shipped** (spine limits) | `writeFcpx`, `parseFcpx` | same | none |
| EDL CMX 3600 | **shipped** (panel limits) | `writeEdl`, `parseEdl` | same | none |
| Send timeline to… | **shipped** | `findSendApps`, `SendTimelineDialog`, `file.sendTimeline` | same + harness `timeline-interchange.mjs` | none |
| Interchange help | **shipped** | `docs/help/video/interchange.md`, `timeline-for-other-editors.md` | COVERAGE / offline help | AAF honesty → IX-help-tutorials |
| Preview/library proxies | **partial** | `prepareProxy`, `requestProxies` (`proxies.ts`) | `test/videoProxyHwAccel.test.ts` etc. | **IN-proxies** deepen binding |
| Relink (name/size) | **shipped** | `relink`, `findMissing`, `library:relink` | interchange missing-media paths | deepen under **CF-conform** |
| AAF / OMF | **missing** | no `aaf.ts`; eval `docs/legal/AAF-PROTOOLS-EVALUATION.md` | DEFERRED-FEATURES rows | **IX-AAF-licence** |
| Card offload / eject / report | **missing** | no `src/**/ingest` | — | **IN-offload** |
| Ingest TC + waveform/recorder sync | **missing** | — | — | **IN-sync** |
| Offline-to-online conform | **missing** | — | — | **CF-conform** |
| Music LTC/MTC | **shipped (decoy)** | `timecodeSync.*`, LTC/MTC pumps | `test/timecodeSync*.test.ts` etc. | **not** PW-4 |
| Slow-mo conform | **shipped (decoy)** | `montage/conform.ts` `conformSpeed`/`conformChange` | `test/conform.test.ts` | **not** PF2-3 |

Full path/symbol tables and copy-paste Owns: `planning/reports/IX-contract.md`.

## Binding product rules

- **No second interchange engine.** Deepen `src/main/interchange/*` + `src/shared/interchange/*` only when a concrete ledger gap blocks the map.
- **No OBS/libobs**; no GPL/AGPL in product builds; MIT/BSD/Apache (LGPL dynamic/replaceable only).
- **Offload/eject never deletes source media.** Verified copy + report before any eject offer; failures leave source untouched.
- **AAF only if licence-clean**; else defer (`DEFERRED-FEATURES` + capability off); UI must not advertise unsupported AAF.
- **No network calls / paid services** for ingest sync, offload, or conform.
- **Protected media:** manifests, sync analysis, proxies, conform reports stay encrypted; never plaintext to disk or shared cache.
- **Real-time audio thread never waits** on ingest/sync/conform jobs; DAW RT safety tests unchanged.
- **Decoy / exposed-commands:** nothing added to `docs/automation/exposed-commands.json`; decoy reaches no new channels. Slow-mo `clip.conformToProjectRate` already listed stays the slow-mo command — PF2-3 uses new `media.conformToOriginals` (not the decoy name).
- Project format: **additive only** (optional fields + `requires-features`); no destructive migrations.

## AAF decision section (placeholder until IX-AAF-licence)

Status at IX-contract activation: **not adopted**. Evaluation only in `docs/legal/AAF-PROTOOLS-EVALUATION.md` (options A–D, all licences unverified). Help already states AAF/OMF are not available. **IX-AAF-licence** either adopts a licence-clean adapter under `src/shared/interchange/aaf.ts` or defers and keeps capability off.

## Studio Send-to vs timeline Send-to

| Surface | Path | Role |
|---|---|---|
| Timeline Send to… | `src/main/interchange/sendTo.ts`, `SendTimelineDialog` | PW-1 file interchange to Resolve/Premiere |
| Studio Send-to | `src/shared/sendTo.ts`, help `music-video/send-to.md` | Cross-studio handoff — **not** PW-1 |

Do not conflate them.

## Help pointers (existing; no rewrite in this task)

- `docs/help/video/interchange.md` — import/export formats, protected refusal, network-path safety, AAF not yet
- `docs/help/video/timeline-for-other-editors.md` — export UX + Send timeline
- `docs/help/video/slow-motion-conform.md` — slow-mo only (not PF2-3)
- `docs/help/music-video/send-to.md` — studio Send-to only
- Ingest / sync / offline-to-online pages → **IX-help-tutorials** after features land
