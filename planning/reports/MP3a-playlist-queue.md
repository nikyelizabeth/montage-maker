Task: MP3a-playlist-queue · Result: done

Full report: see `planning/REPORT.md` (identical content at the time of writing).

Summary: queue panel (jump, drag and Alt+Up/Down reorder, remove, clear), Play next / Add to player queue in Library and Project Media menus, repeat all (R), shuffle (Shift+S), queue key (Q), picture slide time (default Stay; 3/5/10/30 s), auto-advance; docked and detached players share one path; detached window syncs through `player:sync` (reorder/remove only) and `player:enqueue` (editor only). Commit e9c3305. Typecheck clean; full npm test 1772 tests, 0 fail; in-app check 11/11 pass. Not scripted: lock with a protected item queued; mouse drag reorder; end-of-video advance with real clips.
