# Task

Status: queued
Agents: cursor,claude
Model: sonnet
Id: PROTO-encrypted-co-editing
Release: planning
Lane: A
Size: medium
Depends: none
Owns: docs/spec (co-editing design), prototype behind a disabled flag, planning/reports
Must-not-touch: shipping defaults, encryption key handling outside a reviewed design

## Goal
DG-7 in planning/roadmap/ADDENDUM-DOCS-GAPS-2026-11-07.txt: design + prototype end-to-end encrypted real-time co-editing for Documents (later reusable for shared projects/review).

## Checkpoints
1. Design doc: CRDT library choice with verified licence, E2E encryption and key exchange tied to profile encryption, relay/transport options (no plaintext on any server), offline edits and merge, presence/cursors, permissions, revocation, threat model. Done when: doc covers each item and gets a security review section.
2. Prototype (disabled flag): two local instances co-edit a document through an encrypted relay stub; concurrent edits converge; tests prove the relay sees only ciphertext. Done when: tests pass.
3. Report planning/reports/PROTO-encrypted-co-editing.md with go/no-go, cost (servers? none?), and proposed release; no financial commitment (owner decides any paid hosting). Status: done.
