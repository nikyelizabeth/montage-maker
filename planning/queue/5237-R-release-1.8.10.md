# Task

Status: queued
Kind: release
Id: R-release-1.8.10
Release: 1.8.10
Version: 1.8.10
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: prep-1.8.10
Owns: (runner only) planning/release-result.md, copied to planning/reports/R-release-1.8.10.md
Must-not-touch: agents never publish, push or tag by hand; never dist:stable; never change releases-repo visibility
Tests: enforced by release-auto.ps1

## Goal
Ship 1.8.10 via `release-auto.ps1 -Version 1.8.10` after prep. Runner-run only.

## Acceptance
- Runner copies planning/release-result.md to planning/reports/R-release-1.8.10.md.
- No unresolved critical or high data-loss, security, rendering, recording-loss or plugin-security bug.
- Agents do not run the publish steps.

## Manager note
Keep in queue-hold until the owner authorises the 1.8.10 release (memory: releases only when authorised). Promotion is the manager's decision.
