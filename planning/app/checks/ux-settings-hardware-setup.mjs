// check: oneoff owner=ux-settings-hardware-setup retire-after=never
// UX-settings-hardware-setup: SettingsV1 shell — nav, Audio & MIDI, hardware wizard, cameras.
// Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-settings-hardware-setup.mjs
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 800))
}

const size = process.argv[2] || '1440x900'
const width = size.split('x')[0]
const outDir = path.join(shotsDir, 'ux-settings-hardware-setup')
mkdirSync(outDir, { recursive: true })

const H = `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const press = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
`

const app = await startFresh({
  port: 9431,
  data: path.join(tmpdir(), `mm-settings-hw-${Date.now()}`),
  env: { MM_TEST_WINDOW_SIZE: size, MM_FLAG_MUSIC_STUDIO: '1' }
})

try {
  await wait(1500)

  const opened = await app.ev(
    H +
      `
    let b = [...document.querySelectorAll('.menu-bar button, [role="menubar"] button, .menubar-btn')].find((x) => x.textContent.replace('&', '').trim() === 'Edit');
    if (!b) {
      const burger = document.querySelector('button[aria-label="Menu"]');
      if (burger) { press(burger); burger.click(); await wait(400); }
      b = [...document.querySelectorAll('[role="menuitem"]')].find((x) => x.textContent.trim().startsWith('Edit'));
    }
    if (!b) return { ok: false, why: 'no-Edit' };
    press(b); b.click(); await wait(400);
    const it = [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^(Preferences|Settings)/.test((e.textContent || '').trim()));
    if (!it) return { ok: false, why: 'no-Preferences' };
    it.click(); await wait(1200);
    const d = [...document.querySelectorAll('[role="dialog"]')].find(vis);
    const title = d?.querySelector('.ui-dialog-title')?.textContent?.trim() || '';
    const nav = [...(d?.querySelectorAll('.settings-nav-item') || [])].map((e) => e.textContent.trim());
    return { ok: !!d, title, nav, shell: !!d?.querySelector('.settings-shell') }
  `,
    30000
  )
  check('Settings dialog opens', opened?.ok === true && opened?.shell === true, opened)
  check('dialog titled Settings', opened?.title === 'Settings', opened?.title)
  const expectedNav = ['General', 'Appearance', 'Audio & MIDI', 'Video & GPU', 'Cameras & capture', 'Storage & cache', 'Shortcuts', 'Privacy & security', 'Profiles', 'Updates', 'Advanced']
  check(
    'SettingsV1 nav labels present',
    Array.isArray(opened?.nav) && expectedNav.every((l) => opened.nav.includes(l)) && !opened.nav.includes('Lighting & DMX'),
    opened?.nav
  )

  const audio = await app.ev(
    H +
      `
    const d = [...document.querySelectorAll('[role="dialog"]')].find(vis);
    const item = [...(d?.querySelectorAll('.settings-nav-item') || [])].find((e) => e.textContent.trim() === 'Audio & MIDI');
    if (!item) return { ok: false, why: 'no-audio-nav' };
    press(item); item.click(); await wait(800);
    const pane = d.querySelector('[data-settings-section="audio-midi"]');
    const audioSetup = d.querySelector('[data-setting="audio-device-setup"], [data-testid="settings-audio-device"]');
    return { ok: !!pane && !!audioSetup, active: d.querySelector('[data-settings-active]')?.getAttribute('data-settings-active') }
  `,
    30000
  )
  check('Audio & MIDI section shows device setup', audio?.ok === true, audio)

  const wizard = await app.ev(
    H +
      `
    const d = [...document.querySelectorAll('[role="dialog"]')].find(vis);
    const btn = d.querySelector('[data-testid="run-setup-wizard"], [data-setting="run-setup-wizard"]');
    if (!btn) return { ok: false, why: 'no-wizard-btn' };
    press(btn); btn.click(); await wait(600);
    const wiz = d.querySelector('[data-testid="hardware-setup-wizard"]');
    const steps = [...(wiz?.querySelectorAll('.settings-wizard-step-title') || [])].map((e) => e.textContent.trim());
    return { ok: !!wiz, steps, hasWizardClass: !!d.querySelector('.settings-shell.has-wizard') }
  `,
    20000
  )
  check('hardware wizard opens', wizard?.ok === true && wizard?.hasWizardClass === true, wizard)
  check(
    'wizard steps include audio/MIDI/cameras (no DMX without Lighting)',
    Array.isArray(wizard?.steps) &&
      wizard.steps.includes('Audio interface') &&
      wizard.steps.includes('MIDI controllers') &&
      wizard.steps.includes('Cameras') &&
      !wizard.steps.includes('DMX interface'),
    wizard?.steps
  )

  const state = await app.ev(H + `
    for (let i = 0; i < 100 && /Looking for/.test(document.querySelector('[data-testid="audio-status"]')?.textContent || ''); i++) await wait(200);
    const toggle = document.querySelector('[data-testid="audio-advanced-toggle"]');
    const status = document.querySelector('[data-testid="audio-status"]')?.textContent;
    const outputs = document.querySelector('[data-testid="audio-output"]');
    return { collapsed: toggle?.getAttribute('aria-expanded') === 'false', status, loaded: !/Looking for/.test(status || ''), outputs: outputs?.textContent };
  `)
  check('advanced diagnostics closed by default', state.collapsed, state)
  check('enumeration settles with honest status', state.loaded, state)

  const shotAudio = path.join(outDir, `settings-audio-midi-wizard-${width}.png`)
  await app.shot(shotAudio)
  check('shot Settings Audio & MIDI + wizard', existsSync(shotAudio), shotAudio)

  const diagnostics = await app.ev(H + `
    const button = document.querySelector('[data-testid="audio-advanced-toggle"]');
    button.click();
    await wait(100);
    const expanded = button.getAttribute('aria-expanded') === 'true' && vis(document.querySelector('[data-testid="audio-latency"]'));
    button.click();
    await wait(100);
    return expanded && !vis(document.querySelector('[data-testid="audio-latency"]'));
  `)
  check('Advanced expands all statistics and collapses again', diagnostics)

  const midi = await app.ev(H + `
    const wiz = document.querySelector('[data-testid="hardware-setup-wizard"]');
    [...wiz.querySelectorAll('button')].find(e => e.textContent.trim() === 'Next: MIDI')?.click();
    await wait(700);
    const section = document.querySelector('[data-testid="settings-midi-step"]');
    const r = section?.getBoundingClientRect();
    const main = document.querySelector('.settings-main')?.getBoundingClientRect();
    return { current: wiz.querySelector('[aria-current="step"]')?.textContent, next: [...wiz.querySelectorAll('button')].some(e => e.textContent.trim() === 'Next: cameras'), visible: !!r && r.top >= main.top - 2 && r.top < main.bottom - 60, completed: wiz.querySelector('.is-done .settings-wizard-mark')?.textContent };
  `)
  check('MIDI active with next cameras and completed audio', /MIDI controllers/.test(midi.current || '') && midi.next && midi.completed?.trim() === '\u2713', midi)
  check('MIDI inputs visible without manual scrolling', midi.visible, midi)
  const shotMidi = path.join(outDir, `settings-midi-${width}.png`)
  await app.shot(shotMidi)

  for (const skin of ['mirage', 'studio', 'hardware', 'light', 'gray', 'pink', 'hc', 'system']) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = '${skin === 'hc' ? 'mirage' : skin === 'system' ? 'light' : skin}'; r.dataset.theme = '${skin === 'light' || skin === 'system' ? 'light' : 'dark'}'; ${skin === 'hc' ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; return true`)
    await wait(150)
    await app.shot(path.join(outDir, `settings-midi-${width}-${skin}.png`))
  }
  await app.ev(`document.documentElement.dataset.skin = 'mirage'; document.documentElement.dataset.theme = 'dark'; return true`)

  const cameras = await app.ev(
    H +
      `
    const d = [...document.querySelectorAll('[role="dialog"]')].find(vis);
    const item = [...(d?.querySelectorAll('.settings-nav-item') || [])].find((e) => e.textContent.trim() === 'Cameras & capture');
    if (!item) return { ok: false, why: 'no-cameras-nav' };
    press(item); item.click(); await wait(1000);
    const list = d.querySelector('[data-setting="camera-list"], [data-testid="settings-cameras"]');
    const fake = /Scarlett|Arturia|Pioneer|dummy camera/i.test(list?.textContent || '');
    return { ok: !!list, fake, text: (list?.textContent || '').slice(0, 200) }
  `,
    30000
  )
  check('Cameras section uses real list panel (no fake device names)', cameras?.ok === true && cameras?.fake === false, cameras)

  const cameraState = await app.ev(H + `
    const wiz = document.querySelector('[data-testid="hardware-setup-wizard"]');
    const current = wiz.querySelector('[aria-current="step"]');
    const next = [...wiz.querySelectorAll('button')].some(e => e.textContent.trim() === 'Next: done');
    return { current: current?.textContent, mark: current?.querySelector('.settings-wizard-mark')?.textContent, next, placeholder: document.querySelector('[data-testid="camera-preview-placeholder"]')?.textContent };
  `)
  check('Cameras is step 3 and next is Done', cameraState.mark?.trim() === '3' && /Cameras/.test(cameraState.current || '') && cameraState.next, cameraState)
  check('camera preview labelled before starting', cameraState.placeholder === 'Press Preview to start the camera', cameraState)
  const shotCam = path.join(outDir, `settings-cameras-${width}.png`)
  await app.shot(shotCam)
  check('shot Settings Cameras', existsSync(shotCam), shotCam)
  const done = await app.ev(H + `
    const wiz = document.querySelector('[data-testid="hardware-setup-wizard"]');
    [...wiz.querySelectorAll('button')].find(e => e.textContent.trim() === 'Next: done')?.click();
    await wait(300);
    const ok = !!document.querySelector('[data-testid="hardware-setup-done"]') && /Done/.test(wiz.querySelector('[aria-current="step"]')?.textContent || '');
    [...wiz.querySelectorAll('button')].find(e => e.textContent.trim() === 'Back')?.click();
    await wait(300);
    return ok;
  `)
  check('Done shows review content and Back restores Cameras', done)
  const back = await app.ev(H + `
    const wiz = document.querySelector('[data-testid="hardware-setup-wizard"]');
    [...wiz.querySelectorAll('button')].find(e => e.textContent.trim() === 'Back')?.click();
    await wait(700);
    return { current: wiz.querySelector('[aria-current="step"]')?.textContent, active: document.querySelector('[data-settings-active]')?.getAttribute('data-settings-active') };
  `)
  check('Back from Cameras returns to MIDI', /MIDI controllers/.test(back.current || '') && back.active === 'audio-midi', back)
} finally {
  await app.stop().catch(() => {})
}

const failed = results.filter((r) => !r.pass)
console.log(failed.length ? `FAILED ${failed.length}/${results.length}` : `ALL PASSED ${results.length}`)
process.exit(failed.length ? 1 : 0)
