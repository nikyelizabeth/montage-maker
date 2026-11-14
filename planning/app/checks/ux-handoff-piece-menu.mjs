// check: oneoff owner=ux-handoff-piece-menu retire-after=never
// UX-cross-app-handoff-b cp1: the soundtrack-piece context menu (Edit audio in Music Studio / linked actions).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-handoff-piece-menu.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const work = path.join(os.tmpdir(), 'mm-handoff-piece-menu')
mkdirSync(work, { recursive: true })
const wav = path.join(work, 'tone.wav')
{
  const rate = 8000, secs = 6, n = rate * secs
  const b = Buffer.alloc(44 + n * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28)
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 220) * 9000), 44 + i * 2)
  writeFileSync(wav, b)
}
const out = path.join(shotsDir, 'ux-handoff-piece-menu.png')
const app = await startFresh({ port: 9418, env: { MM_TEST_WINDOW_SIZE: '1366x768' } })
let ok = false
try {
  const file = await app.makeProject({ name: 'handoff-piece', resolution: '1280x720', fps: 30, sceneLength: 6, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.ev(`
    const p = JSON.parse(JSON.stringify(window.__mmPreview.project));
    p.audio = [{ id: 'hat1', path: ${JSON.stringify(wav)}, name: 'tone.wav', duration: 6 }];
    p.arrangement.music = [{ id: 'hpc1', sourceId: 'hat1', in: 0, duration: 6 }];
    await window.api.saveProject(p, { filePath: ${JSON.stringify(file)} });
    return true`).catch(() => null)
  await app.open(file)
  await wait(1800)
  await app.ev(`const b = [...document.querySelectorAll('.studio-bar button, .studio-bar [role="tab"]')].find((x) => /Video/.test(x.textContent) && !/Music/.test(x.textContent)); if (b) b.click(); await new Promise((x) => setTimeout(x, 900)); return !!b`)
  await app.ev(`const m = document.querySelector('[data-mode="advanced"]'); if (m) m.click(); await new Promise((x) => setTimeout(x, 900)); return !!m`)
  // Sweep right-clicks down the timeline until the soundtrack piece answers with its menu.
  const found = await app.ev(`
    const sc = document.querySelector('.tl-scroll');
    if (!sc) return { ok: false, why: 'no timeline' };
    const r = sc.getBoundingClientRect();
    const labels = () => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((e) => e.textContent.trim());
    for (let y = r.top + 20; y < r.bottom - 4; y += 8) {
      sc.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width * 0.5, clientY: y, button: 2 }));
      await new Promise((x) => setTimeout(x, 120));
      const l = labels();
      if (l.some((t) => /Edit audio in Music Studio/.test(t))) return { ok: true, y, labels: l };
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await new Promise((x) => setTimeout(x, 60));
    }
    return { ok: false, why: 'menu not found', box: [r.top, r.bottom] };`)
  console.log(JSON.stringify(found))
  ok = !!found?.ok
  if (ok) {
    // Send the piece, come back to Video, and open the menu again: now it shows the linked actions.
    await app.ev(`[...document.querySelectorAll('[role="menu"] [role="menuitem"]')].find((e) => /Edit audio in Music Studio/.test(e.textContent))?.click(); await new Promise((x) => setTimeout(x, 1500)); return true`)
    await app.ev(`const b = [...document.querySelectorAll('.studio-bar button, .studio-bar [role="tab"]')].find((x) => /^Video$/.test(x.textContent.trim())); if (b) b.click(); await new Promise((x) => setTimeout(x, 1200)); return !!b`)
    const linked = await app.ev(`
      const sc = document.querySelector('.tl-scroll'); const r = sc.getBoundingClientRect();
      for (let y = r.top + 20; y < r.bottom - 4; y += 8) {
        sc.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width * 0.5, clientY: y, button: 2 }));
        await new Promise((x) => setTimeout(x, 120));
        const l = [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((e) => e.textContent.trim());
        if (l.some((t) => /Unlink from Music Studio/.test(t))) return { ok: true, y, labels: l };
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await new Promise((x) => setTimeout(x, 60));
      }
      return { ok: false }`)
    console.log(JSON.stringify(linked))
    ok = !!linked?.ok
  }
  await app.shot(out)
  console.log(JSON.stringify(await app.ev(`const p = window.__mmPreview.project; return { audio: p.audio?.length, music: p.arrangement?.music?.length, tl: document.querySelector('.tl-scroll')?.getBoundingClientRect().height, win: innerHeight }`)))
} catch (e) {
  console.log('FAIL ' + String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ pass: ok, shot: out }))
  process.exit(ok ? 0 : 1)
}
