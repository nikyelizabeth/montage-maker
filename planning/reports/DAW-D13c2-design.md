# DAW-D13c2 design: sample pack indexing (cp1)
Agent: Claude

## Scope
Index a user-chosen sample pack by reading ONLY its manifest file. No extraction, no full read, no audio decode, no import into the Library.

## Pack format
A pack is a folder containing `pack.json` (UTF-8 JSON, at most 262144 bytes; larger is refused before parsing).
Fields: `name` (string, 1-120 chars after trim), `licence` (string, 1-2000 chars, optional), `files` (array of `{ path: string, size: number }`).
- `files` at most 20000 entries; each `path` 1-260 chars, relative, no `..` segment, no drive letter, no leading slash or backslash, no NUL; `size` a non-negative safe integer.
- Result: `{ name, fileCount, totalBytes, licence: string | null }`. Missing or empty licence gives `null`; the UI shows "Licence not stated". The licence is never guessed or inferred.
- Malformed JSON, wrong types, over-cap counts, unsafe paths or `totalBytes` above 2^53 give a refusal with a reason; no partial result.
The reader is pure (`parsePackManifest(text: string)`), so it takes text and does no I/O.

## IPC and job
- `library:packIndex:start` (invoke, `{ folder: string }` chosen through the existing folder dialog in main; the renderer never sends an arbitrary path to read) returns `{ jobId }`.
- `library:packIndex:cancel` (invoke, `{ jobId }`).
- Result is returned through `library:packIndex:done` (event to the requesting window only): `{ jobId, state: 'done' | 'cancelled' | 'failed', result?, error? }`.
- Job states: `running`, `done`, `cancelled`, `failed`. At most one job per window; a second start while running is refused.
- Main reads `<folder>/pack.json` with a size check through `fs.stat` first, then a bounded read (AbortSignal checked before and after the read). The job holds no handle after finishing. Cancel makes the result be discarded, state `cancelled`.
- The folder path is not logged and not stored; the result is held in memory only (the panel shows it; nothing is written to the Library or the project).
- Protected: the pack index never opens protected items. A pack lives in an ordinary user folder; if it were inside the private location the request is refused (same path check the Library import uses).

## Preload
`window.api.library.packIndexStart(folder)`, `packIndexCancel(jobId)`, `onPackIndexDone(cb)` returning an unsubscribe function.

## UI
SampleBrowser gets an "Index pack" button: opens the folder picker, shows "Indexing..." with a Cancel button, then name, file count, size (human readable) and licence or "Licence not stated". Error text shows the refusal reason.

## Review (senior-engineer, once): verdict proceed with changes. All accepted, these REPLACE the text above where they differ
1. `library:packIndex:start` takes NO arguments; main opens `dialog.showOpenDialog(BrowserWindow.fromWebContents(sender), {properties:['openDirectory']})` itself and returns `{canceled:true}` on cancel. Preload `packIndexStart()` has no parameter.
2. `lstat` on `pack.json`, regular file only (no symlink or junction); `realpath` the folder and refuse it when inside the Library dir, work root or userData (path-separator boundary check, not bare prefix).
3. Bounded read: open, read at most cap+1 bytes, refuse on cap+1, close in `finally`, UTF-8 with BOM handled.
4. Job map keyed by `webContents.id`; entry removed on `destroyed`; abort on window close, lock and quit; send done only if sender not destroyed; cancel checks the jobId belongs to the sender. Not shown in the Jobs list.
5. Keep the `library:` prefix so sender, lock and section gates apply; add start to DECOY_REPLIES (decoy session never browses real folders).
6. Reader: reject duplicate paths, `:` anywhere, trailing dot or space, reserved names (CON, NUL, ...); running `MAX_SAFE_INTEGER` check while summing; control characters rejected in name and licence; copy only known fields (`__proto__` safe). Name and licence rendered as React text only.
7. Errors are fixed reason codes; no path or raw fs error text, nothing logged.
8. Result held in renderer-local state only (not in project, autosave or cache).
Tests: table test for the reader; a main-side symlink/oversize test only if cheap.

## Not in scope
Listing files inside the UI, importing pack files, zip packs, network packs.
