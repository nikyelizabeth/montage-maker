# Task (PROPOSED — not queued)

Status: proposed
Model: haiku
Agents: cursor, claude
Id: FIL-ATTRIB-1-credits-cc-by
Release: music / factory library (proposal)
Lane: A (UI/docs) or B (docs-only credits page first)
Size: small
Depends: 3489e manifest fields; any CC BY content (Salamander, Meta Oculus Audio Pack)
Owns: credits/notices UI or help page showing attribution + licence links + modification notices; wiring from pack/factory manifest
Must-not-touch: shipping CC BY content before this lands
Tests: harness or unit that credits list includes fixture BY entries; typecheck

# Goal
Ensure the app credits surface satisfies **CC BY** obligations (author, title, licence link, modifications) for any attribution-required factory or pack content. Block packaging Salamander / Oculus FX until this passes.

## Checkpoints
1. Map manifest attribution fields → credits UI/help. Done when: fixture CC BY row visible with link.
2. Include modification notices (trim/resample/FLAC). Done when: example row shows changes.
3. Gate: content:manifest-check or pack install refuses BY without credits capability flag. Done when: quoted fail then pass.
