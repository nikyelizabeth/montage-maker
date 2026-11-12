# Task (PROPOSED — not queued; manager places after reviewing HW-SCARLETT-TEST-PLAN)

Status: proposed
Model: opus
Agents: claude-opus
Id: HW-SCARLETT-6-asio-matrix
Release: 1.6.10+ (proposal; after ASIO device path)
Lane: A
Size: large
Depends: **3513** DAW-ASIO2-device-buffer-latency (or successor that opens Focusrite USB ASIO); HW-SCARLETT-1-format-probe; legal: internal ASIO only (ASIO-STATUS; no ASIO-EXECUTED publish)
Owns: native ASIO device soak path, docs/benchmarks, docs/hardware/QA-MATRIX.md (ASIO row), planning/reports
Must-not-touch: committing ASIO SDK; publishing/sharing ASIO-enabled builds; release JUCE_ASIO=0 gate; drivers/firmware
Tests: internal build with MM_ASIO_SDK_DIR; test:native; device soaks via hw.ps1; QUIET

# Goal
Repeat the real-device matrix on **Focusrite USB ASIO** (Scarlett Solo) using an **internal opt-in** build only: playback, record, full-duplex, rate/buffer sweep, loopback latency/bit-exact if cable present, disconnect recovery, 1 h soak at 128 and at lowest ASIO buffer offered. WASAPI must remain working on the same build flags path (ASIO opt-in does not remove WASAPI).

## Checkpoints
1. Confirm ASIO driver registration + internal build links ASIO; never distribute the binary. Done when: report states JUCE_ASIO internal + sha not published.
2. Enumerate ASIO rates/buffers on Solo; write inventory ASIO section. Done when: scarlett-2i2.md ASIO rows no longer “pending 3513” only.
3. Automated suite parity with HW-SCARLETT-2/3/5 cells marked ASIO. Done when: matrix ASIO columns filled or fail+metrics.
4. 64-frame ASIO soak if offered (feeds 3513a interest); else "untested: no 64". Done when: row vs ≤10 misses/h bar.
5. QUIET end; report. Engine changes only if real ASIO/WASAPI device failure — not to chase synthetic scores.

## Manager decisions already made (plan)
- ASIO parts depend on 3513; blocked until that lands.
- Never publish ASIO builds until planning/legal/ASIO-EXECUTED.
- Solo remains DUT unless owner adds 2i2.
