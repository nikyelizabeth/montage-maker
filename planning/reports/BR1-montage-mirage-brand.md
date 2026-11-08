Task: BR1-montage-mirage-brand · Result: done

See planning/REPORT.md at the time of writing. Summary: display name centralised in `src/shared/brand.ts` (`BRAND_NAME = 'Montage Mirage'`), used for window titles, tray, notifications, menus, lock/home/picker screens, Help, update texts and release notes. appId, productName, installer names, update feed, data/work/output folders, encryption and project identifiers unchanged (asserted in `test/brand.test.ts`).

Commit: cfda7de UI 1.6.2: BR-1-montage-mirage-brand Outward-facing name Montage Mirage (display strings only)

Checks: typecheck pass; full npm test 1673 tests, 1 failure on first run (uiSecurity title audit) fixed, then re-ran uiSecurity/browserWindows/brand (20/20), not the whole suite again; build pass.

Open points: release-auto.ps1 release title, installer/Start-menu names (productName), Videos output folder name and AI prompts still say "Montage Maker" by design.
