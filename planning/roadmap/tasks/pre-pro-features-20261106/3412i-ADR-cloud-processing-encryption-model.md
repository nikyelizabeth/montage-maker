# Task

Status: queued
Model: sonnet
Id: ADR-cloud-encryption-model

## Goal
Docs only (no product code). RH-3 from planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt: write docs/adr/2026-11-06-cloud-processing-encryption-model.md: the three modes (E2E storage with client/companion/in-browser processing; authorized per-job cloud processing in isolated, attested workers with short-lived job keys, re-encryption to the user key, key destruction and audit; standard cloud for non-protected projects labelled "not end-to-end"), key hierarchy (device keys, profile keys, project keys, per-job keys, recovery), threat model (server compromise, insider, worker compromise, metadata leakage), what each mode allows (render, AI, search indexes, thumbnails, collaboration, sharing links), exact UI wording rules, and open questions/costs for the owner (no purchases). Cross-check with ARCHITECTURE-READINESS "Web readiness" and update that section with a short summary. Commit "Docs: ADR cloud processing and encryption model" (Codex adds "(Codex)").
