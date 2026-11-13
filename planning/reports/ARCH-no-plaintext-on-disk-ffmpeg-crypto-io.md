# ARCH-no-plaintext-on-disk-ffmpeg-crypto-io
Agent: Claude
Result: partial (design and measured spike done; the custom `mmenc:` protocol was designed but not measured, the review agents were not run)

## What
- Design: `planning/design/NO-PLAINTEXT-ON-DISK.md` (input/output, ephemeral scratch table, secrets-as-bytes audit, hibernation, vault process and anti-dump, threat model, risks, 9 build tasks).
- Spike (throwaway): `planning/spikes/crypto-io/crypto-io.spike.test.ts`, run 3 times; real output in the design doc section 2.
- Build tasks: `planning/queue/3600s3a` ... `3600s3i` (all Release 1.6.11, `Status: queued`).
- Product code and docs/SECURITY.md untouched (SECURITY.md is edited by the build tasks, as the task says "after the build").

## Key findings (measured)
1. Loopback HTTP Range decrypt-on-the-fly costs the same as today's temp-copy path (1080p ~1.0-1.2 s vs 1.1-1.5 s; 4K 3.3-3.8 s vs 3.5 s) and decrypts 3-10x less for a late seek.
2. Pipes fail on moov-at-end MP4 (very common), so they are only a fallback.
3. Wiping the area key does not stop an open `EncryptedReader` (it kept serving the whole file): locks must close readers.
4. FFmpeg exits 0 after a truncated HTTP read, so the runner must fail revoked jobs itself.
5. Encrypted output through `ChunkedWriter` from a fragmented MP4 pipe works and reads back cleanly (12.7 MB in 176 ms, 51 MB in 555 ms).

## Not done / deviations
- `mmenc:` protocol (needs an FFmpeg rebuild) not measured; queued as 3600s3h.
- No senior-engineer review yet; it is step 1 of 3600s3f (new process kind needs manager gate).
- Hibernate behaviour not exercised on real hardware; planned as an opt-in owner-attended test.
- Spike numbers are one-to-three runs on a loaded dev PC with synthetic clips; indicative only.
- Spike run-hygiene: a Windows rename failed while a reader still held the file; fixed in the spike (not a product issue).
- Tests/typecheck: not run (no product change). Spike output quoted in the design.

Manager: delete (optional): `%TEMP%\mm-crypto-io-spike` (agents cannot delete; it holds only synthetic clips).
