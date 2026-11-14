// check: oneoff owner=LEGAL-public-safe-ffmpeg-release-profile-rest retire-after=1.6.11
// LEGAL-public-safe-ffmpeg-release-profile-rest cp4/cp5: in a public-safe build (npm run build with MM_BUILD_PROFILE=public-safe),
// About shows the LGPL FFmpeg notice + LGPL-3.0 text, and the Advanced export format list shows "Uses Windows encoder" on H.264.
// Run: node planning/app/checks/3600os2b-legal-shots.mjs [theme]
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const theme = process.argv[2] ?? null
const tag = theme ? `-${theme}` : ''
// Dev runs use vendor/ffmpeg (private, no Media Foundation) from the working folder; an empty working folder makes the
// app fall back to npm ffmpeg-static, which has h264_mf, so H.264 is offered as in a packaged public-safe build.
const cwd = path.join(tmpdir(), 'mm-h1', 'os2b-cwd')
mkdirSync(cwd, { recursive: true })
const app = await startFresh({ port: 9383, cwd })
const out = {}
const BTN = `const btn = (re, root = document) => [...root.querySelectorAll('button, [role="menuitem"], [role="tab"], summary')].find((b) => re.test((b.textContent || '').trim()));`
try {
  if (theme) out.theme = await app.ev(`await window.api.setSettings?.({ theme: ${JSON.stringify(theme)} }); await new Promise((r) => setTimeout(r, 600)); return document.documentElement.dataset.theme ?? null`).catch((e) => String(e))
  const file = await app.makeProject({ name: 'ps-legal', resolution: '1280x720', fps: 30, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  // About: Help menu -> About and updates…
  out.about = await app.ev(`${BTN}
    if (!document.querySelector('.updates-dialog')) {
      btn(/^Help$/)?.click(); await new Promise((r) => setTimeout(r, 400));
      btn(/About and updates/)?.click(); await new Promise((r) => setTimeout(r, 900));
    }
    const d = document.querySelector('.updates-dialog');
    if (!d) return { open: false };
    const n = d.querySelector('[data-testid="updates-notices"]'); if (n) n.open = true;
    const l = d.querySelector('[data-testid="legal-ffmpeg-lgpl"]'); if (l) l.open = true;
    await new Promise((r) => setTimeout(r, 300));
    n?.scrollIntoView({ block: 'start' });
    const ff = [...(n?.querySelectorAll('li') ?? [])].find((li) => li.textContent.startsWith('FFmpeg:'))?.textContent ?? null;
    return { open: true, ffmpeg: ff, lgplShown: !!l, lgplHead: l?.querySelector('pre')?.textContent.trim().slice(0, 60) ?? null };`)
  await app.shot(path.join(shotsDir, `3600os2b-about-notices${tag}.png`))
  await app.ev(`document.querySelector('[data-testid="legal-ffmpeg-lgpl"]')?.scrollIntoView({ block: 'start' }); return true`)
  await wait(300)
  await app.shot(path.join(shotsDir, `3600os2b-about-lgpl${tag}.png`))
  // The Close button sits in the Dialog's action row, outside .updates-dialog: take the last "Close" on the page.
  out.aboutClosed = await app.ev(`const cl = [...document.querySelectorAll('button')].filter((b) => (b.textContent || '').trim() === 'Close').pop(); cl?.click(); await new Promise((r) => setTimeout(r, 500)); return !document.querySelector('.updates-dialog')`)
  await wait(300)
  // Export dialog -> Advanced -> Format and encoder
  out.export = await app.ev(`${BTN}
    btn(/^Export/)?.click(); await new Promise((r) => setTimeout(r, 1200));
    document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 1500));
    const badge = document.querySelector('[data-testid="os-encoder-badge"]');
    badge?.scrollIntoView({ block: 'center' });
    const row = badge?.closest('.format-row');
    return { badge: badge?.textContent ?? null, row: row?.textContent?.slice(0, 120) ?? null, rows: [...document.querySelectorAll('.format-row')].map((r) => r.textContent.slice(0, 60)).slice(0, 8) };`)
  await app.shot(path.join(shotsDir, `3600os2b-export-badge${tag}.png`))
  out.tip = await app.ev(`const b = document.querySelector('[data-testid="os-encoder-badge"] .info-tip'); b?.click(); await new Promise((r) => setTimeout(r, 400)); return document.querySelector('.info-pop')?.textContent ?? null`)
  await app.shot(path.join(shotsDir, `3600os2b-export-badge-tip${tag}.png`))
  // All-themes self-check: the same attributes appearance.ts writes (skin + base theme; High contrast = data-contrast).
  const skins = [['studio', 'dark'], ['hardware', 'dark'], ['gray', 'dark'], ['pink', 'dark'], ['light', 'light'], ['mirage-hc', 'dark']]
  out.themes = {}
  for (const [skin, base] of skins) {
    out.themes[skin] = await app.ev(`const r = document.documentElement; r.dataset.theme = ${JSON.stringify(base)}; r.dataset.skin = ${JSON.stringify(skin === 'mirage-hc' ? 'mirage' : skin)};
      if (${JSON.stringify(skin)} === 'mirage-hc') r.dataset.contrast = 'high'; else delete r.dataset.contrast;
      await new Promise((res) => setTimeout(res, 300));
      const b = document.querySelector('[data-testid="os-encoder-badge"] .badge, [data-testid="os-encoder-badge"] > *');
      const cs = b ? getComputedStyle(b) : null; return cs ? { color: cs.color, bg: cs.backgroundColor, border: cs.borderColor } : null`)
    await app.shot(path.join(shotsDir, `3600os2b-export-badge-${skin}.png`))
  }
} catch (e) {
  out.error = String(e?.stack ?? e)
} finally {
  console.log(JSON.stringify(out, null, 2))
  await app.stop()
}
