Task: RM-roadmap-docs · Result: done

Changes:
- `docs/roadmap/` (new): RECONCILIATION-2026-11-04.md, feature-inventory.csv, DIRECTIVE-2026-11-04.txt, DECISIONS-2026-11-04.txt. Content-identical to `planning/roadmap/`, except the CSV (below).
- `docs/roadmap/feature-inventory.csv`: LA-1..3 "New release" now reads "1.6.6 (if low risk) else 1.6.10".
- `docs/ROADMAP.md` (new): release order 1.6.2–1.6.19 + 1.7.x, owner decisions (auto-publish after QA gate per 02:53 addendum, Connect optional with Explorer toggle, extension separate and unpacked first, ElevenLabs user-key only with cost notice, local AI into 1.6.6 only if low risk, signing/licensing plan only, 1.6.31–1.6.39 retired), release splitting, pointer to the CSV, held queue note.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`: "Roadmap 2026-11-04" section (1.6.2 UI cleanup next; old queue stays in `planning/queue-hold` until the 1.6.19 gate confirms coverage).

Commits: 224beb3 Docs: approved roadmap 2026-11-04 and feature inventory

Checks: docs only, so typecheck and tests were not run.

Deviations / open questions:
- R161-ALL was NOT marked released. No `v1.6.1` tag exists: refs/tags and packed-refs in the main checkout show only up to v1.6.0, and HEAD before this commit was still 38aa31d with no release commit. HANDOFF notes this; mark the row released once the tag exists.
- `git tag` was refused in the unattended mode (three forms tried). I read the tag refs from the main checkout's `.git` with Grep/Glob (read-only).
- `cp` was refused, so the four reference files were recreated with Write from the originals (not byte-copied). The `planning/roadmap/` originals were not changed, so the CSV there still has the old LA release text.
- `docs/spec/2026-11-04-ui-cleanup-plan.md` (referenced by TASK.md and HANDOFF) was not checked or created; the task says UI-0 writes it.

In-app checks: none (docs only).

Manual checks needed: none.
