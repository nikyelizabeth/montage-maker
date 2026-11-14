## STATE (updated 2026-11-14 by claude-opus)
Last commit: see git log, subject "FIX-vault-lease-recordingLock-test: ... (Claude)"
Done: 1 (test rewritten via backend lease API), 2 (full npm test x2: 4972 pass/0 fail/7 skip; polySynthNative stale binary fixed by build:native), 3 (commit)
Next action: none, task done.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: FIX-vault-lease-recordingLock-test
Release: 1.6.11
Lane: A
Overlap-ok: yes
Size: small
Depends: none
Owns: test/recordingLock.test.ts, test/ (other tests broken by the same change), src/main/recordingStore.ts and src/main/vault/cryptoBackend.ts only if the test shows a real wipe bug, planning/reports/
Must-not-touch: native/, release scripts

## Goal
Key-vault commit 2619c406c (cp2a 2b-3b-i: TakeWriter.pinKey uses a CryptoBackend lease) broke test/recordingLock.test.ts "writer-only lock fallback cannot pin another domain or keep its copy after close" (TypeError: copy.every is not a function â€” the test reads private `pinned` as a Buffer; it is now a KeyHandle lease). Seen in lane-b integration (planning/merge-b/FAILED-c478efc14e.md) and it will stop the 1.6.11 release (npm test runs inside release-auto).
1. Rewrite the assertion to keep the SAME security guarantee through the backend API: after abandon/close the lease is released and its key bytes are wiped (e.g. backend test hook or leaseCopy wiped on release), another domain cannot be pinned, the caller's key is untouched. Do not weaken the test.
2. Run the FULL npm test twice: 0 fail both times. Find and fix any other test broken by b2f69ba39 / 2619c406c the same way.
3. Commit. Result: done only after both full runs pass.
Note for the key-vault task (SEC-key-vault-process): every checkpoint commit must run the FULL npm test, not only typecheck.
