# Maintenance centre

The Maintenance centre shows a read-only status summary and a few safe cleanup actions. It never deletes your projects, originals, protected media, keys or profiles.

## Open it

**Edit → Preferences → Maintenance**, or Ctrl K **Maintenance centre…**, or search Settings for “maintenance”, “cache” or “repair”.

## What you see

- **Status** — whether the previous run quit cleanly; sizes of prepared clips, preview copies, thumbnails and work files; a short summary of the latest maintenance report when one exists (for example “Dependency updates: 1 patch, 3 minor, 1 major; security issues: 0”).
- **Repair** — clear prepared clips, preview copies or thumbnails, or remove stale Montage Mirage harness temp folders under the system temp directory (allowlisted names only, older than 48 hours, no live owner). Confirmation and the result appear under the action you chose.
- **Developer details** (collapsed by default) — the latest developer MAINT report excerpt, path and Open report. Dependency apply is not offered in the app.

## Confirm before repair

Every repair asks for confirmation in a danger box under that action. Cancel or Escape leaves disk unchanged and returns focus to the button. There is no silent cleanup.

## Related

- Preferences → Storage & cache (same everyday clear actions for prepared clips, proxies and thumbnails)
- [Report a problem](../report-a-problem.md) for a redacted diagnostics zip
- Developer docs: `docs/MAINTENANCE.md` for the checkout CLI (`maint:check` / `maint:apply`)

![Maintenance centre](images/maintenance-centre.png)
