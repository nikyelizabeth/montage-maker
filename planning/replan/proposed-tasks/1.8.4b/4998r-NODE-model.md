# Task

Status: queued
Model: opus
Agents: claude-opus
Id: NODE-model
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-scene-model; 1.6.20 layers/masks/adjustment layers released
Owns: src/shared/compgraph/ (new: node types, ports, typed connections, layer-stack <-> graph mapping, validation, limits), test/compgraph*.test.ts, docs/spec/ (node-compositing spec), docs/MAP.md
Must-not-touch: stable checkout/data, the layer stack model itself (graph is a view/derivation, not a new store), renderers
Tests: typecheck; `test/compgraph.test.ts` (every supported layer-stack fixture converts to a graph and back to an identical stack; graph with features the stack cannot show is flagged "node-only"; cycles rejected; port type checks; bounds; unknown node types preserved)
Output: commit sha
Patent: none known; re-check PATENT-CHECKLIST (node graphs are a generic, widely used form)

## Goal
Model for node-based compositing as an alternative view of the SAME compositing graph. Node types: source (clip/image/solid/3D comp), merge/over with blend modes, transform, mask/matte, colour (using the shared colour tools), blur/filters (from the shared effects library), keyer, tracker (data node: consumes track data), 3D (scene node), output. Lossless mapping with the 1.6.20 layer stack for the supported node set; one source of truth (the project's compositing data) with the node layout (positions, groups) stored as optional additive view data.

## Numbered checkpoints
1. Types + ports. Done when node/port type rules and limits are unit-tested.
2. Mapping. Done when round-trip stack -> graph -> stack is identical for all fixtures (list quoted) and node-only graphs are flagged.
3. Format. Done when old projects load untouched and graph view data round-trips with unknown fields preserved.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: NODE-model ... (Claude)"; update STATE before commit/stop.
