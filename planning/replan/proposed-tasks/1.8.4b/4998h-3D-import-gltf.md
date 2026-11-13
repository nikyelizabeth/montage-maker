# Task

Status: queued
Model: sonnet
Agents: claude
Id: 3D-import-gltf
Release: 1.8.4b
Lane: A
Size: large
Depends: 3D-lights-shadows-pbr
Owns: src/shared/scene3d/import/gltf.ts (new parser), src/main/ (media-import hook for model assets, protected asset storage via existing media paths only), test/scene3dGltf*.test.ts, test/fuzz/ gltf corpus (generated), docs/DEPENDENCIES.md (only if a permissive decoder is added)
Must-not-touch: stable checkout/data, encryption/keyring internals (use existing protected media APIs), renderer UI
Tests: typecheck; `test/scene3dGltf.test.ts` (GLB + glTF-with-embedded-buffers, node hierarchy, meshes/primitives, PBR materials, textures, cameras/lights in file ignored or mapped as documented, bound violations rejected), fuzz test (truncated, huge counts, cyclic nodes, out-of-range accessors, external URIs refused), protected-import test (model bytes never on disk in plaintext)
Output: commit sha
Patent: none known

## Goal
Own minimal glTF 2.0 / GLB importer (JSON chunk + binary chunk; no network; only embedded or project-relative resources copied in as ordinary media; absolute/remote URIs refused). Maps meshes, node hierarchy, PBR metallic-roughness materials and textures into the scene model; unsupported extensions are listed in an import report shown to the user, never silently dropped. Bounds: file size, node/mesh/vertex/texture counts, depth, decoded texture size. Draco/meshopt: evaluate permissive decoders (Apache-2.0 / MIT, WASM, no network); add only if licence-clean and recorded in docs/DEPENDENCIES.md, else a DEPENDENCIES/DEFERRED-FEATURES row and an honest "compressed model not supported" message. Imported models are protected-project media: stored/encrypted like other assets, parsed from memory.

## Numbered checkpoints
1. Parser. Done when valid fixtures (generated in tests) import to the expected scene objects.
2. Hostile input. Done when the fuzz corpus never crashes, hangs or exceeds the memory bound (counts quoted).
3. Protected + media. Done when a protected project import leaves no plaintext model/texture on disk (test quotes the check) and the import report lists ignored extensions.
4. Compression decision. Done when Draco/meshopt is either implemented behind the same bounds or recorded as DEFERRED with reason.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-import-gltf ... (Claude)"; update STATE before commit/stop.
