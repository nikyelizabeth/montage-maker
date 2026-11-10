# v2 / 08 — Readiness separation

Three independent assessments. Green on one never implies the others.

## A. Engineering readiness (private product maturity)

Areas (scorecard §A): Video, Music, Combined/Music Video, Architecture, UX, Performance on real hardware, Quality/recovery, Platform.  
Evidence-only (`npm run scorecard`); missing evidence = UNKNOWN.

**Use:** guide private priorities and milestone exits.  
**Does not:** authorise public launch.

Current snapshot (SCORECARD generated 2026-11-10): Combined/MV and several UX rows FAIL or UNKNOWN; treat as live input, refresh after MV gap fixes.

## B. Public-release readiness

Legal, licensing, signing, distribution, support, commercial (scorecard §B).  
Mostly UNKNOWN/inactive until Stage 5 is authorised.  
`PUBLIC-RELEASE-OK` absent ⇒ public distribution blocked.

**Use:** track prerequisites when the owner wants a public path.  
**Does not:** stop lawful private development.

## C. Owner authorisation

Always required. Even if A and B are green, public release needs **PUBLIC-RELEASE-OK + OWNER-AUTHORISED-RELEASE**.  
Development may continue past “technically releasable.”

## Human vs AI approvals

AI reviews support verification. Protected **human** approvals govern: public releases, production signing, security exceptions, major architecture (O-8).
