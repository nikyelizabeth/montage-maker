# Private development builds

Owner SPEED direction (2026-11-09): try completed work as soon as it integrates, without waiting for a numbered milestone release. Private **dev builds** sit beside private **milestone** releases. Nothing here is public.

## Channels

| Channel | What you get | Identity / data |
|---|---|---|
| **Stable private** | Numbered milestone installers only (`x.y.z`) | Same appId, product name, profiles, projects, keys |
| **Development** | Milestones **and** private-dev builds (`x.y.z-dev.N`) | Same identity as Stable private (shared user data) |
| **Montage Maker Dev** (`npm run dist`) | Separate preview identity (`x.y.z-preview.N`) | **Different** appId and data folders — not this channel |

Switch channel in **Preferences → Updates → Update channel**. Default is Stable private so milestone users are never offered private-dev builds unless they opt in.

## Install / update

1. Manager (or `npm run devbuild`) produces a Windows installer and may publish a **private** GitHub pre-release tagged `dev-<N>` on the private releases repo.
2. Open **About and updates** (or Preferences → Updates) → **Check now**.
3. On the Development channel, a newer `*-dev.*` or milestone is offered like any other update.
4. Latest pointer for the manager: `planning/DEVBUILD-LATEST.md`.

## Rollback

- Preferences → Updates → **Install a previous build…** lists up to the last 10 Development-feed builds.
- Installing an older build is **explicit only** (never automatic).
- If an older build opens a project or data folder written by a newer schema, the existing migration layer opens it **read-only** (or keeps the last-compatible copy for settings/profiles) and never silently rewrites or discards it. See `src/main/dataMigration.ts` (`status: 'newer'`).

## Labs

Private-dev builds (and unpackaged develop runs) show **Preferences → Labs**: experimental flags with name, description, and risk. Defaults are **off**. Milestone builds hide the unfinished list.

Optional: **Use a separate development profile** (separate user-data folder). Builds marked `Schema-risk: yes` force this on and offer a one-click copy of the stable profile.

## What each channel tests

| | Essential suite | Full QA / `qa:ui` / native soaks |
|---|---|---|
| **Private-dev** | typecheck, boundaries, `npm test` (or reuse `develop-HEAD-validated`), FFmpeg `montage-mirage` check, native present, packaging | Not required before publish; measured merge→installable target ≤ 45 min |
| **Milestone** | Full release-auto gates (including FFmpeg corresponding-source, signing when enabled, scorecard) | Yes — REVIEW/QA tasks |

Dev-build checks **reuse** a validated develop sha when `planning/merge-b/develop-HEAD-validated` matches HEAD; only FFmpeg + packaging re-run (owner 2026-11-09 23:45).

## Produce a build

```bash
npm run devbuild -- --force --pack-only
# or
powershell -NoProfile -ExecutionPolicy Bypass -File planning/devbuild.ps1 -Force -PackOnly
```

- `--force` / `planning/DEVBUILD-NOW`: on-demand (skips coalesce wait).
- Coalesce: wait until develop has been quiet ~15 min, or 3 h since the last private-dev build; skip when changes are only `planning/`, `docs/`, or `tests`.
- Never during `planning/QUIET` soaks.
- Version: `<next-milestone>-dev.<N>+<sha7>` with the **same** `appId` / product name as milestones.

## Metrics

Each build appends one line to `planning/metrics/devbuild-times.jsonl` (`minutes`, `sizeBytes`, `reusedValidated`). Target: merge → installable ≤ 45 minutes (report p50/p90 once enough samples exist).
