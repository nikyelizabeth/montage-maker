# v2 / 02 — Flexible private version + milestone strategy

## 1. Principles (SPEED + REVISED)

- Versions are **checkpoints**, not feature deadlines.  
- Tasks move freely across future private versions when **Depends** and **Owns** allow.  
- No waiting for an entire version to finish before starting the next.  
- **No significant effort** on public product version numbering or Option C identity until the owner authorises public-release prep.  
- Repo and releases stay **private**. Updater reading mixed private versions is acceptable (no external users yet).

## 2. Two private channels

| Channel | Purpose | Gate | Distribution |
|---|---|---|---|
| **Dev builds** | Fast try-it builds after meaningful integrates | Essential checks (typecheck, targeted/full tests as risk requires, no silent data break) | Private releases repo drafts; FFmpeg `montage-mirage` build + corresponding-source archive attached |
| **Milestone releases** | Numbered private checkpoints | Fuller QA, regression baselines, scorecard engineering rows as available | Same private repo; still **not** public |

Target (measured, not a hard gate): **~45 min** merge → installable dev build when coalescing allows (SPEED approval 23:37).

## 3. Data safety across channels (non-negotiable)

Dev builds must never silently break projects, profiles, recovery snapshots, settings or encryption for stable private builds:

- Backups before migrate  
- Read-only fallback for newer formats  
- Rollback tested  
- Optional isolated **dev profile** for risky schema changes  

## 4. Internal numbering

- Continue Maker-style internal semver (1.6.9, 1.6.10, …) as **engineering labels**.  
- Milestone aliases (M-hardening, M-MV-sync, M-foundations-core, …) may appear in planning without forcing a public lineage.  
- Pre-release tags / public Mirage 1.0.0-alpha… remain **documented only** in `07-public-release-prep-INACTIVE.md`.

## 5. What we are not doing now

- Rewriting RELEASE-MAP for public M0–M6 go-live  
- Option C appId / data-folder / feed split  
- Public channel filters / alpha|beta|stable feeds  
- `PUBLIC-RELEASE-OK` driven publication  

Those wait for explicit owner authorisation of Stage 5.
