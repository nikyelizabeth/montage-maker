## STATE (updated 2026-11-17 by claude-opus)
Last commit: REVIEW-1.6.12-full report commit (this task's only commit)
Done: full review; report planning/reports/REVIEW-1.6.12-full.md; H1 -> queue/3716a3-FIX-rt-graph-reclaim-race.md; M1-M4 + L1-L12 -> queue/3716a4-FIX-REVIEW-1.6.12-full-medium-low.md
Next action: none (task done); runner picks 3716a3
Failing: none
Files in progress (uncommitted): none

# 3716a2 REVIEW-1.6.12-full: complete code + security review of 1.6.12 (Opus)

Id: REVIEW-1.6.12-full
Status: done
Model: opus
Agents: claude-opus
Release: 1.6.12
Lane: A
Size: large
Depends: REVIEW-1.6.12
Owns: planning/reports/REVIEW-1.6.12-full.md, planning/queue/ (new FIX task files only)
Must-not-touch: product code (review only; fixes go into new FIX task files), runner/release scripts, stable install
Tests: none required (review); run targeted tests only to confirm a suspected bug

# Why
REVIEW-1.6.12 (04:05) was run by Sonnet in two short passes and its report lists a large "Not reviewed" section. 1.6.12 is the
largest audio release and includes security work (sealed scratch intermediates, mix-template sealed store, key vault). Manager
rules: reviews and security reviews use Opus. This task completes the review before prep/release.

# Scope (everything in REVIEW-1.6.12's "Not reviewed" list, plus)
1. RT/native: surround panner + master format, multiband, de-esser, sidechain routing, VCA/macros, modulation, hardware inserts,
   record-on-signal, low-latency/retrospective record, disk-streaming sampler: no allocation/locks/IO on the audio thread,
   bounds/channel-count checks, denormals, sanitising of NaN/inf.
2. Security: SEC scratch intermediates (all cp's incl. cp3b): mmenc writes stay SEQUENTIAL ONLY, no sealed-chunk rewrite (AES-GCM
   nonce reuse), backward seek fails closed (EIO), MMENC2/aadOf/DomainWrap/KDF formats unchanged; mix-template/snapshot sealed
   store; key vault still dark behind MM_KEY_VAULT=1, strict mode off, no re-encryption; automation exposed-commands additions
   in 1.6.12 (labs.*, timeline.editIndex, playback.shuttle*, music.clipOffline*) are safe under token+scope.
3. Data safety: project format changes additive only (optional fields + requires-features), migrations back up first; nothing
   can delete projects/profiles/keys or lock users out; hidden profiles never shown.
4. Discs/CD/DDP: no copy-protection circumvention, real-disc tests stay opt-in (MM_REAL_DISC_TESTS=1).
5. Licensing: no GPL/AGPL code or SDK linked; no brand/trademark names in UI/help/presets.

# Done when
Report planning/reports/REVIEW-1.6.12-full.md with findings by severity. Every critical/high has a FIX task file (Status: ready,
numbered 3716a3+ so it runs before 3716c prep). Medium/low go into one combined follow-up task. Result: done.
