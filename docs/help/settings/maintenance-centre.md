# Maintenance centre

The Maintenance centre shows a read-only health summary and a few safe cleanup actions. It never deletes your projects, originals, protected media, keys or profiles.

## Open it

When wired into Settings: **Edit → Preferences → Maintenance**, or search settings for “maintenance”, “cache” or “repair”.

Until Preferences mounts this panel, the modules ship in the app build but the section is not listed yet. Developers still use `npm run maint:check` and `npm run maint:apply` from a checkout.

## What you see

- **Health** — whether the previous run quit cleanly; sizes of prepared clips, preview copies, thumbnails and work files; a summary of the latest developer MAINT report when one exists (`planning/reports/MAINT-<date>.md` from `npm run maint:check`).
- **Repair** — clear prepared clips, preview copies or thumbnails, or remove stale Montage Mirage harness temp folders under the system temp directory (allowlisted names only, older than 48 hours, no live owner).

## Confirm before repair

Every repair asks for confirmation in a danger box. Cancel leaves disk unchanged. There is no silent cleanup and no “apply dependency updates” button in the app — that stays on the developer CLI.

## Related

- Preferences → Storage & cache (same everyday clear actions for prepared clips, proxies and thumbnails)
- [Report a problem](../report-a-problem.md) for a redacted diagnostics zip
- Developer docs: `docs/MAINTENANCE.md` for `maint:check` / `maint:apply`

Screenshots land here after Preferences mounts the panel and a harness shot is taken (`images/maintenance-centre.png`).
