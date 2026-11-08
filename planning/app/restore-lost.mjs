// Restores the 21 planning files deleted by 83ce025f, byte-exact, without shell redirects.
// Usage: node planning/app/restore-lost.mjs   (writes files + report; then git add/commit the listed paths)
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const REV = '83ce025f^';
const PATHS = `planning/app/checks/ui-gallery.mjs
planning/app/checks/ux-efficiency.mjs
planning/app/checks/ux-media-shots.mjs
planning/app/checks/ux-split-presets.mjs
planning/app/checks/ux-taskbar-safe.mjs
planning/app/checks/ux-timeline-dpi.mjs
planning/app/checks/ux-timeline-shots.mjs
planning/app/shots/ux-media-browser-light.png
planning/app/shots/ux-media-browser-mirage.png
planning/app/shots/ux-media-jobs-light.png
planning/app/shots/ux-media-jobs-mirage.png
planning/app/shots/ux-media-library-light.png
planning/app/shots/ux-media-library-mirage.png
planning/app/shots/ux-media-player-light.png
planning/app/shots/ux-media-player-mirage.png
planning/app/shots/ux-media-shots-log.json
planning/reports/UX-app-wide-design-standard-c2.md
planning/reports/UX-component-library-and-tokens-c.md
planning/reports/UX-component-library-and-tokens.md
planning/reports/UX-shared-timeline-visuals-d.md
planning/reports/UX-taskbar-safe.md`.split('\n');
const git = (args, opts = {}) => execFileSync('git', args, { maxBuffer: 1 << 28, ...opts });
const rows = []; let bad = 0;
for (const p of PATHS) {
  const buf = git(['show', `${REV}:${p}`]);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, buf);
  const want = git(['rev-parse', `${REV}:${p}`]).toString().trim();
  const got = git(['hash-object', p]).toString().trim();
  const ok = want === got; if (!ok) bad++;
  rows.push(`| ${p} | ${want} | ${got} | ${ok ? 'OK' : 'MISMATCH'} |`);
}
const report = `# FIX restore lost planning files (c)\n\nRestored from ${REV} with planning/app/restore-lost.mjs.\n\n| Path | Expected | Actual | Result |\n|---|---|---|---|\n${rows.join('\n')}\n\n${bad ? `FAIL: ${bad} mismatches` : 'PASS: 21/21 byte-identical'}\n`;
writeFileSync('planning/reports/FIX-restore-lost-planning-files-c.md', report);
console.log(report);
console.log('Commit with: git add -- ' + PATHS.join(' ') + ' planning/reports/FIX-restore-lost-planning-files-c.md');
process.exit(bad ? 1 : 0);
