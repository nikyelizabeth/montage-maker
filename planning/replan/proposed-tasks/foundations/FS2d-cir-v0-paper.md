# Task (PROPOSED — not queued; needs owner "yes" on planning/roadmap/FOUNDATIONS-MILESTONE.md, then manager places it)

Status: proposed
Model: sonnet
Agents: claude
Id: FS2d-cir-v0-paper
Release: Foundations Stage 2 (private)
Lane: C
Size: small
Depends: FS2a-time-contract-module
Owns: planning/design/CIR-v0.md (new), planning/reports/FS2d-cir-v0-paper.md
Must-not-touch: all code
Tests: none (docs only)

# Goal
Composition Intermediate Representation schema v0 on paper: how a project is interpreted for preview and export today, written as one schema, with every known preview/export divergence listed.

## Size / risk · adapter · rollback
Small · Low. Paper only; no adapter or rollback needed.

## Checkpoints
1. Read planning/design/RENDER-ARCHITECTURE.md, 3514n outputs, FS2a contract. Done when sources are cited.
2. Write CIR-v0.md: nodes, units (time via FS2a, colour, alpha, gain), versioning. Done when manager-reviewable.
3. Divergence table (preview vs export) with a test idea per row. Done when table exists.

## Go/no-go
Manager review; S3 tasks are written from it. No production CIR cutover.

## Manager decisions already made
- Paper only in S2 (FOUNDATIONS-PLAN §3).
