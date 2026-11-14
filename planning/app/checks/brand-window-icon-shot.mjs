// check: oneoff owner=brand-window-icon-shot retire-after=never
// BRAND-logo-icons-images-c CP2: window shot of the real app plus the packaged icon frames (what the titlebar/taskbar/tray get).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/brand-window-icon-shot.mjs   (after npm run build)
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const dir = path.join(shotsDir, 'brand')
mkdirSync(dir, { recursive: true })
const b64 = (f) => readFileSync(path.join(process.cwd(), 'build', f)).toString('base64')
const png = 'data:image/png;base64,' + b64('icon.png')
const ico = 'data:image/x-icon;base64,' + b64('icon.ico')
const app = await startFresh({ port: 9396, data: path.join(process.env.TEMP ?? '.', `mm-brand-icon-${Date.now()}`), env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1800)
  const f1 = path.join(dir, 'window.png')
  await app.shot(f1)
  log('window shot', existsSync(f1))
  const r = await app.ev(`const d = document.createElement('div'); d.id = 'brand-icon-strip';
    d.style.cssText = 'position:fixed;left:24px;bottom:24px;z-index:99999;background:#222;padding:12px;display:flex;gap:16px;align-items:flex-end;border:1px solid #666';
    const add = (src, px, label) => { const w = document.createElement('div'); w.style.cssText = 'color:#ddd;font:11px sans-serif;text-align:center'; const i = new Image(); i.src = src; i.width = px; i.height = px; w.append(i, document.createElement('br'), label); d.append(w); return i };
    const imgs = [add(${JSON.stringify(png)}, 16, 'png 16'), add(${JSON.stringify(png)}, 24, '24'), add(${JSON.stringify(png)}, 32, '32'), add(${JSON.stringify(png)}, 64, '64'), add(${JSON.stringify(png)}, 128, '128'), add(${JSON.stringify(ico)}, 32, 'ico 32')];
    document.body.append(d);
    await Promise.all(imgs.map((i) => i.decode().catch(() => null)));
    return imgs.map((i) => i.naturalWidth)`)
  log('icon images decode', Array.isArray(r) && r.every((n) => n > 0), r)
  await wait(300)
  const f2 = path.join(dir, 'window-icons.png')
  await app.shot(f2)
  log('icons shot', existsSync(f2))
  const f3 = path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'brand-window-icons.png')
  await app.shot(f3)
  log('fidelity copy', existsSync(f3))
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
