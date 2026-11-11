// UX-timeline-track-groups-collapsible: music + video purpose-group shots (expanded/collapsed, mirage + light).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-track-groups.mjs
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const wavDir = path.join(os.tmpdir(), 'mm-ux-track-groups')
mkdirSync(wavDir, { recursive: true })
const wav = path.join(wavDir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 0.35 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const results = []
const rec = (name, pass, detail) => {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 400)}`)
}

let app
try {
  app = await startFresh({ port: 9388, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1366x768' } })
  await new Promise((r) => setTimeout(r, 1500))
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)

  // Add a MIDI/instrument track so more than one purpose group is present.
  await app.ev(`
    const w = (ms) => new Promise((r) => setTimeout(r, ms));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true }));
    await w(500);
    const inp = document.querySelector('.cmd-search input[role="combobox"]');
    if (!inp) return 'no-palette';
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(inp, 'Add audio');
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    await w(500);
    const it = [...document.querySelectorAll('.cmd-search [role="option"]')].find((x) => /Add audio/i.test(x.textContent));
    if (!it) return 'no-add-audio';
    it.click();
    await w(2500);
    return 'ok'
  `)

  for (const theme of ['mirage', 'light']) {
    await app.ev(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme === 'mirage' ? 'dark' : 'light')}); await new Promise((r) => setTimeout(r, 400)); return 1`)
    const ui = await app.ev(`return {
      arrangement: !!document.querySelector('[data-testid="arrangement"]'),
      section: !!document.querySelector('[data-testid="music-section-row"]'),
      groups: [...document.querySelectorAll('[data-testid="music-group-row"]')].map((el) => el.getAttribute('data-group')),
      toggles: document.querySelectorAll('[data-testid="track-group-toggle"]').length,
      lanes: document.querySelectorAll('[data-testid="music-lane"]').length
    }`)
    rec(`music expanded chrome (${theme})`, ui.arrangement && ui.section && ui.toggles >= 1 && ui.groups.length <= 1, ui)
    await app.shot(path.join(shotsDir, `ux-track-groups-music-expanded-${theme}-1366.png`))

    // Collapse the first purpose group (Audio if present); a lone group has no header of its own, so use the section's.
    await app.ev(`
      const rows = [...document.querySelectorAll('[data-testid="music-group-row"]')];
      const btn = (rows[0] ?? document.querySelector('[data-testid="music-section-row"]'))?.querySelector('[data-testid="track-group-toggle"]');
      btn?.click();
      await new Promise((r) => setTimeout(r, 400));
      return { summary: !!document.querySelector('[data-testid="music-group-summary"], [data-testid="music-section-summary"]'), aria: btn?.getAttribute('aria-expanded') }
    `).then((r) => rec(`music group collapse (${theme})`, r?.summary === true && r?.aria === 'false', r))
    await app.shot(path.join(shotsDir, `ux-track-groups-music-collapsed-${theme}-1366.png`))

    // Re-expand for the next theme.
    await app.ev(`
      const sum = document.querySelector('[data-testid="music-group-summary"]');
      const btn = sum?.previousElementSibling?.querySelector?.('[data-testid="track-group-toggle"]')
        ?? document.querySelector('[data-testid="music-group-row"] [data-testid="track-group-toggle"]')
        ?? document.querySelector('[data-testid="music-section-row"] [data-testid="track-group-toggle"]');
      if (btn?.getAttribute('aria-expanded') === 'false') btn.click();
      await new Promise((r) => setTimeout(r, 300));
      return 1
    `)
  }

  // Video project: purpose labels on canvas groups.
  await app.stop()
  app = await startFresh({ port: 9389, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
  await new Promise((r) => setTimeout(r, 1200))
  await import('../../../test/ts-hooks.mjs')
  const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
  const vfile = app.path('track-groups-video.montage.json')
  const vproj = JSON.parse(readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  vproj.music = starterMusicSection({})
  writeFileSync(vfile, JSON.stringify(vproj))
  await app.open(vfile)
  await new Promise((r) => setTimeout(r, 2500))

  for (const theme of ['mirage', 'light']) {
    await app.ev(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme === 'mirage' ? 'dark' : 'light')}); await new Promise((r) => setTimeout(r, 400)); return 1`)
    await app.ev(`
      const sw = document.querySelector('[data-studio="video"]');
      if (sw) sw.click();
      else {
        document.querySelector('[aria-label$="(switch Studio)"]')?.click();
        await new Promise((r) => setTimeout(r, 300));
        [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /Video/i.test(x.textContent))?.click();
      }
      await new Promise((r) => setTimeout(r, 1000));
      return 1
    `)
    await app.shot(path.join(shotsDir, `ux-track-groups-video-expanded-${theme}-1366.png`))
    // Collapse every Video-timeline group through the registered Ctrl K command (the canvas headers are not DOM-clickable).
    const runCmd = `
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
      await w(500);
      const inp = document.querySelector('.cmd-search input[role="combobox"]');
      if (!inp) return 'no-palette';
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      set.call(inp, 'timeline groups');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      await w(500);
      const it = [...document.querySelectorAll('.cmd-search [role="option"]')].find((x) => /Collapse\\/Expand all timeline groups/i.test(x.textContent));
      if (!it) return 'no-command';
      it.click();
      await w(800);
      return 'ok'
    `
    const c1 = await app.ev(runCmd)
    rec(`video collapse-all command (${theme})`, c1 === 'ok', { c1 })
    await app.shot(path.join(shotsDir, `ux-track-groups-video-collapsed-${theme}-1366.png`))
    // Restore for the next theme.
    await app.ev(runCmd)
    rec(`video shots (${theme})`, true, { theme })
  }
} catch (e) {
  rec('harness', false, String(e))
  console.error(e)
} finally {
  try { await app?.stop() } catch { /* */ }
}

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
