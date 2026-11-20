# CE-help-i18n-extract (1.6.17, PQ-3 for core-editing surfaces)

Agent: Claude (claude-haiku-5-5)
Result: partial
Lane: A (montage-maker-dev, develop)

## What and why
The 1.6.17 core-editing renderer strings had no catalogue keys, so none could be translated. CE-help-demo-i18n cp3 was blocked because this extraction changes renderer code. This task moves the labels of the source monitor, the three/four-point edit buttons, trim mode and the J/L cut inspector group into `src/shared/i18nCatalogue.ts` under `ce.<area>.<name>` keys, and calls `t()`. English output is unchanged.

## Checkpoint 1: inventory (file:line, before the change)
Source monitor, `src/renderer/src/components/SourceMonitor.tsx`:
- 281-291 edit button labels Insert / Overwrite / Replace / Fit to fill; 284 hint "Or drag this button onto a timeline lane"
- 304 group aria-label (long key list)
- 313 head "Source · {name}"; 316 "Keys control the source" / "Click here for source keys"
- 318 close button aria-label and title
- 327 drag tip
- 362 scrub label "Source position"; 375 "Paused"
- 380 toolbar aria-label "Three and four point edits"; 383 tooltip joins label and hint

Point edits, `src/renderer/src/components/pointEditUi.ts`:
- 249-254 LABELS map (Insert / Overwrite / Replace / Fit to fill); 264 "{label} from source"; 304 fallback "Could not {label}."

Trim mode, `src/renderer/src/components/TrimMode.tsx`:
- 174 group aria-label; 176 title "Trim · {tool}" and " (outgoing|incoming edge)"; 177 close aria-label and title "Leave trim mode (… or Esc)"
- 153/182-183 "Outgoing" / "Incoming"; 186 "Trim tools"; 205 "Stopped"

Trim tool names, `src/renderer/src/store/trimMode.ts`:
- 96 LABEL map (Ripple trim / Roll trim / Slip / Slide); also used as the undo label at 184

J/L cut, `src/renderer/src/components/ClipInspector.tsx`:
- 445 group title "Sound offset (J/L cut)" and hint

Not inventoried or moved: the keyboard help text in `ShortcutsDialog.tsx` (line 205 is a long paragraph inside the shortcuts dialog). This is the "keyboard help" item of the Owns line. It was left for a follow-up; see Not done.

## Checkpoint 2: extraction
- 39 `ce.*` keys added to `src/shared/i18nCatalogue.ts` in the same commit as the call sites.
- Call sites changed: SourceMonitor.tsx, pointEditUi.ts, TrimMode.tsx, ClipInspector.tsx, store/trimMode.ts. Each imports `t` from the renderer `i18n` store.
- `store/i18n.ts`: `window.location?.search ?? ''`. Needed because `test/trimMode.test.ts` fakes `window` without `location`, and the store module reads it at load time. Behaviour in the app is unchanged.
- Undo label of a trim gesture (`store/trimMode.ts`) now uses `trimToolLabel()`, which is the same English text.
- `TrimMode` leave tooltip: `String(shortcutOf(...))` keeps the old output exactly, including "undefined" if no shortcut is bound. That edge case is not fixed here.
- New test `test/i18nCe1617.test.ts` (3 tests): every `ce.*` key is in EN_CATALOGUE; English output equals the old strings; pseudo-locale brackets every key and differs from English.

## Checkpoint 3: pseudo-locale proof
`node --import ./test/ts-hooks.mjs --test test/i18nCe1617.test.ts`
```
✔ every 1.6.17 core-editing key is in the English catalogue (0.9509ms)
✔ English output of the moved labels equals the old hard-coded strings (0.7545ms)
✔ the pseudo-locale brackets every 1.6.17 key and differs from English (3.5366ms)
ℹ tests 3
ℹ pass 3
ℹ fail 0
```

Related tests, same run set: `test/i18n.test.ts test/i18nLocale.test.ts test/whatsNewI18n.test.ts test/i18nCe1617.test.ts test/pointEditUi.test.ts test/trim.test.ts`: `ℹ tests 33 / ℹ pass 33 / ℹ fail 0`.

## Checks
- `npm run typecheck`: passes (no output, exit 0), run after the last change.
- Full `npm test` (run before the final edit to store/i18n.ts, failed on 5 trimMode tests from the `window.location` read, all the same cause; fixed):
  - Fixed: `test/trimMode.test.ts` 5 failures `TypeError: Cannot read properties of undefined (reading 'search')` at `store/i18n.ts:5`.
  - Flake, not related: `sealed segments (60)` in `test/laneSealedJoin.test.ts` timed out at 60000 ms during the parallel run (concurrency 8). Run alone it passes in 5354.998 ms. Candidate for `docs/FLAKY.md`.
- Full `npm test` after the fix: `node --import ./test/ts-hooks.mjs --test --test-timeout=60000 --test-concurrency=8 --test-reporter=dot test/*.test.ts test/*.test.tsx test/ui/*.test.ts` exited 0 with no failures listed. The dot reporter prints no count.
- `npm run build`: not run (not required for this checkpoint; the task asks for typecheck and tests only).
- In-app harness: not run. The change is text-only, and English output is asserted equal by the test.

## Not done
- Keyboard help text in `src/renderer/src/components/ShortcutsDialog.tsx` (line 205 paragraph and related shortcut help text). Not moved; the shortcuts dialog is larger than this task's scope. Follow-up: a new task that moves only the 1.6.17 keyboard-editing lines.
- `store/trimMode.ts` `deltaLabel()` output is numeric formatting, not extracted.
- `docs/help` pages are unchanged (the task says only the strings the page quotes).

## Files
Code: `src/shared/i18nCatalogue.ts`, `src/renderer/src/components/SourceMonitor.tsx`, `src/renderer/src/components/pointEditUi.ts`, `src/renderer/src/components/TrimMode.tsx`, `src/renderer/src/components/ClipInspector.tsx`, `src/renderer/src/store/trimMode.ts`, `src/renderer/src/store/i18n.ts`, `test/i18nCe1617.test.ts`.

Commit: this checkpoint commit (`git log -1`).

## Follow-ups
- Keyboard help strings (see Not done).
- `docs/FLAKY.md`: record `sealed segments (60)` timeout under parallel load.

## Deviations
- CODEX-TASK.md and CODEX-LOG.md were already modified in the working tree at the start (not by this task). Per CURRENT-RULES section 1 they are not committed here; the STATE and log line are written to the working copy only.
