## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (UX-mixer-plugin-manager cp2b)
Done: cp1 (Mix view already done earlier); cp2a Format column, Problems filter, summary line; cp2b selected-plugin details section (real scan data)
Next action: side-by-side vs PluginsV1.png (full two-pane layout, Re-scan all vs Scan new only), then favourites/latency only with real data; see planning/reports/UX-mixer-plugin-manager.md "Not done"
Failing: none (typecheck clean; full npm test 4065 pass / 0 fail / 3 skipped)
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-mixer-plugin-manager
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: large
Depends: none
Owns: src/renderer (Music Mix view, plug-in manager)
Must-not-touch: native/ audio callback code, plugin host process code

## Goal
Full Mix view per designs/concept/MixerV1.png (all channels side by side: colour, name, inserts, sends, pan, fader, meter, M/S/R, groups/VCAs, buses, master; narrow/wide strips; scroll; snapshots A/B) and Plug-in manager per PluginsV1.png (scan status, formats VST3/CLAP, favourites, categories, blocked/crashed plug-ins with reason and re-scan, per-plug-in latency). Only real plug-in data.
Owner 2026-11-07 19:37 PT approved planning/roadmap/ADDENDUM-GAPS-2026-11-07.md. Visual targets: planning/designs/concept/INDEX.md. Never fake data; never remove a feature; reachability test must pass. If too big, split into <id>2 etc. (max 3).

## Checkpoints
1. Mix view to the board.
2. Plug-in manager to the board.
3. Side-by-side; report planning/reports/UX-mixer-plugin-manager.md; full npm test + build. Status: done.

GAPS round 2 (owner 19:44 PT, ADDENDUM-GAPS-2026-11-07.md): GR / width / phase meters per channel, insert-chain presets, where-used, CPU per instance; targets MixerV2.png / PluginsV2.png.
