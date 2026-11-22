# STAB-live-residue
Agent: Claude
Result: done

## Residue checklist
| Item | Source | Status |
|---|---|---|
| Notify-warn shown as red ErrorNotice | UIREVIEW-LIVE-privacy-2 M5 | Already fixed on HEAD (`Notice tone="warn"`, `live-notify-warn`); no change |
| Templates multi-sentence always-visible hint | UIREVIEW-LIVE-templates medium | Fixed: moved into `Popover` "?" (`live-template-help`) in `LiveWorkspace.tsx` |
| Browser "Authorized" green badge while paint is dry-run | UIREVIEW-LIVE-browser medium | Fixed: neutral badge "Authorized · placeholder" with explanatory title |
| Browser protected-denial shot | UIREVIEW-LIVE-browser medium | Deferred: needs a protected-profile harness hook; copy/path unchanged (policy returns refuse string to ErrorNotice) |
| BC-chat help index Chat link | UIREVIEW-BC-chat-alerts M3 | Already present on HEAD (`docs/help/live/README.md` "Chat and alerts"); no change |
| Go Live packaged but unreachable | REVIEW-1.7.0 medium-low | Deferred: already unreachable (flag cannot turn on when packaged); excluding code is a build-time decision for the manager, not a UI fix |

## Changes
- `src/renderer/src/components/live/LiveWorkspace.tsx`: import `Popover`; templates hint to `?` popover; browser badge honesty.

## Evidence
- `npm run typecheck`: passed (no errors).
- `node --import ./test/ts-hooks.mjs --test test/live-privacy.test.ts`: 9 pass, 0 fail.
- `npm run build`: ok. Harness (`hw.ps1 check`) `live-templates-ui.mjs`: all PASS; `live-browser-ui.mjs`: all PASS.
- Shots Read: `planning/app/shots/live-templates-{mirage,light,hc}-1366x768.png` (hint gone, "?" button under Apply), `live-browser-hc-1366x768.png` (badge "Authorized · placeholder"). Mirage + Light + HC covered.

## Not done
- Protected-profile denial shot (see above).
- Optional lows (Ctrl K commands, other themes) left alone.

Follow-ups: none queued.
