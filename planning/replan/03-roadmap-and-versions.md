# 03 — Revised roadmap and version structure (PROPOSAL, owner approval needed)

Nothing here changes RELEASE-MAP.md, tags, the feed or the scripts. It is a proposal only.

## 1. Versioning: verified facts (evidence by file:line)

- The updater is electron-updater 6.8 (`package.json:129`, `src/main/updates.ts:16-43`) with `allowDowngrade=false` (`updates.ts:25`). The app also runs its own "never older or equal" check (`src/shared/updates.ts:414`, `compareVersions :319-328`).
  **A 1.0.0 offered to an installed 1.6.x would be rejected twice.**
- The app's channel filters (`src/shared/updates.ts:341-345, 388, 394-399`):
  - `latest` accepts only plain `x.y.z`.
  - `preview` accepts only `-preview.*`.
  - Releases whose names contain alpha, beta or rc are rejected.
  - `compareVersions` treats two different pre-release tags of the same x.y.z as equal (`:327`). That is a bug for any pre-release scheme.
- `release-auto.ps1` accepts only plain `x.y.z` (`:25`), publishes a draft until `PUBLIC-RELEASE-OK` exists (`:313`), and has a stable channel only.
- **Identities today**: stable `com.montagemaker.app` / "Montage Maker" / `%APPDATA%\Montage Maker Stable` / channel `latest`, and dev `com.montagemaker.app.dev` / "Montage Maker Dev" / `...\Montage Maker Dev` / `preview` (`src/main/channel.ts:10-23`, `scripts/dist.mjs:49`). NSIS has no explicit `guid`; it is derived from the appId (`package.json:78-90`). "Montage Mirage" is display text only (`src/shared/brand.ts:2-7`).
- **Data stamps**: projects, data folder, library, vault, chunk headers, music, MIDI and backups all use **integer format versions** with "newer opens read-only or is refused" rules (`migrate.ts:66-69`, `dataMigration.ts:14,138`). `writerVersion = app.getVersion()` is stamped into projects but **never compared**. The only app-version comparison is the harmless "what's new" `seenVersion` (`updates.ts:228-230`).
  **Project compatibility does not depend on the app version number**, so any versioning option is safe for project files.
- Tags v1.1.0 … v1.6.8 are all plain. The releases repo is private, and releases are drafts.
- There is already a spec for this transition: `docs/spec/2026-11-03-public-1.0-transition.md` (new identity, signing first, a one-time migration build on the old feed, no downgrades).

## 2. Options evaluated

| | A: public = 2.0.0 on the existing identity | B: 2.0.0-alpha/beta/rc on the existing identity | **C: separate public product "Montage Mirage" 1.0.0** |
|---|---|---|---|
| Updater | Works unchanged (2.0.0 > 1.6.x) | **Broken today**: filters reject alpha/beta/rc, release-auto refuses pre-release tags, and the compare bug | New appId, new feed, its own lineage. Pre-release tags need the filter and compare fixes (small, testable). |
| Identity / paths | Keeps the "Montage Maker" appId, data folder and install path under the "Mirage" brand forever | Same as A | `com.montagemirage.app`, `%APPDATA%\Montage Mirage`, its own install directory and NSIS guid. **No collision** with Maker stable or dev. |
| History | Private 1.x drafts sit in the same feed repo as the public releases | Same as A | Private 1.6.x history stays untouched in `montage-maker-releases`. Public releases go in a new repo or feed. |
| Existing installs / testers | Auto-move to public silently | Same, once fixed | One-time **importer** ("Import from Montage Maker", copy, never move) plus a final 1.6.x build that points to the new product. Testers can run both side by side. |
| Projects | Compatible | Compatible | Compatible: integer format versions, so the version number is irrelevant. |
| Cost | Lowest | Medium | Highest: channel.ts third identity, dist.mjs, release-auto `-Product`, updater filters and compare fix, importer and tests, signing. About 3–5 focused tasks. |
| Risk | Brand/identity debt, mixed lineage | Code changes in the update path | The importer must carry the **encryption keyring** correctly. It is security-sensitive and needs senior review plus tests. |
| Matches "1.0" intent | No (2.0) | No | **Yes** |

## 3. Recommendation: Option C (owner decision O-1)

- **Public lineage "Montage Mirage"**: `1.0.0-alpha.N` → `1.0.0-beta.N` → `1.0.0-rc.N` → `1.0.0`, then normal semver (1.1.0 feature releases, 1.0.x fixes).
  - New appId, data folder, install directory and feed repo (for example `montage-mirage-releases`, public only after `PUBLIC-RELEASE-OK`).
  - Channels in the new identity: `alpha` (internal testers), `beta`, `stable` (see 08). The same-version pre-release compare bug is fixed first.
- **Internal lineage "Montage Maker"**: 1.6.x continues as the **internal engineering lineage** until the public beta, then freezes (security fixes only) and ends with one "move to Montage Mirage" build. Tags `v1.*` stay forever and history is not rewritten.
- **Engineering milestones are separate from versions**: M0–M6 (below). Task IDs (3462i, …) stay internal. Build metadata (`+build.<sha>`) goes in About and diagnostics, not in the semver.
- **Why**:
  - It is the only option that gives the owner a real "1.0".
  - It makes the rebrand complete (appId, paths, installer).
  - It keeps private history private.
  - It is the only option where the two lineages never compare versions.
- **Precondition**: signing (Windows certificate or Azure Trusted Signing; owner purchase O-3) **before** the first public alpha that outsiders install, because SmartScreen reputation attaches to the signer.
- **Fallback if the owner rejects C**: Option A (public 2.0.0) costs the least, but it permanently keeps the Maker identity.

## 4. Release types (explicit)

| Type | Name / tag | Audience | Feed | Gate |
|---|---|---|---|---|
| Existing releases | Maker v1.1.0–v1.6.8 | Owner / internal | `montage-maker-releases` (private) | History is frozen |
| Active development builds | Maker 1.6.9 (+ `-preview.N` dev channel) | Owner / agents | private | Today's release-auto |
| Internal milestones | M0…M6 (no version) | Engineering | — | Milestone exit criteria |
| Nightly | Mirage `1.0.0-nightly.YYYYMMDD+sha` (CI artifact only, never on the update feed) | Agents / owner | CI artifacts, 14-day retention | PR gates green |
| Alpha | Mirage `1.0.0-alpha.N` | Invited testers | new feed, `alpha` channel | Scorecard ≥ alpha bar |
| Beta | Mirage `1.0.0-beta.N` | Wider testers, public opt-in | `beta` channel | Feature freeze, scorecard ≥ beta bar |
| Release candidate | Mirage `1.0.0-rc.N` | Everyone on beta | `beta` channel | Code freeze, 0 critical/high |
| Production | Mirage `1.0.0` | Public | `stable` | Go/no-go (§6) |
| Post-1.0 | `1.0.x` fixes; `1.1`, `1.2` … features | Public | stable / beta | Same gates |

## 5. Milestones from now to 1.0 (scope-based; durations are ranges, not dates)

| Milestone | Content | Exit criteria | Range* |
|---|---|---|---|
| **M0 Finish 1.6.9** (internal) | Ready 1.6.9 tasks, 3462i Combined end-to-end, lane-B legal merge, 3496–3499 | 1.6.9 draft released; 3462i result known | 1–2 weeks |
| **M1 Harden the core** | Fix critical/high defects (01 §7), 3464 autosave/crash recovery, recovery suite, in-app profile/lock journeys, transparent-still parity, `.part` cleanup, run the packaged build unattended, wire all native tests, CI actually running (08) | Scorecard: stability, recovery, security rows green | 3–6 weeks |
| **M2 Public identity + legal** (parallel with M1) | Option C identity, updater filter/compare fix, importer, signing, EULA/privacy, codec build profile (3514d public profile), ProRes rename 3495f4, i18n string externalization | Signed `1.0.0-alpha.1` installs side by side with Maker and imports a profile | 3–5 weeks plus owner/legal lead time |
| **M3 Alpha** | J1 (8/8), J2, J4 journeys; VST3 sandboxed host attempt (class 2); help/tutorial completion | Journeys green in the packaged build | 4–8 weeks |
| **M4 Beta / feature freeze** | Only fixes, docs and performance after this. VST3 decision: in, or deferred to 1.1. | Scorecard ≥ beta bar for 2 consecutive weeks | 4–6 weeks |
| **M5 RC / code freeze** | Blocker fixes only; release notes; download page | 0 critical/high; RC unchanged for 7 days of beta use | 1–3 weeks |
| **M6 1.0.0 go/no-go** | §6 | — | — |

*The ranges assume the current agent capacity on one PC. Main uncertainties: 3462i outcome, legal turnaround, certificate procurement.

**Post-1.0 (indicative, re-planned after 1.0)**:
- 1.1: VST3 (if not in 1.0) and plugin depth
- 1.2: macOS (and Linux) preview → supported
- 1.3: Image Studio
- 1.4: translations
- Later: Live/capture experiment → studio, Foundations contracts incrementally (see 10), CLAP/control surfaces/MPE/Link, then 4-class items.

## 6. Freeze, stabilization, RC and go/no-go

- **Feature freeze (M4)**: no new user-visible features. Each exception needs a manager decision record.
- **Code freeze (M5)**: only fixes for critical/high bugs, each with a regression test. Every RC rebuild restarts the 7-day clock.
- **Stabilization**: from M4, at least 60 % of capacity goes to defects, flakes, performance and docs (measured from merged PR labels).
- **RC process**: RC builds come only from the protected release workflow (08), signed, on the `beta` channel, with release notes and known issues.
- **Go/no-go checklist** (owner signs): all 02 §3 criteria green from artifacts; `PUBLIC-RELEASE-OK` present; rollback plan tested (previous RC reinstall plus data intact); support and feedback route live; download page states Windows-only.

## 7. Benefit, cost, risk, impact

- **Benefit**: about 47 planned versions before 1.0 become 6 milestones. Public releases get a clean identity and history stays private.
- **Cost**: re-labelling the queue (13), 3–5 identity/updater tasks, owner purchases and legal lead time.
- **Risk**: importer and keyring hand-off (mitigated by copy-only, senior review and protected-profile tests); dual-identity confusion for testers (clear naming and side-by-side support).
- **Impact on the path to 1.0**: it defines the path. Without it, 1.0 stays at "1.9.1+".
