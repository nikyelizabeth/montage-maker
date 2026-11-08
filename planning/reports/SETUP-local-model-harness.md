# SETUP-local-model-harness

Agent: Codex
Result: done

Journey status: product journeys unchanged. The isolated HELP-D4 documentation benchmark completed with one bounded tutorial addition; no product files or commits were changed in lane-b.

## Changes

- Installed the authorized free Aider tooling with `python -m pip install aider-install`, then `aider-install`. No account, purchase or model download. Existing Ollama models were reused.
- Created `planning/local-agent.ps1`, ASCII and Windows PowerShell 5.1 compatible. It reads the current folder's full CODEX-TASK-B.md, extracts Lane B rules, adds the runner Prompt, resolves Owns to file arguments, creates explicitly named missing files, and invokes Aider with the requested local model and whole edit format.
- Disables automatic commits, gitignore edits, automatic shell suggestions/lint/test, analytics, update checks, release-note prompts and repository map. A temporary Aider ignore whitelist prevents automatic inclusion of other repository files mentioned in task prose. Main and weak models both use the same Ollama model. No cloud fallback is configured.
- Validates a ready Lane B task, safe relative paths, Must-not-touch exclusions, a clean initial tree and lane-b branch. After inference runs the real `npm run typecheck`, checks changed tracked/untracked paths (rename detection disabled to inspect both sides), and commits explicit changed paths only. Blocks on Aider/typecheck failure, outside edits or no output, preserving all changes. Checks task/branch identity again before commit. Writes report/log and marks successful task done.
- No runner/configuration files, queue files, product source, tests, dependency manifests or existing help pages were changed. `planning/` is ignored: no product commit was created, and the script/report remain in shared planning as requested.

## Installation: exact commands and observed output

Initial commands:

```text
python --version
Python 3.9.13
pipx --version
pipx : The term 'pipx' is not recognized ...
uv --version
uv : The term 'uv' is not recognized ...
aider --version
aider : The term 'aider' is not recognized ...
```

Installation:

```text
python -m pip install aider-install
Successfully installed aider-install-0.2.0 uv-0.13.7
WARNING: You are using pip version 22.0.4; however, version 26.0.1 is available.

aider-install
Installed 110 packages in 1.50s
 + aider-chat==0.86.2
Installed 1 executable: aider
Updated PATH to include executable directory C:\Users\nickh\.local\bin
Restart your shell to apply changes

& "$env:USERPROFILE/.local/bin/aider.exe" --version
aider 0.86.2

uv --version
uv 0.13.7 (316c827e0 2026-11-03 x86_64-pc-windows-msvc)
```

Aider's isolated environment uses downloaded CPython 3.12.16. This agent process retained its old PATH: bare `aider --version` still failed after installation, while the absolute executable succeeded. The wrapper falls back to `%USERPROFILE%\.local\bin\aider.exe`, so the runner need not restart to work.

Install/provider references consulted: https://aider.chat/docs/install.html and https://aider.chat/docs/llms/ollama.html.

## Benchmark: scratch HELP-D4 copy

Temporary repository:

```text
C:\Users\nickh\AppData\Local\Temp\mm-local-agent-bench-381c5dfcf32b4069bc74721eaf3721ce
```

Created from `git archive HEAD` of lane-b (`3d96a29`), extracted to the temporary folder, with a junction to this worktree's node_modules and its own Git repository/branch lane-b. `planning/` here is a real temporary directory, NOT the shared planning junction. Queue-b was never changed. The completed HELP-D4 page and its report were the basis for a scratch task restricted to docs/help/browser/workspace.md: insert a three-step first-session tutorial while preserving all existing sections and limitations. This measures a small documentation edit, not full HELP-D4 regeneration or source research.

Final command, run with the temporary repository as current folder:

```text
powershell -NoProfile -ExecutionPolicy Bypass -File planning/local-agent.ps1 -Model qwen2.5-coder-32k:latest -Prompt 'Scratch HELP-D4 benchmark; write the requested tutorial. Use whole-file replacement format: output the filename followed by one fenced block containing the COMPLETE file, not a diff.'
```

Observed output (excerpt):

```text
Aider v0.86.2
Model: ollama_chat/qwen2.5-coder-32k:latest with whole edit format
Git repo: .git with 1 files
Repo-map: disabled
Added docs\help\browser\workspace.md to the chat.
Tokens: 3.1k sent, 1.9k received.
Applied edit to docs/help/browser/workspace.md
Summarization failed for model ollama_chat/qwen2.5-coder-32k:latest: cannot schedule new futures after shutdown
summarizer unexpectedly failed for all models

> montage-maker@1.6.6 typecheck
> tsc --noEmit
```

Exit 0. Nonfatal summarizer shutdown warnings occurred after the edit; file, commit, task status and report were checked separately.

Wrapper report:

```text
Task: HELP-D4-local-benchmark
Agent: Qwen
Result: done
Reason: Aider completed; typecheck passed; all changed paths were inside Owns.
Commit: ce69dcf06fd7b14f91af5ac7dc24cd8d8a1106be
Wall seconds: 74.94
Changes:
docs/help/browser/workspace.md
```

Verification commands: `git diff HEAD~1 HEAD --stat`, `git diff HEAD~1 HEAD -- docs/help/browser/workspace.md`, `git log -1 --oneline`, `git status --porcelain`, and reading the temporary task/report/log.

```text
 docs/help/browser/workspace.md | 6 ++++++
 1 file changed, 6 insertions(+)
ce69dcf HELP-D4-local-benchmark: local model task (Qwen)
Status: done
```

Temporary git status was empty. Quality review: the inserted tutorial correctly says open Browser, enter an address and bookmark via the star. All original sections, limitations, privacy language and pending screenshot statement remain unchanged; no removed lines or invented feature. Although the model replied with a fenced diff despite whole format, Aider successfully applied the six-line insertion to the complete file. Unicode stars remained valid UTF-8. This is evidence for this small edit only. Llama was not benchmarked.

The scratch commit is ONLY in the disposable repository. No restore/clean was needed in lane-b. Temporary files retained as evidence: the archived source copy, its independent .git, node_modules junction, planning/local-agent.ps1, planning/AGENT-PROMPT.md, planning/CODEX-TASK-B.md, planning/CODEX-LOG-B.md, planning/reports/HELP-D4-local-benchmark.md, and the guard fixtures/results described below. No temporary copy is integrated into the product.

## Failures found and corrected during validation

1. A helper named Git initially resolved its inner `git` call back to itself: `Blocked: The script failed due to call depth overflow.` Fixed by invoking git.exe explicitly. No model edit or commit.
2. Windows PowerShell 5.1 stripped embedded quotes in `--message`, interpreting prose as extra filenames. Stopped that scratch run and deleted exactly the two empty scratch files it created: `browsing` and `session tutorial immediately below the introduction, before Use`. Changed to UTF-8 `--message-file` and added a temporary Aider ignore whitelist. This is a deliberate deviation from inline --message to preserve the full task text literally.
3. A subsequent run reached Qwen but Aider crashed printing the Unicode star: `UnicodeEncodeError: 'charmap' codec can't encode character '\u2606' in position 50: character maps to <undefined>`. Wrapper recorded `Result: blocked`, `aider exited 1`, 56.51 seconds, typecheck passed, no changes/commit. Fixed by setting PYTHONUTF8=1, PYTHONIOENCODING=utf-8 and console/pipeline UTF-8 encoding.
4. Guard tests caught benign Git CRLF stderr being treated as a terminating PowerShell error. Git helper now uses Continue locally and keeps stderr separate from filename stdout; actual nonzero exit remains fatal.

## Checks and separate read-only review

Reviewed the final wrapper separately for path scope, native argument handling, dirty/staged work preservation, task identity, branch, nonzero exit handling and reporting. The findings above were corrected before the successful benchmark. No architecture or product security policy changed; no sub-agent was used.

Created a disposable nested fixture with a deterministic compiled fake aider.exe and a minimal npm typecheck command. This exercises wrapper control flow without attributing stub behavior to Qwen. Executed with Windows PowerShell 5.1:

```text
powershell -NoProfile -ExecutionPolicy Bypass -File planning/guard-tests.ps1
PASS success (exit 0; commit/status/report verified)
PASS dirty-start (exit 1; commit/status/report verified)
PASS type-fail (exit 1; commit/status/report verified)
PASS outside (exit 1; commit/status/report verified)
PASS rename (exit 1; commit/status/report verified)
PASS noop (exit 1; commit/status/report verified)
```

Exit 0. Success verified a new commit/done status/done report. Every failure verified unchanged HEAD, ready status and blocked report. Dirty/outside/deletion tests verified changes were preserved. The rename case deletes an unowned tracked source while editing an owned target, ensuring both sides are inspected. Guard source and per-case reports are under temporary `planning/guard-tests.ps1`, `planning/guard-fixture/` and `planning/guard-<case>.md`.

Lane-b final checks:

```text
PowerShell parser: PASS
ASCII: PASS

> montage-maker@1.6.6 typecheck
> tsc --noEmit

> montage-maker@1.6.6 docs:map:check
> node scripts/docs-map.mjs --check

docs/MAP.md is current.
```

Each command passed (exit 0); `git status --short` empty. No full build/test suite or app checks: this task changed ignored planning tooling only. No app screenshot is applicable.

## Manager configuration (not edited here)

Use the lane B worktree as the working directory:

```text
powershell -NoProfile -ExecutionPolicy Bypass -File planning/local-agent.ps1 -Model qwen2.5-coder-32k:latest -Prompt "{PROMPT}"
powershell -NoProfile -ExecutionPolicy Bypass -File planning/local-agent.ps1 -Model llama3.1-8b-32k:latest -Prompt "{PROMPT}"
```

Commit suffix is (Qwen) for qwen models, (Ollama) otherwise. agents.json remains untouched; manager enables agents after reading this report.

Limits: this wrapper implements the requested typecheck-only automatic gate; it does not execute arbitrary Tests headers, perform semantic review or capture app screenshots. Assign only tasks whose required checks fit that gate, or extend validation before enabling broader tasks. Explicit file arguments/ignore whitelist and post-run checks are not an OS filesystem sandbox. An unexpected model edit is preserved and blocks committing; ignored files are outside normal Git status visibility. Ignored-only Owns changes cannot produce a normal Git commit and block as no reviewable changes. Broader model reliability, Llama output quality and app journeys are untested; the single Qwen sample does not establish them.

Commits: none in lane-b. Temporary benchmark SHA above is evidence only.
Follow-ups: manager review/enablement; no owner action required for this completed task.
