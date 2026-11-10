# Task (PROPOSED — not queued; manager places after reviewing HW-SCARLETT-TEST-PLAN)

Status: proposed
Model: haiku
Agents: cursor, claude
Id: HW-SCARLETT-7-owner-manual-batch
Release: process / hardware QA (proposal)
Lane: C or B (docs/checklist + coordination only)
Size: small
Depends: plan planning/reports/HW-SCARLETT-TEST-PLAN.md accepted by manager
Owns: planning/reports (owner session checklist + results), docs/hardware (note session date); no product code
Must-not-touch: product code; drivers/firmware without approval; queue promotion
Tests: none (manual); record owner checklist completion

# Goal
Single short **owner session** that batches every manual step so the owner is not interrupted repeatedly. Checklist only; measurement scripts run before/after under QUIET by sibling tasks.

## Owner checklist (one sitting)
1. **M1** Confirm QA unit is still Scarlett Solo PID 8211 (or state that a 2i2 is also available and which serial is DUT).
2. **M2** Connect physical loopback: Speakers out → Line/Inst in; set gain below clip; leave cable for automated A5/A7.
3. **M3** In Focusrite Control: change sample rate 44.1 → 48 → 96 (and higher if listed) once with engine **stopped**, once with engine **running** (agent/script records reaction in the same window).
4. **M4** USB unplug mid-playback; wait ≥5 s; replug.
5. **M5** USB unplug mid-record; replug; keep the record file for integrity check.
6. **M6** Sleep/resume once idle, once with playback.
7. **M7** Approve or reject A8 (PnP disable/enable as unplug substitute) — write yes/no for manager on HW-SCARLETT-4.
8. **M8** Disconnect loopback when overnight soaks that need it are done; restore normal monitoring.

Done when: checklist signed in planning/reports/HW-SCARLETT-OWNER-SESSION.md (create in that task) with date, serial, driver versions, and yes/no per step.

## Manager decisions already made (plan)
- Minimise owner interrupts: all manual steps in this one session.
- No driver/firmware changes in-session without separate approval.
- A8 default no until M7 yes.
