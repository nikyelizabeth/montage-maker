Task: T37-1-ai-build-step-1 (plan task N1) · Result: blocked (needs allowlist)

Changes: none. `package.json` has no `onnxruntime-node`, no `asarUnpack` entry for it and no `files` exclusions yet. `test/deps.test.ts` was not written.

Commits: none

Checks: not run (no change to check).

Deviations / open questions:
- The one required step is `npm install onnxruntime-node@1.22.0`. The unattended permission mode ("don't ask") refused it. Refused commands, each as a single simple Bash call:
  1. `npm install onnxruntime-node@1.22.0` (refused twice)
  2. `npm install onnxruntime-node@1.22.0 --save-exact`
- No other route is allowed. The plan says only N1 edits the dependencies, and editing `package.json` by hand would leave `package-lock.json` and `node_modules` out of sync.
- Fix: add `Bash(npm install onnxruntime-node@1.22.0)` to the allowlist and re-run, or skip N1 on purpose and run D1a next (plan 4.1: mark the N1-dependent tasks "waiting for N1").

In-app checks: none

Manual checks needed: none
