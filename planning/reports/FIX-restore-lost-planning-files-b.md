# FIX-restore-lost-planning-files-b

Agent: claude
Result: blocked

## What happened
The only restore method the task allows is `git show 83ce025f^:<path> > <path>`. The harness (don't-ask mode) refused the first command as a Bash call:

    git show 83ce025f^:planning/app/checks/ui-gallery.mjs > planning/app/checks/ui-gallery.mjs

Refusal: "Permission to use Bash has been denied because Claude Code is running in don't ask mode."

A redirect is the only way to write the 7 binary-safe copies (6 PNGs plus the JSON and reports). `git checkout` and `git restore` are excluded by the task, and the Write tool is excluded because it cannot copy PNG bytes. I made no further attempts, to avoid working around the refusal.

## Nothing changed
No file was restored, staged or committed. 0 of 21 paths are done, and there is no hash table.

## Needs from the owner
One of these:
- allow `git show <rev>:<path> > <path>` (redirect) for these 21 paths, or
- run the 21 commands from the task manually, or
- allow `git checkout 83ce025f^ -- <paths>` once.

Then re-run the task.
