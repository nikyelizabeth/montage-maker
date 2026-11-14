// check: oneoff owner=ux-fonts-probe retire-after=never
// UX-fonts-probe-evidence: live font probe (offline) + typography side-by-side shot.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-fonts-probe.mjs   (after npm run build)
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const dir = path.join(shotsDir, 'fonts')
mkdirSync(dir, { recursive: true })
const app = await startFresh({ port: 9397, data: path.join(process.env.TEMP ?? '.', `mm-fonts-${Date.now()}`), env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(2000)
  const r = await app.ev(`
    const out = {};
    const probe = async (key, el, family, weight) => {
      if (!el) { out[key] = { missing: true }; return; }
      const cs = getComputedStyle(el);
      const first = cs.fontFamily.split(',')[0].trim().replace(/['"]/g, '');
      await document.fonts.load(cs.fontWeight + ' ' + cs.fontSize + ' "' + family + '"', 'Ag0');
      out[key] = { first, weight: cs.fontWeight, size: cs.fontSize, loaded: document.fonts.check(cs.fontWeight + ' ' + cs.fontSize + ' "' + family + '"', 'Ag0'), expect: family };
    };
    await document.fonts.ready;
    await probe('title', document.querySelector('.home-title h1, .home-title .brand-wordmark, .brand-wordmark, h1'), 'Space Grotesk');
    await probe('button', document.querySelector('button'), 'Inter');
    const host = document.createElement('div');
    host.id = 'font-probe-fixture';
    host.style.cssText = 'position:fixed;left:24px;bottom:24px;z-index:99999;background:#111;color:#eee;padding:12px;border:1px solid #666;font-size:18px';
    host.innerHTML = '<div><span class="transport-time">00:01:23:04</span> <span class="timecode">00:00:12.480</span></div><div class="script-line">INT. STUDIO - NIGHT (fixture, no Stage script UI yet)</div>';
    document.body.append(host);
    await probe('counter', host.querySelector('.transport-time'), 'Share Tech Mono');
    await probe('script', host.querySelector('.script-line'), 'Courier Prime');
    return out`)
  console.log(JSON.stringify(r))
  for (const [k, v] of Object.entries(r)) log('font ' + k, !v.missing && v.first === v.expect && v.loaded, v)
  await wait(300)
  const f = path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'typography-live-app.png')
  await app.shot(f)
  log('shot', existsSync(f), f)
  const b64 = (p) => 'data:image/png;base64,' + readFileSync(p).toString('base64')
  const board = b64(path.join(process.cwd(), 'planning', 'designs', 'concept', 'TypographyV1.png'))
  const live = b64(f)
  await app.ev(`const o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#000;display:flex;gap:8px;padding:8px;align-items:flex-start';
    const mk = (src, label) => { const w = document.createElement('div'); w.style.cssText = 'flex:1;min-width:0;color:#ddd;font:12px sans-serif'; const i = new Image(); i.src = src; i.style.cssText = 'width:100%;height:auto'; w.append(label, document.createElement('br'), i); o.append(w); return i };
    const imgs = [mk(${JSON.stringify(board)}, 'Board: TypographyV1.png'), mk(${JSON.stringify(live)}, 'Live app (offline fonts probe)')];
    document.body.append(o);
    await Promise.all(imgs.map((i) => i.decode().catch(() => null)));
    return true`)
  await wait(300)
  const f2 = path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'typography-side-by-side.png')
  await app.shot(f2)
  log('side-by-side', existsSync(f2), f2)
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
