# Task
Status: queued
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
