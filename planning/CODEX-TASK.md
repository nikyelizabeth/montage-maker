## STATE (updated 2026-11-10T14:50 by claude-opus)
Last commit: (this) 1.6.10 plugins: DAW-E4 cp1 plugin slots + opaque state blobs in the music section, per-slot corrupt/missing/version-differs, relink, per-profile presets
Done: cp1 (pure model + setPluginSlots command + presets store + tests 11/11 + spec section 10 "As built")
Next action: full npm test + build, report, follow-up 3540a (host get/set-state channel + slot UI + in-app check, after 3530a), log, Status done
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-E4

## Goal
Save and restore plugin state inside the music project, and recover projects whose plugins are missing, without corrupting or dropping anything. This touches the project format, so it is sonnet.

## Scope
- Plugin state stored as an opaque, versioned blob in the optional music section of the project (SH1b / B5 model). Unknown fields and blobs preserved byte for byte.
- Restore on load: the host (DAW-E3) receives the blob and the plugin id; state failure marks that slot "state not restored" and keeps the blob.
- Missing plugin: the project keeps the plugin reference and blob; the slot shows "missing plugin", passes audio through (bypass) with a notice, and never deletes the slot. Relink: the user can point the slot at a replacement plugin found by name/vendor/id; the old blob is kept until the user chooses to discard it.
- Version and device portability: a state from a different plugin version is kept and flagged, not silently applied.
- Presets: save/load plugin presets in per-profile storage (not in the project unless the user exports with it).
- Protected projects: plugin state blobs are encrypted with the project's encryption like other protected content; no plaintext on disk.
- A corrupt blob makes that plugin slot `corrupt`, not the whole music part (same rule as the ARCH-2 sections).

## Acceptance criteria (from the addendum, copied)
- "Plugin scan ... missing-plugin recovery, version/device portability, ..."
- "Handle plugin state save/restore and project relinking."
- Section 7: "restore their state ... handle missing plugins without corrupting a project."
- Section 4: "No leaked plaintext temp media or credentials."

## Tests
- Round trip: save, reopen, state restored (fixture stub plugin with a known parameter value).
- Missing plugin: project loads, saves with the blob byte-identical, slot reports missing, no other track affected.
- Corrupt blob: that slot corrupt, rest of music section intact.
- Old project without plugin data loads and saves unchanged (migration test).
- Protected project: no plaintext blob on disk (inspect profile and temp folders in the test).
- Run the touched test files plus `npm run typecheck`.

## In-app checks
One check on the test instance: open a project with a stub plugin, remove the stub from the plugin folder, reopen: slot shows "missing plugin", project intact. Screenshot.

## Security notes
Blobs are treated as untrusted input: size caps before reading; no blob is executed by main; protected blobs encrypted.

## Depends on
DAW-E3 (3530), DAW-B5 (3260 project model), SH1b migrations.

## Rules
- Read CLAUDE.md first; docs win on conflicts. Never touch the stable 1.2.0 checkout or real user data.
- Track B: add a short "Readiness check" to the report.
- Commit rule: when the task is done, commit your work on develop with a message in the style of git log ("1.6.10 plugins: DAW-E4 ..."), after the relevant tests pass. Never leave finished work uncommitted.
