# FIX-browser-bar-panels-lock-previews
Agent: claude-opus
Result: done

Journey status: Browser journey passes end to end in the built app (browse → Media box with 3/3 real previews → lock → unlock card → unlock via keypad → tab back). No regression.

Full report: planning/reports/FIX-browser-bar-panels-lock-previews.md
- CP1–CP3 (5d641e4f, e86a9820, 274dd1f7): preview root cause fixed (gen bump dropped thumbnails), bookmarks bar root cause fixed (barVisible needed bar bookmarks), Home/Media/Bookmarks/History/Lock toolbar buttons, separate boxes, settings moved to Security › Browser, unlock card when locked.
- CP4 (this commit): readable Media count badge; the full "history saved as plain text" warning restored (CP3 had shortened it; R5 test caught it); help page + 5 images; harness check fix-browser-boxes-shot.mjs; browser 1366 baselines refreshed (only those).
- npm test 2984 tests, 2983 pass, 0 fail, 1 skipped; typecheck clean; build ok; qa:ui 1366x768@100 PASS 202/0 after the update (non-Browser stale rows restored, left to 3451yz).
- Follow-ups: 3451yib-REVIEW-browser-lock (queued), 3451yi1 UIREVIEW (already queued).
