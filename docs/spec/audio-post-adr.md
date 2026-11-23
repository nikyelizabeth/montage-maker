# ADR (Automated Dialogue Replacement) — written design

**Release:** 1.8.9  
**Companion report:** `planning/reports/POST-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Owner task:** POST-ADR (`2400a10`)  
**Folded:** drafts `516003–516007`; queue-hold `5165-cue-ui` / `5166-ADR-loop` / `5168-ADR-sync` / ADR-recovery-waiting

## Goal

Ship **ADR**: cue list (stable ids, character/line/timecode), picture-locked loop record that **reuses** punch + recordingStore, sync-to-original alignment, and recording-loss recovery. No second recorder, sample clock, or take store.

## Already ships (reuse — never re-queue as greenfield)

| Piece | Paths / symbols |
|---|---|
| Punch / loop / pre-roll | `src/shared/music/punch.ts` `planRecording`, `toNativeWindow`, `expectedTakes`, `RecWindow`, `RecordPlan` |
| Arm / monitor | `src/shared/music/recording.ts` `canArm`, `recordsInTake`, `resolveMonitor`, `stripArm` |
| Durable takes | `src/main/recordingStore.ts` `RecordingStore`, `TakeWriter`, `parseJournal` |
| Protected take copy | `src/main/recordingProtectionCopy.ts` `copyProtectedTake`, `protectedRecordingPath`, `hashProtectedRecording` |
| Clock | `src/shared/music/timebase.ts` integer samples + rational fps — **only** clock |
| Markers | `src/shared/montage/markers.ts` point/range identity (optional cue↔marker link later) |

## Missing for this cut

| Gap | Notes |
|---|---|
| ADR cue model | New `src/shared/music/adrCues.ts`: stable cue ids, character, line text, picture in/out (sample + TC display) |
| Cue list UI | New `AdrCue*.tsx` — create/edit/delete with undo; keyboard/list alternative |
| Picture-locked loop | New `AdrLoop*.tsx` driving **existing** punch windows; explicit Start, visible recording indicator, one-click Stop |
| Sync-to-original | Undoable alignment of take to original dialogue; **never** modifies source media |
| Recovery UX | Surface recordingStore journals for ADR takes; takes never discarded or attached to another project |

## Model

```
adrCues.ts  — parse/validate cue list
model.ts    — additive optional ADR cue/take fields only (MUSIC_VERSION stays; omit empty)
punch.ts / recording.ts — extend only (never fork)
recordingStore / recordingProtectionCopy — ADR take recovery only
AdrCue* / AdrLoop* — new UI
commands.ts — ADR registry entries (Ctrl K); nothing in exposed-commands.json
```

| Rule | Detail |
|---|---|
| Recording UX | Explicit user start; visible indicator; one-click Stop |
| Capture path | Live ADR audio goes through existing `TakeWriter` **sealed** capture only — never a plain take later migrated via `copyProtectedTake` (that helper is legacy plain→sealed migration) |
| Journal | `take.json` stays format-1 metadata; **no** cue/line/notes text in the journal (plaintext). Cue text lives on the music section inside the project envelope |
| Indicator | AdrLoop only sets punch windows and calls the existing `audioRecording` start/stop pump; indicator reads that session — no second recording flag |
| Journal editor | **POST-ADR owns** the single journal/recovery editor; Foley consumes it |
| Crash rule | Existing: a missing `takes[]` becomes one take at `startPosition` (DAW-C11) |
| RT | No alloc/lock/IPC/disk on the audio thread; resource setup off callback |
| Protected | ADR audio sealed at capture; cue text in project envelope (never journal plaintext; never shared-cache plaintext) |
| Hardware | Real mics only with **OWNER-PRESENT**; never change drivers/gain/INST/Focusrite Control |
| Project format | Additive optional fields only; join `validateSection` optional list (absent = skip; empty omitted); `MUSIC_VERSION` stays **1**; old projects without ADR byte-stable on resave |
| Flag / surface | Music/post surfaces only; unfinished stays dark |

## Persistence

- Additive optional siblings on the music section / tracks — never a destructive migration; no journal format bump / required new journal fields.
- Unknown fields retained; refuse newer files; backup/verify/atomic swap unchanged.
- Protected projects: sealed capture via `TakeWriter`; no plaintext temps in shared cache; do not route live takes through `copyProtectedTake`.

## Modules

| Module | Verdict |
|---|---|
| `adrCues.ts` (new) | **new** |
| `model.ts` ADR fields | **extend** additive only |
| `punch.ts` / `recording.ts` | **extend** only |
| `recordingStore.ts` / `recordingProtectionCopy.ts` | **extend** for ADR recovery only |
| `AdrCue*.tsx` / `AdrLoop*.tsx` | **new** |
| Foley / SFX / conform / delivery / spectral UI | **must-not-touch** |

## Explicit non-goals

- Foley workflow (POST-Foley).
- Dialogue picture-change conform (POST-conform) or CF-conform (1.8.2 Library ingest).
- Second recorder, mixer, or clock.
- GPL/AGPL; purchases; hardware setting changes.
- New `docs/automation/exposed-commands.json` channels.

## Tests (downstream POST-ADR)

- `test/adr*.test.ts` — cue parse/validate, additive save/load, sync undo.
- Existing `recordingStore` / `recordingProtectionCopy` / punch tests must stay green.
- Typecheck; `test/ui/qaUi.test.ts` before finishing UI; MAP if contracts change.
- Real-mic claims only with OWNER-PRESENT dated today (else untested).

## senior-engineer amends (accepted)

- Live sealed `TakeWriter` capture only; cue text not in plaintext journal.
- Single journal editor owned by POST-ADR; AdrLoop drives existing start/stop pump.
- Optional `validateSection` fields; `MUSIC_VERSION` 1; serialize punch/recordingStore edits with Foley.

## Downstream owner

**POST-ADR** (`2400a10`, lane A). **UIREVIEW-POST-ADR** (`2400b20`, lane B) after UI lands.
