# v2 / 07 — Future public-release preparation (INACTIVE)

**Status: INACTIVE** until the owner explicitly authorises Stage 5.  
This document is a shelf-ready checklist — **do not** cut branches, buy certificates, or publish because this file exists.

## 1. Authorisation trigger

Owner states that public-release preparation may begin. Then, and only then:

1. Cut a **release branch** from a **verified** development commit (green engineering scorecard for the scoped product).  
2. Run stabilisation (defect burn-down, freeze rules).  
3. Compatibility pass (projects, profiles, keys, side-by-side installs).  
4. Legal / licensing satisfaction (`PUBLIC-RELEASE-OK`).  
5. Signing credentials in place (owner-purchased).  
6. Release validation (signed install smoke, updater path, rollback).  
7. Owner creates **OWNER-AUTHORISED-RELEASE** (always required even if A+B green).

## 2. Deferred public identity (Option C)

Keep Maker private history; public “Montage Mirage 1.0.0” as separately governed identity (new appId, data folder, install dir, feed) **only after** a reviewed test plan for installers, updates, keyring import (copy-only), rollback, coexistence. Until authorised: **zero** implementation spend.

## 3. Public readiness rows (track, don’t block private work)

Legal packet + licence inventory; codec decisions; EULA/privacy; signing provider brief; support path; commercial model (free beta already approved — final 1.0 model later).  
Legal timing is the owner’s (partner-dependent). Maintain docs; no purchases or distribution without approval.

## 4. Explicit non-actions while INACTIVE

- No auto-promote of any private version to public.  
- No public feed / `latest.yml` for outsiders.  
- No REQUIREMENT that private milestones wait on lawyer turnaround.
