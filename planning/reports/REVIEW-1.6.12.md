# REVIEW-1.6.12
Agent: claude
Result: done

## Scope and honesty
About 100 commits carry the `1.6.12` tag since the prior release. I reviewed the **new trust boundaries first** (IPC, child processes, protocol validation, protected-project gates, plugin host) by reading the code and diffs. I did not read every commit, and I ran no tests or builds (the task is review-only and Must-not-touch src/native). Areas NOT covered are listed at the end.

## Findings (security first)
No critical or high findings in the reviewed areas.

| # | Sev | Area | Finding |
|---|-----|------|---------|
| 1 | medium | automation allow-list | The 1.6.12 commits add ids to `docs/automation/exposed-commands.json` (`music.mixAb` in 2369fc0bf is flagged "manager confirm"; `music.meterOptions` and `music.masteringScopes` in 899131c32 are display-only). CURRENT-RULES section 9 requires these additions to be stated and security-reviewed. QA/manager should confirm `music.mixAb` (it changes mix state through automation; it is covered by undo/audit). |
| 2 | low | hardware insert ping | `audio:pingHardwareInsert` (audioIpc.ts:662) plays a 64-sample impulse on user-chosen outputs. Integer and range checks are in place (main re-checks the renderer's numbers), it refuses while a take is open and while the device is busy, and the result is only returned, never stored. Remaining risk is a loud impulse into real outboard gear; the real Scarlett ping is documented as untested. Suggest the help page warns to lower the monitor level before pinging. |
| 3 | low | data disc burn | `disc:data:burn` checks the protected-project gate only at the start. There is no modal dialog after that, so the window is small; the check is still cheap to repeat just before the burn starts. The ISO path correctly re-checks after the save dialog. |
| 4 | low | record tap (protocol 39) | A take of an internal source (bus/master) can contain mixed protected material. Takes go through RecordingStore (encryption-aware, 72 references), but I did not trace the tap path to confirm that a take of a protected project's mix is sealed. Please confirm with a test before QA (`resamplingRecord` has no protected-project case that I saw). |

## Checked and fine
- **Data disc IPC** (burnDataDiscIpcCore.ts): the window only gets opaque UUID tokens (max 500, FIFO eviction); dialogs run in main; labels truncated to 64 characters; recorderId at most 512; one burn at a time; cancel only before writing; protected project refused (and re-checked after the save dialog); ISO CreateNew with an exists check, so an existing file is never replaced.
- **IMAPI2 runner** (burnAudioCd.ts, burnDataDisc.ts): the plan (label, recorderId, file list) goes to the PowerShell child as a JSON file via `-File ... -PlanPath`. No command-string interpolation, so no injection through label or recorder id. Links skipped, changed files refused, blank media only, never erases or appends.
- **Audio CD IPC** refuses while a protected project is active (3 sites in burnAudioCdIpc.ts).
- **Protocol 39 validation** (`engineReqRecConfigure`): unknown fields rejected, id length-bounded (128), `@master` rejected, `silence` only on the master source, field-level `requiredVersion` gate so an older service is not sent a config it would misread. Status validation bounds `tapLatency` and `source`.
- **Hardware insert ping**: see finding 2; integers only, range-checked twice.
- **Plugin editor focus change** (6ede2a0a1): `visibilityChanged` is a no-op for every editor; the explicit user Show still activates. No security impact, and it has a native test.

## Second pass (RT native code and mix-template store; read-only, no tests run)
No critical/high; one new low note.
- **Record taps** (RtEngine.h, 45728fe65): tap buffers (`recOut`, `recAccL/R`) are allocated once on the control thread (`ensureRecordTaps`) and published with a release store on `recReady`; the audio thread reads only after an acquire load, and never frees or resizes them. Per-block work is memset/memcpy/loops over `n <= kMaxBlock`, with `recOff + n` bounded by the block size. No locks, no allocation, no IPC on the audio thread. The tap only copies, so the main mix is unchanged. Lost sources clear their flags before a swap (`dropLostRecordTaps`), so a new slot tenant is never recorded or silenced in the old source's place.
- **Hardware insert** (Dsp.h `HwIo`, `hwClaim`): one writer per device output per chunk through an atomic claim (CAS on the chunk id), so two inserts can't write one send at once; the staging memset happens only for the winner; lock-free; no device = delayed pass-through with a bounded ring. OK.
- **Mix-template store** (mixerSnapshotTemplateStore.ts): sealed `.enc` when the profile is encrypted, plaintext copy removed, atomic write, size cap before read, damaged files renamed aside (plaintext sealed first), locked = refused, protected templates refused in an unencrypted profile (defence in depth in the store and the IPC). The IPC defaults to protected unless the window says otherwise, which fails safe. OK.
- Low (5): `setRecordTaps` sets `recTap` (release) and `recSilence` (relaxed) per slot as separate stores, so a block can see the tap before the silence flag. Effect is one block of un-silenced master print at take start; benign, and the take starts after the arm. Optional: store silence first, or use release on both.
- Still unverified: I did not run rt_test/rec_test; the commit messages' "no allocation" results are taken from them, not reproduced.

## Not reviewed (carry to QA-1.6.12 / a follow-up REVIEW)
Surround panner and Master format, multiband, de-esser, sidechain routing, VCA/macros, modulation, snapshots and mix templates (sealed-store path only skimmed through its commit message), CD/DDP mastering, multichannel/stem export, monitor speakers, CLAP host commits (R12a-G3-CLAP*), strip-core / formats, and the rest of the native RT code beyond the record taps and hardware insert (covered in the second pass above). The commit messages report rt_test/rec_test with no-allocation checks, but I did not verify them.

## Follow-ups
Checkpoint 2 (critical/high fixed or queued) is satisfied: none found. The remaining coverage is in the "Not reviewed" list; a second review pass should take the RT native code and the mix-template store. Findings 2-4 are small and can be one combined fix task or go to queue-hold.

Manager: delete — none.
