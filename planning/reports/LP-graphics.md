# LP-graphics (LV-9 live graphics)
Agent: claude
Result: done

## What
- `src/shared/live/graphics.ts` (new, pure): lower third, name tag, scoreboard, timer, ticker, now playing. Built on existing `LiveSource` text sources (same style shape as LV-6 templates), so there is no second text engine. Each graphic is added as a new scene and never edits existing sources, so one undo snapshot of the before-set reverses it. Operator helpers: `setScore`, `scrollTicker`, `setNowPlaying`. Timers reuse `tickCountdown`.
- `GraphicsPanel.tsx` (new) mounted in `LiveWorkspace` (undo via the existing `apply`). The curtain counts as locked.
- Rules: locked refuses. A protected brand logo is never embedded (a warning is shown and the path never enters the set). Now playing needs Music Studio on. Text goes through `sanitizeChatText`. Fonts come from the bundled OFL list. Nothing was added to exposed-commands.json.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/live-graphics.test.ts`: 5 pass.
- `npm run typecheck`: clean.
- UI gate (qaUi, shortcutSnapshot, automation*, uiSecurity*, live-graphics): 118 pass, 0 fail.
- Harness paused (NO-APP-HARNESS), so no app screenshots.

## Deferred
- `musicStudio` is passed as `false` in `LiveWorkspace`, so "Now playing" stays hidden until a Music Studio state source is wired. The logic and its tests are done.
- Graphics are added as their own scene, not composited over the active scene. Overlay compositing needs a compositor change, so it is out of scope here.
- Brand-kit (SF-8) integration uses the existing thin `LiveBrandStyle`.
