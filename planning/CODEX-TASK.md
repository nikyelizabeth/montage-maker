## STATE (updated 2026-11-10T16:30 by claude-opus)
Last commit: (this commit) report + follow-ups (cp1 8d09b349, cp2 56582b15, cp3 6acc5805)
Result: partial -> remainder queued: queue/3530a (service + UI + in-app check), 3530a1 (UIREVIEW), 3530b (LPAC plugin load), 3530c (instruments + MIDI). Report: planning/reports/DAW-E3.md. Original text: planning/roadmap/tasks/DAW-E3-original.md.
Done: E3a-cp1 busNegotiation.ts (10/10); E3a-cp2 PluginHandoff.h (ALL PASSED); E3a-cp3 src/PluginHost.cpp (mm-plugin-host.exe, packaged), src/PluginHostSupervisor.h (HostedSlot, RestartGuard), test-only MirageStubGain VST3, test/native/pluginHostNative.test.ts ALL PASSED (trusted containment: real-time exact, kill -> dry, restart, stays bypassed until re-enabled; lockstep bit-exact; 5.1 refused; missing plugin).
KNOWN LIMIT: under LPAC (sandboxed) the plugin module does not load (Win32 error 5, UI limits on/off, static/dynamic CRT); test requires a clean reported refusal. Needs a follow-up (pair with 3520b).
Split (recorded at execution, per Sizing): E3a = effects, bus negotiation, host process, shared-memory handoff, crash bypass; E3b = instruments + MIDI (handoff already carries MIDI + instrument dry=silence).
Next action: none in this task (Status done); next work is queue/3530a.
Output: 8d09b349 56582b15 6acc5805 + report commit
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: DAW-E3

## Goal
Host VST3 instruments and effects in the plugin-host process (DAW-E1 design), process audio through the track chain with bounded latency, and negotiate channel layouts without silently dropping channels. Built on the C8 insert chain (1.6.6) and the 1.6.7 MIDI path.

## Scope
- Plugin-host child process (native, JUCE VST3 hosting classes, VST3 SDK MIT notice included). Loads plugins only from the scanner's validated, non-quarantined list (DAW-E2).
- Audio blocks exchanged with the audio service through the shared-memory handoff from DAW-E1. Missing host block = bypass for that block, underrun counted and reported.
- Instrument tracks: MIDI events arrive from the service with sample offsets; the instrument renders into the track.
- Effect inserts: plugin takes the place of a built-in insert in the chain, same bypass / dry-wet controls as C8.
- Bus negotiation (IMM-PLUG, SCALE multichannel I/O): offer the track's layout from DAW-C1; if the plugin does not accept it, try the layouts the plugin accepts (stereo, mono, other supported); tell the user which layout was used; never silently drop channels. If no accepted layout can carry the channels, refuse the insert with a message.
- Host crash: restart the host, bypass the affected plugin slots, show a notice; the audio service and all other tracks keep running.
- Recording and export are not blocked by plugin failures; an export that includes a bypassed plugin states that in the report.

- Forward compatibility (ADDENDUM-AUDIO-ENGINE-2026-11-07 AE-1): the host manager takes the number of plugin-host processes and the plugin-to-host assignment as parameters (default: one shared host). Do not hard-code a single host; 3566-DAW-E6b adds Grouped/Individual modes on top.

## Acceptance criteria (from the addendum, copied)
- "Prioritize reliable VST3 instrument/effect hosting."
- Section 7: "Host representative supported VST3 instruments and effects, restore their state, survive plugin scan failure, handle missing plugins without corrupting a project."
- Immersive addendum: "VST3 bus/channel-layout negotiation: offer the track layout, fall back to layouts the plugin accepts, tell the user, never silently drop channels."
- Scale addendum: "VST3 bus arrangements beyond stereo (multichannel plugin I/O)."
- Architecture: plugin hosting never runs on the audio callback thread.

## Tests
- Headless, null device: bus negotiation table tests (track 5.1 with stereo-only plugin => stereo fallback reported; 7.1 with 5.1-capable plugin => 5.1 reported; no accepted layout => insert refused, no channel dropped).
- Fixture: a stub effect with known gain; offline render equals expected samples.
- Crash injection: host killed mid-block => audio service keeps running, plugin bypassed, notice raised, restart succeeds.
- Test-only hooks only; no test code path in release builds.
- Run the test files touched plus `npm run typecheck`.

## In-app checks
One check on the test instance: insert the stub effect on a track, play, confirm the bypass notice after a forced host kill. Screenshot. Representative real plugins (owner-supplied): the user checks on hardware (see "Manual checks needed" in the report).

## Security notes
Host receives only the plugin path from the validated list; no Library keys; no other-profile file paths; messages validated in both directions; the host runs with user rights.

## Depends on
DAW-E1 (3510), DAW-E2 (3520), DAW-C1 (3310), DAW-C8 (3370), DAW-D MIDI routing from 1.6.7 (if not delivered, stop and report: instrument tracks cannot be done).

## Sizing
Probably larger than 1-3 hours. If it is, split at execution time into E3a (effects, bus negotiation) and E3b (instruments, MIDI) and record the split in the report; do not renumber other PLAN files.

## Rules
- Read CLAUDE.md first; docs win on conflicts. Never touch the stable 1.2.0 checkout or real user data.
- Track B: add a short "Readiness check" to the report.
- Commit rule: when the task is done, commit your work on develop with a message in the style of git log ("1.6.10 plugins: DAW-E3 ..."), after the relevant tests pass. Never leave finished work uncommitted.

Review hardening (owner 2026-11-06): hosting and scanning run inside the RH-2 boundary from 3519 (scanner too: scanning untrusted binaries is itself sandboxed).
