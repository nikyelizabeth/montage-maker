## STATE (updated 2026-11-13 by Claude)
Last commit: see git log (SEC-import-remove-original-limitations)
Done: cp1 (verify-then-remove, failed verify keeps original), cp3 (SECURITY.md limits 1/3), help page, dialog option + warning
Next action: follow-up 3600s3ia runs the all-themes UI check and screenshots.
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-import-remove-original-limitations
Release: 1.6.11
Lane: A
Size: small
Depends: 3600s3a, 3600s3c
Owns: Library import code path (original removal), Library UI option, docs/SECURITY.md Limitations, help page, tests
Must-not-touch: encryption formats
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 6

Goal: optional "Import and remove the original" (off by default) with the warning that removal is a normal delete; SECURITY.md Limitations stay honest after tasks a-h.

Checkpoints
1. Option verifies the encrypted copy byte for byte before removing the original (Recycle Bin or delete, user's choice). Done when: test that a failed verify keeps the original.
2. Warning text and BitLocker recommendation. Done when: UI check in all themes.
3. SECURITY.md limits 2, 3 and Limitations rewritten to what actually shipped.
