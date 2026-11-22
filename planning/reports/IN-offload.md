# IN-offload — verified card offload

Agent: Claude
Result: done

## What
File › Import › "Ingest: offload a card…" (`file.ingestOffload`, Ctrl K, tier advanced). Card → one or two folders; each file is read once from the card (read-only), written to every destination as `<name>.mmpart`, re-read from the destination, compared by SHA-256 with the hash taken while reading the card, then renamed into place. A report (`ingest-report-<stamp>.json` + `.txt`) is written into each reachable destination (never onto the card). Eject is offered only when the main process's own last report shows every file verified on every destination. Slim organise: none / by day / camera-day-reel (camera label optional; day from the file's modified time, reel = the folder the clip was in) — no second library graph.

Never deletes source media: the card is only opened for reading; the only deletions in the code are our own `.mmpart` partials and mismatching copies in destinations.

## Modules touched
- new `src/shared/ingest/types.ts` (types, organise paths, `ejectAllowed`, report text)
- new `src/main/ingest/offload.ts`, `eject.ts`, `ipc.ts` (`ingest:pick|run|cancel|eject|progress`; registered in `src/main/index.ts`; preload `ingest*`)
- new `src/renderer/src/components/ingest/IngestOffloadDialog.tsx`, `store/ingestOffload.ts`; App.tsx handler; `menuItems.ts` APP_COMMAND_IDS
- registry: `commands.ts`, `commandOrganisation.ts`, `menuModel.ts` (File › Import)
- generated/fixtures: `test/fixtures/ui-feature-inventory.json` (ui:inventory), `test/fixtures/shortcut-snapshot.json`, `docs/spec/2026-11-03-ui-command-map.md` (row), `docs/MAP.md` (docs:map)
- tests `test/ingest-offload.test.ts`; harness `planning/app/checks/in-offload.mjs`
- Not touched: docs/automation/exposed-commands.json, interchange, conform, help docs, stable data.

## Decisions (Codex decision)
- Protected project open (or protection domain active): offload refused with an explanation (copies and report are not encrypted and list file names) — matches the timeline-interchange refusal; safest.
- Destination files are never overwritten: identical content → `already-there`; different → `exists-different`, left untouched, run not "verified".
- Preflight refuses a missing/not-a-folder destination, a duplicate destination, and a destination inside the card (or vice versa) before any byte is copied.
- Command is in File › Import (not a new top-level) and is not added to automation exposure.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/ingest-offload.test.ts` → 10 pass / 0 fail (scan, dual-dest verify + report + eject gate, missing dest, checksum mismatch, partial copy, cancel mid-copy, protected, no-overwrite, dest-on-card, organise paths; card contents compared before/after in each).
- `npm run typecheck` green.
- commands/menu/automation/shortcut tests: 53 + 43 pass after adding the command-map row and shortcut snapshot entry.
- Full `npm test`: 7009 tests, 7007 pass, 1 fail fixed (shortcut snapshot, now passes). Remaining 1 fail is **not from this task**: `test/ui/qaUi.test.ts` "controls: … allowlist" — `ClipInspector.tsx: 45 raw controls, allowed 43`, introduced by the earlier TL-retime-ui / TL-freeze-reverse commits (a767c8f56 / 37466099e). Left alone (outside Owns); needs a fix task (shrink raw controls or raise the allowlist deliberately).
- `npm run build` ok; `npm run docs:map:check` current.

## In-app harness
`planning/hw.ps1 check planning/app/checks/in-offload.mjs [1366x768|1280x800]` → ALL 13 PASS at both sizes: menu path; missing destination (vanishes after choosing) → refused, no Eject, card byte-identical; two destinations → verified, both copies + report present, Eject offered, fake eject OK (`MM_TEST_INGEST_EJECT=ok`; the harness never ejects a real drive), card byte-identical after each step.
Screenshots: `planning/app/shots/in-offload-{refused,verified}-{mirage,light}-{1366x768,1280x800}.png`. The dialog does not vary by Quick/Standard/Pro (shots taken in Quick); no mode hides data.

## Not done / follow-ups
- Checksum-mismatch / cancel / partial are covered by unit fixtures only (harness cannot corrupt a copy in flight).
- Real OS eject (`windowsEjector`, PowerShell Shell.Application) is untested on hardware: needs OWNER-PRESENT.
- Deep iXML/reel templates deferred (90-DEFERRED); proxies binding is IN-proxies, sync is IN-sync.
- docs/help page for offload belongs to lane B (IX-help-tutorials); `docs/spec/pro-ingest-interchange.md` ledger row for offload not edited here.
- Fix needed: ClipInspector raw-control allowlist (above).
