# Task

Status: queued
Model: opus
Agents: claude-opus
Id: HOLD-CE-credits-roll-polish
Release: 1.6.17
Lane: A
Size: small
Depends: FIX-CE-credits-roll-review merged to develop
Owns: src/renderer (CreditsEditor + its inspector group, command availability for clip.insertGenerator credits, Media menu generator entries), planning/app/checks/ce-credits.mjs, planning/app/shots/ce-credits-*, docs/help/video/credits-roll.md, docs/help/video/images/ce-credits-*, planning/reports/HOLD-CE-credits-roll-polish.md
Must-not-touch: native/, project format/migrations, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Remaining items from planning/reports/UIREVIEW-FIX-CE-credits-roll-review.md (FAIL after the one allowed fix round; held under the review-loop cap). The manager re-queues this when appropriate.

## Checkpoints
1. Ctrl K "Insert credits roll" is enabled in the Video studio with a project and timeline open. Find out why it shows "Not available right now" (the harness or the real availability rule) and fix the real cause. Done when: the harness Ctrl K shot shows it enabled and inserting from Ctrl K adds a "Credits roll" clip.
2. The Media menu shows the generator entries (at least Insert credits roll), using the same command registry entry. Done when: the Media menu shot shows the entry with no other overlay open.
3. CreditsEditor at 1366x768: no horizontal scrollbar in Properties, and the timing (roll/crawl, duration/speed) and column controls are reachable. Done when: one shot shows the Credits group header plus the timing and column controls, and the harness asserts `scrollWidth <= clientWidth` on the inspector body.
4. Ctrl K ranking: "Credits" ranks Insert credits roll first. Done when: shot + assertion that it is the highlighted result.
5. Help images docs/help/video/images/ce-credits-*.png exist on develop and are referenced by credits-roll.md.
Tests: npm run typecheck; test/credits.test.ts; harness check ce-credits.mjs at 1366x768 (Mirage/Light/HC).

## Manager decisions
- Decided by reviewer: no further UIREVIEW round is queued automatically (review-loop cap). The manager decides whether it needs one.
- Keep the honest "Not available right now" text whenever the command really cannot run. Fix the availability rule; never hide the entry to dodge it.
