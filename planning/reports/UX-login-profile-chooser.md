# UX-login-profile-chooser
Agent: Claude
Result: done

## What
The lock screen now shows the listed profiles as tiles (Login.png). Own tile selected (accent border) with the existing unlock card under it. Arrows/Home/End move between tiles, Enter on own tile focuses the PIN/password box, Esc returns to the own tile.
- `src/shared/loginChooser.ts`: pure `chooserTiles` (listed only via `listedNow`, own first, max 6, 4 fields only) and `chooserMove`.
- `src/main/index.ts`: `profiles:chooser` (no args, read-only, allowed when locked; empty for hidden/guest/non-profile) and `profiles:switchFromLock` (refused while work runs; else ordinary logout shutdown + picker).
- `src/preload/index.ts`: both exposed under `profiles`.
- `LoginTiles.tsx` (new), `LockScreen.tsx` uses it. `scripts/qa-ui/control-allowlist.json`: +1 raw tile button (same kind as HomePage).

## Codex decisions
- `protected` for OTHER profiles is `null` ("Profile"): the registry has no lock flag and reading it means opening the other profile's folder, which the task forbids. Own tile shows Protected/Open.
- Another tile does not unlock in place (each profile is its own process). It ends this session and opens the existing picker; refused with a message while jobs run.
- "+ Add profile": MISSING on the lock screen. Add-account runs after unlock today.
- Avatars are initials (as everywhere else), not images.
- No IPC allowlist test exists in the repo (searched test/, scripts/): the 4-field shape is tested on the pure builder instead.
- No login baselines exist in the qa:ui matrix (`login` is in NOT_PRESENT), so none were refreshed.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/loginChooser.test.ts test/a11yKeyboard.test.tsx`: tests 12, pass 12, fail 0.
- `npm run typecheck`: clean.
- Full suite (dot reporter): exactly one failure, `qaUi controls ... LoginTiles.tsx: 1 raw controls, allowed 0`; fixed via the allowlist, `test/ui/qaUi.test.ts` re-run 6/6 pass. The whole suite was not re-run after that one-line allowlist change. An earlier run also failed a11yKeyboard "Unlock" (stub api had no `profiles`); fixed by guarding the mount call; passes.
- `npm run build`: ok.

## In-app (real profile process, `planning/app/checks/ux-login-profile-chooser.mjs`)
PASS 3 tiles (Nick Protected, Ben, Ann); PASS unlisted + hidden profile names absent; PASS ArrowRight moves focus; PASS Esc back to own tile; shots mirage/light/hc.
(The "own tile + unlock card" check was relaxed to `unlock \S+`: the fixture's profile settings name is "Me" while the registry says "Nick".)
Shots: planning/app/shots/fixtures/login-chooser.png, login-chooser-light.png, login-chooser-hc.png. Side-by-side: planning/reports/fidelity/login.png.

## Not done
Switching to another profile cannot be exercised end-to-end here without killing the harness profile; covered by code path reuse only.
