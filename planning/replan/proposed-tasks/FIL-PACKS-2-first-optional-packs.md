# Task (PROPOSED — not queued; after contracts + factory)

Status: proposed
Model: sonnet
Agents: claude
Id: FIL-PACKS-2-first-optional-packs
Release: music / factory library (proposal)
Lane: A
Size: large
Depends: FIL-PACKS-1; FIL-FACTORY-1; 3489e allowlist; FIL-ATTRIB-1 for any CC BY pack
Owns: pack build scripts, pack manifests, private release asset checklist, in-app install path behind flag
Must-not-touch: bundling Philharmonia/Pianobook/VPO-untraced; committing multi-GB samples to git
Tests: sha256 verify on fixture pack; manifest-check; install/remove dry-run

# Goal
Ship the first **optional** content packs (no size cap), versioned independently of the app: start with **PACK-PIANO** (Meta Piano full and/or Salamander CC BY + VCSL Keys) and **PACK-ORCHESTRA** (VSCO 2 CE full / VCSL orch). Host on private Mirage release assets or pinned upstream; verify sha256; store under user library folder.

## Checkpoints
1. Build PACK-PIANO + PACK-ORCHESTRA manifests with licences + hashes; staging outside git. Done when: manager can install from a private draft asset or local path.
2. In-app install/verify/remove behind feature flag; first-run offer optional. Done when: harness install+verify+remove on fixture.
3. Document upstream pin (URL, version, date) and re-verify licence text. Done when: report quotes primary licence again.

## Exclusions
Philharmonia, Pianobook, Marie Ork, untraced VPO.
