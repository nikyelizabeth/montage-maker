# Focusrite Scarlett Solo — real-device audio engine test plan

**Id:** PLAN-scarlett-real-device-test-plan  
**Date:** 2026-11-10  
**Device under test (manager 2026-11-10 02:08):** 3rd gen **Scarlett Solo** (`VID_1235` / `PID_8211`), not a 2i2. Plan for Solo (1 mic + 1 line/inst input) unless the owner later confirms a 2i2 is also available.  
**Inventory:** [docs/hardware/scarlett-2i2.md](../../docs/hardware/scarlett-2i2.md) (filename historical; content is Solo).  
**Principle (owner):** do not change the audio engine solely to improve synthetic benchmarks. If synthetic and real-device disagree, **real-device decides**. Engine changes need a real-device failure.

ASIO work is **internal opt-in only** (`MM_ASIO_SDK_DIR`, `JUCE_ASIO=1` never in release until `planning/legal/ASIO-EXECUTED`). WASAPI shared + exclusive stay supported in every build.

---

## 1. Device snapshot (from inventory)

| Field | Value | Notes |
|---|---|---|
| Reported name | Scarlett Solo USB | PnP `FriendlyName` |
| USB id | `USB\VID_1235&PID_8211\Y7WEVMF0AADBE5` | Serial `Y7WEVMF0AADBE5` |
| Driver | Focusrite Usb **4.65.5.658** (2020-06-01) | Re-check every run |
| Control software | Focusrite Control **3.6.0.1822** | External rate changes use this |
| Firmware | **from inventory — not exposed** | Read in Control UI only if owner approves; never change |
| ASIO | "Focusrite USB ASIO" `{AC4D0455-50D7-4498-B3CD-9A41D130B759}` | Internal builds only |
| Capture endpoint | "Analogue 1 + 2 (Focusrite Usb Audio)" | Solo: mic (ch1) + line/inst (ch2) as stereo pair |
| Render endpoint | "Speakers (Focusrite Usb Audio)" | Stereo out |
| WASAPI rates / periods / exclusive formats | **from inventory — not measured yet** | Filled by proposed task HW-SCARLETT-1 |
| ASIO rates / buffers | **from inventory — pending 3513** | Filled after ASIO path lands |
| Driver buffer setting | **from inventory — not read** | Do not change without approval |

**Solo channel mapping (authoritative for this plan):**

| Physical | Role in tests |
|---|---|
| Mic (XLR / Instant) | Capture L (Analogue 1) — primary input for record / monitoring |
| Line/Inst (¼″) | Capture R (Analogue 2) — second channel; loopback target when cable on OUT→Inst |
| Speakers L/R | Render — playback + loopback source |

Never assume a second mic preamp (that would be 2i2). Full-duplex = stereo out + stereo in (1+1).

---

## 2. Pass bars (proposal — manager decides)

Reuse synthetic bars; add real-device bars. Contaminated (non-QUIET) runs are **invalid**, never a verdict.

| Bar | Target | Applies |
|---|---|---|
| RT @ 128 frames | **0 overruns/h** (existing) | WASAPI + ASIO soaks |
| RT @ 64 frames | **≤ 10 misses/h**, 0 overruns (existing) | Only if device offers 64; else "untested: no 64" |
| Bit-exact loopback | **0 dropped/duplicated samples** over 1 h (known test signal) | Physical loopback cable |
| Replug recovery | Engine/app recover or clear message; open usable in **≤ 5 s** after replug | Mid-play and mid-record |
| Disconnect safety | **No crash, no hang**; recorded audio up to unplug kept | USB unplug mid-play / mid-record |
| Format | Sample-accurate blocks; **correct L/R mapping** (mic=L, line=R) | All backends |
| Reported vs measured latency | Record both; no hard fail until manager sets tolerance | Loopback runs |

**Principle reminder:** failing a synthetic timer-stand-in soak while the real Solo callback path passes is **not** an engine bug. Real-device failure is required to justify engine changes.

---

## 3. QUIET coordination (every measurement)

Mandatory sequence for every timed/soak/latency/format probe on this device:

1. Create `planning/QUIET` (text marker; reason + ISO time + agent/task id).
2. Wait until `planning/LANE-B-IDLE` exists (and Lane C is not running builds — Lane C is docs-only; still check process list).
3. **Pre-check** (record in the run log / benchmarks row):
   - Process list: no `node`/`npm` test or build, no agent CLI (`claude`/`cursor-agent`/`codex`), no `ffmpeg` encode, no `msbuild`/`cmake` build of native, no other `mm-*` soak.
   - `nvidia-smi`: GPU util **below 15 %** (proposal; manager may tighten) and no encode session.
4. Run the measurement.
5. **During-check** at start, midpoint (soaks), and end: same process list + GPU util. Any fail → mark run **INVALID / contaminated**; do not use as pass/fail of the engine.
6. End quiet mode: **move** `planning/QUIET` → `planning/_to_delete/` (agents cannot delete; manager if move refused). Never leave QUIET older than 60 min with no soak (manager hygiene).

Long soaks (1 h, 8 h): schedule overnight when lanes are idle; start only after pre-check PASS.

---

## 4. Automation vs manual (batch the owner)

### 4.1 Automated (unattended on the PC once cable/settings are set)

| Suite | What | Backend | Output |
|---|---|---|---|
| A1 Format probe | Enumerate WASAPI shared mix + exclusive `IsFormatSupported` at 44.1/48/88.2/96/(176.4/192 if offered) × 16/24/32-bit; device period min/default/max; buffer sizes the engine can open | WASAPI | Update inventory + matrix cells |
| A2 Rate/buffer sweep (stopped) | Open→close at each supported rate × buffer; 60 s playback + 60 s record per cell; xruns/overruns/CPU | WASAPI shared, exclusive; ASIO after 3513 | benchmarks + matrix |
| A3 Rate switch while running | Engine requests rate change mid-run where API allows; log success/fail/glitch | WASAPI; ASIO | log |
| A4 Playback / record / full-duplex | Tone out; record both channels; duplex with input monitoring path; channel-map check (impulse on L only → L only) | All | WAV + metrics |
| A5 Loopback latency + bit-exact | Known signal out→in; measure round-trip vs reported latency; 1 h bit-exact compare | All (cable must already be connected) | benchmarks |
| A6 Buffer stability | Every supported buffer (64/128/256/512/… **from inventory after A1**; until then treat as "from inventory — unknown") for ≥10 min, then 1 h at 128 and at lowest offered | All | soak rows |
| A7 Overnight soak | 1 h then 8 h: xruns, overruns, drift, CPU, record integrity (bit-exact if cable in) | Primary: WASAPI exclusive @ matrix default; ASIO when available | benchmarks |
| A8 Soft device cycle (optional) | `Disable-PnpDevice` / `Enable-PnpDevice` or `pnputil /disable-device` on Solo instance **only if** manager approves as non-destructive substitute for USB unplug | WASAPI | recovery timing |

### 4.2 Manual — **one short owner session** (minimise interrupts)

Batch into a single checklist (~20–30 min once cable is ready). Owner does **only** these; everything else is scripted.

| Step | Owner action | Then script / agent |
|---|---|---|
| M1 | Confirm Solo (PID 8211) remains the QA unit (no 2i2 swap unless stated) | Record serial |
| M2 | Connect **physical loopback**: Speakers L (or TRS out) → Line/Inst input; set gain so no clip | Start A5/A7 |
| M3 | In Focusrite Control: switch sample rate 44.1→48→96 (and higher if offered) **while engine stopped**, then once **while engine running** | Agent logs engine reaction (A3 external) |
| M4 | USB **unplug mid-playback**; wait 5 s; replug | Agent asserts no crash/hang; recovery ≤5 s or clear message |
| M5 | USB **unplug mid-record**; replug | Same + file keeps audio up to unplug |
| M6 | Sleep/resume PC once with engine idle, once with playback | Agent checks clean reopen or message |
| M7 | (Optional) Approve or reject A8 PnP disable/enable as unplug substitute | Manager decision logged |
| M8 | Disconnect loopback cable; restore normal monitor path | End session |

**Do not** ask the owner to change driver/firmware or Focusrite Control buffer/clock source without a separate approval.

---

## 5. Matrix cells (fill as evidence arrives; empty = untested)

Rates: 44.1 / 48 / 88.2 / 96 / (+176.4 / 192 if A1 shows support).  
Buffers: **from inventory after A1** (candidates 64 / 128 / 256 / 512 / …).

| Backend | Mode | Playback | Record | Full-duplex | Loopback latency | Bit-exact 1 h | Buffer sweep | Disconnect | 1 h soak | 8 h soak |
|---|---|---|---|---|---|---|---|---|---|---|
| WASAPI | Shared | 441: ok (no overruns) | 441: 100% frames, 0 lost (HW-SCARLETT-2b) | 441: 517 xruns/60 s | | | 441 only | | | |
| WASAPI | Exclusive | 2048 ok; <=1024 xruns | 2048: 100%; 132..1024: 19-86% of real time, 0 lost | 2048: 34 xruns/150 s; 132: 9661/150 s | not measured (no signal on Input 2) | | 132-2048 (see 2b report) | | | |
| ASIO | Internal build only | | | | | | | | | |

Prior art: Music Video real-device harness already opened WASAPI shared Speakers @ 48 kHz / 441 frames on this Solo (QA-reference-production-real-device); that is journey coverage, not this matrix.

---

## 6. Disconnect / reconnect expectations

| Case | Pass |
|---|---|
| Unplug mid-playback | No crash/hang; playback stops or errors cleanly; replug → open ≤5 s or clear UI/status |
| Unplug mid-record | Same + on-disk recording retains samples up to unplug (no truncated-corrupt header without recovery) |
| Driver restart / device disable-enable | Same as unplug if A8 approved |
| Sleep/resume | No zombie device handle; reopen or explicit message |

Music Video studio must surface disconnect status (existing follow-up 3462ic1 / review) — this plan’s engine bars are crash-free recovery and record integrity; UI notice is tracked separately.

---

## 7. Evidence and logging

Every valid run records:

- ISO start/end, QUIET pre/during checks (process list summary + GPU %), Lane-B-IDLE present
- Device name, VID/PID, serial, driver version, Control version (re-queried via `planning/hw.ps1 devices`)
- Backend, mode, sample rate, buffer/period frames, reported latency
- Metrics: misses, overruns, xruns, CPU avg/peak, dropped samples, measured RTT ms
- Artifact paths: WAV / logs under `%TEMP%` MM data (never stable paths)
- Verdict: PASS / FAIL / INVALID(contaminated) / untested

Append rows to the active pro-readiness / hardware benchmarks doc (builder task Owns that file). Contaminated runs get a row marked INVALID only.

---

## 8. Proposed build / harness tasks (manager schedules)

Files under `planning/replan/proposed-tasks/` (not `queue/` / `queue-b/`):

| File | Id | Depends | Role |
|---|---|---|---|
| `HW-SCARLETT-1-format-probe.md` | HW-SCARLETT-1 | inventory done | Native/WASAPI format+period probe; fill inventory gaps |
| `HW-SCARLETT-2-wasapi-automated.md` | HW-SCARLETT-2 | HW-SCARLETT-1 | Automated A2–A4 WASAPI shared+exclusive |
| `HW-SCARLETT-3-loopback-latency-bitexact.md` | HW-SCARLETT-3 | HW-SCARLETT-2; owner M2 cable | A5 latency + bit-exact (cable pre-connected) |
| `HW-SCARLETT-4-disconnect-reconnect.md` | HW-SCARLETT-4 | HW-SCARLETT-2 | M4–M6 + optional A8 (manager flag) |
| `HW-SCARLETT-5-soaks-1h-8h.md` | HW-SCARLETT-5 | HW-SCARLETT-2 | Overnight A6/A7 QUIET soaks |
| `HW-SCARLETT-6-asio-matrix.md` | HW-SCARLETT-6 | **3513** (ASIO device path) + HW-SCARLETT-1 | Repeat matrix on internal ASIO build |
| `HW-SCARLETT-7-owner-manual-batch.md` | HW-SCARLETT-7 | plan accepted | Single owner session checklist M1–M8 |

Manager places these into the appropriate lane/version when harness capacity and 3513 allow. Lane C does not implement them.

---

## 9. Codex / planner decisions (safe defaults)

1. **QA device = Solo PID 8211** until the owner names a 2i2 unit; no purchase; no second interface required for this plan.
2. **PnP disable/enable (A8)** is proposed as an automated unplug substitute but **flagged for manager approval** before any task enables it; default = manual USB only.
3. GPU util threshold **15 %** for QUIET pre/during checks — proposal.
4. Bit-exact uses a deterministic engine-generated signal (not mic noise); loopback on Line/Inst avoids mic preamp colouring where possible.
5. ASIO cells stay empty / "blocked on 3513" until the internal ASIO path exists; never publish ASIO builds.
