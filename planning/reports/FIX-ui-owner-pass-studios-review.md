# FIX-ui-owner-pass-studios-review

Agent: claude
Result: done

## Changes
- F1 (banner): not an app bug. `TimelineView.tsx:901` is `a.edited && a.generatedFrom !== recipeHash(project)`. The harness fixture (`lib/fresh.mjs` makeProject) hand-edits the arrangement (`edited = true`) and changes media and render settings, so the hash no longer matches and the banner is correct. The check now records `bannerEditedFixture` (true), clicks Rebuild, then records `bannerFresh` (false). Fresh project: no banner; edited project: banner. App code unchanged.
- F2 (Light contrast): `.ui-btn.is-selected` swaps the fill to `--state-selected` (pale tint), but primary kept `--accent-fg` text (white in Light). New rule `.documents-workspace .ui-btn-primary.is-selected` in `styles.css` uses `--text` on the tint with an accent border and weight 600. Tokens only, so every theme follows.
- F3: the check now shoots Video Quick step 2 and Documents with Tools open (Mirage + Light, 1366 and 2560). Step 2 geometry: Photos "2 sec" and GIFs "min / sec" each sit on one row (input tops equal, 395/395). Documents Tools-open shows pressed toggles (accent border, normal text) in Light.
- F4: the check builds a 1-item project (before opening the first one; makeProject needs the base project from the start state) and shoots the Quick Preview step. Not reproduced: the single photo shows with normal pillarbox bars, no white/black halves. No change.

## Evidence
- Shots: `planning/app/shots/owner-pass-*` incl. `video-quick-edited-banner`, `video-quick-step2`, `video-quick-one-item-preview`, `documents-tools-open` (read: documents-tools-open-light-1366x768, video-quick-step2-mirage-1366x768, video-quick-one-item-preview-light-1366x768; other variants not individually read).
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`: tests 113, pass 113, fail 0.
- `npm test`: tests 7262, pass 7250, fail 0, skipped 12.
- Check run output: 1366x768 and 2560x1440 both `bannerEditedFixture:true, bannerFresh:false, step2:true, onePreview:true, toolsOpen:true`, no error.

## Not done / notes
- The 1-item Preview shot still shows the stale banner because that fixture is also a hand-edited one (expected).
- Other themes (Gray, Hardware, Pink, High contrast) were not shot; the fix uses `--text` and `--state-selected` tokens.
- No review task queued (review-loop cap).
