# Task (PROPOSED — not queued; manager places after reviewing HW-SCARLETT-TEST-PLAN)

Status: proposed
Model: sonnet
Agents: claude, cursor
Id: HW-SCARLETT-3-loopback-latency-bitexact
Release: process / hardware QA (proposal)
Lane: B
Size: large
Depends: HW-SCARLETT-2-wasapi-automated; owner completed plan step M2 (physical loopback Speakers → Line/Inst)
Owns: native soak/loopback harness, docs/benchmarks, docs/hardware/QA-MATRIX.md (latency + bit-exact cells), planning/reports
Must-not-touch: drivers/firmware; inventing pass without cable; engine retune for synthetic-only wins
Tests: hw.ps1 soak/loopback; QUIET checks; bit-exact compare tool output quoted

# Goal
With the owner’s loopback cable already connected (OUT → Line/Inst), measure round-trip latency vs engine-reported latency and run a **1 h bit-exact** capture of a deterministic test signal (0 dropped/duplicated samples). WASAPI shared + exclusive at the plan’s primary cell; ASIO deferred to HW-SCARLETT-6.

## Checkpoints
1. Confirm cable path (capture R / Analogue 2 carries the loop; mic idle or muted). QUIET pre-check PASS. Done when: short 10 s capture shows signal on expected channel only.
2. Latency: N impulses; measured RTT ms vs reported; record both (tolerance TBD by manager). Done when: benchmarks row has both numbers.
3. 1 h bit-exact loopback at primary cell. Done when: 0 drops/dupes **or** FAIL with counts; never claim PASS on contaminated run.
4. Optional second cell (lowest buffer offered). Done when: row or "skipped".
5. End QUIET; report.

## Manager decisions already made (plan)
- Pass bar proposal: 0 dropped samples in bit-exact loopback over 1 h.
- Cable connect is owner-only (batched in HW-SCARLETT-7); this task assumes M2 done.
- Real-device bit-exact failure can justify engine work; synthetic disagreement alone cannot.
