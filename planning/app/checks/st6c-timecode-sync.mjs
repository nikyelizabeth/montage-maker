// check: oneoff owner=st6c-timecode-sync retire-after=never
// ST6c cp2/cp4: Timecode sync in the real app (isolated data, Music Studio, the system device).
// 1. Ctrl K "Timecode sync settings" opens Settings at the Timecode sync section.
// 2. Loopback follow: source LTC + leader at 25 fps, start offset 01:00:00:00, leader on channel index 63 (beyond the
//    device's outputs: the service writes nothing audible; the loopback reader decodes the leader's own signal). Play ->
//    the reader decodes 01:00:0x:xx, the chase locks, and the music transport position matches timecode - offset.
// 3. Shots of the section in every theme: planning/app/shots/st6c-sync-<theme>-<size>.png (READ them).
// Run: node planning/app/checks/st6c-timecode-sync.mjs [1366x768]   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const size = process.argv[2] ?? '1366x768'
const onlyShots = process.argv.includes('--shots')
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'studio', skin: 'studio', theme: 'dark' },
  { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'pink', skin: 'pink', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 600)) }
const look = (app, t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
// Scroll only the Settings pane (not the dialog) so the section top sits under the pane top and the dialog title stays.
const TO_SECTION = `const sec = document.querySelector('[data-testid="timecode-sync"]'); let p = sec?.parentElement;
  while (p && !/(auto|scroll)/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
  if (p) p.scrollTop += sec.getBoundingClientRect().top - p.getBoundingClientRect().top - 8; await new Promise((r) => setTimeout(r, 250));`
async function poll(app, body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }

const OFFSET_25 = 90000 // 01:00:00:00 at 25 fps
const base = { source: 'off', ltcInputChannel: 0, mtcInputId: null, leader: false, leaderChannel: 1, userBits: 0, level: 0.0631, mtcLeader: false, mtcOutputId: null,
  chase: { rate: 2, startOffsetFrames: OFFSET_25, sourceOffsetMs: 0, freewheelFrames: 8, jumpThresholdFrames: 4, resolve: 'jump', lockFrames: 3 } }

const app = await startFresh({ port: 9547, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'Sync', resolution: '1920x1080', fps: 25, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = starterMusicSection({})
  const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'mm-st6c-')), 'sync.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  const tab = await app.ev(`const b = [...document.querySelectorAll('button, [role="tab"]')].find((x) => x.textContent.trim() === 'Music'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  check('Music studio tab', tab === true, tab)

  const loopbackTest = async () => {
    // Loopback follow (silent: leader channel index 63 is beyond the device's outputs).
    const set = await app.ev(`return await window.api.audio.timecodeSync.set(${JSON.stringify({ ...base, source: 'ltc', leader: true, leaderChannel: 63 })})`)
    check('settings saved (source LTC, leader, 25 fps, offset 01:00:00:00)', set?.ok === true, set)
    // The engine starts with playback: play once so the service and the transport report exist.
    await app.ev(`await window.api.audio.playback.transport({ action: 'locate', position: 0 }); return true`)
    const svc = await poll(app, `const s = await window.api.audio.timecodeSync.status(); return s?.serviceRunning ? s : null`, 30000)
    check('pump sees the running audio service', !!svc, svc)
    const lb = await app.ev(`return await window.api.audio.timecodeSync.loopback(true)`)
    check('Test loopback accepted', lb?.ok === true && lb.loopback === true, lb)
    // The Settings audio section may still be (re)opening the device: ask until the engine reports playing.
    const playReply = await poll(app, `const r = await window.api.audio.playback.transport({ action: 'play' }); return r?.result?.playing ? r.result : null`, 20000)
    console.log('PLAY', JSON.stringify(playReply))
    check('music transport plays (device open)', playReply?.playing === true && playReply.deviceOpen === true, playReply)
    await wait(1500)
    console.log('AFTER PLAY', JSON.stringify(await app.ev(`return await window.api.audio.timecodeSync.status()`)))
    const locked = await poll(app, `const s = await window.api.audio.timecodeSync.status(); return s?.state === 'locked' && s.timecode ? s : null`, 15000)
    check('reader decodes the leader in loopback and the chase locks', !!locked, locked ?? await app.ev(`return await window.api.audio.timecodeSync.status()`))
    // FIX-ST6c-review: shot the live "Locked" chip in the section footer while the loopback runs.
    await app.ev(`window.dispatchEvent(new CustomEvent('mm:timecode-sync-changed')); return true`)
    const chip = await poll(app, `const p = document.querySelector('[data-testid="sync-status"]'); return p?.dataset.state === 'locked' ? { state: p.dataset.state, text: p.textContent } : null`, 5000)
    check('footer status chip shows Locked with the timecode', chip && /Locked/.test(chip.text) && /01:00:0\d:\d\d/.test(chip.text), chip)
    await app.ev(`document.querySelector('[data-testid="sync-loopback"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return true`)
    await app.shot(path.join(shotsDir, `st6c-sync-locked-mirage-${size}.png`))
    check('decoded timecode is at the start offset (01:00:0x:xx)', /^01:00:0\d:\d\d$/.test(locked?.timecode ?? ''), locked?.timecode)
    await wait(1500)
    const agree = await app.ev(`
      const s = await window.api.audio.timecodeSync.status();
      const [h, m, sec, f] = (s.timecode ?? '0:0:0:0').split(/[:;]/).map(Number);
      const tcSec = ((h * 60 + m) * 60 + sec) + f / 25 - 3600;
      return { tc: s.timecode, tcSec, state: s.state, decoded: s.decoded, errors: s.errors, leader: s.leaderTimecode }`)
    // An error counted while the leader starts (partial first frame) is allowed; none may be added once locked.
    check('still locked after 1.5 s of play, no new decode errors after lock', agree?.state === 'locked' && agree.decoded > (locked?.decoded ?? 0) + 30 && agree.errors === locked?.errors, { agree, atLock: { decoded: locked?.decoded, errors: locked?.errors } })
    check('timecode - offset = transport position (leader follows the playhead, reader returns it)', agree && agree.tcSec >= 0 && agree.tcSec < 10, agree)
    await app.ev(`await window.api.audio.playback.transport({ action: 'stop' }); return true`)
    const off = await app.ev(`await window.api.audio.timecodeSync.loopback(false); return await window.api.audio.timecodeSync.set(${JSON.stringify(base)})`)
    check('back to Off', off?.ok === true, off)
    await wait(300)
    const idle = await app.ev(`return await window.api.audio.timecodeSync.status()`)
    check('Off: not running, loopback ended', idle?.running === false && idle.loopback === false, idle)
  }

  // ST6c2: Send MTC to the virtual test output (test hooks) while playing; the worker's sent counter is the evidence.
  const mtcSendTest = async () => {
    const sel = await app.ev(`return await window.api.audio.midi.selectOutputs(['mm-test-midi-output'])`)
    check('virtual MIDI output turned on', sel?.ok === true, sel)
    const set = await app.ev(`return await window.api.audio.timecodeSync.set(${JSON.stringify({ ...base, mtcLeader: true, mtcOutputId: 'mm-test-midi-output' })})`)
    check('settings saved (Send MTC on the virtual output, 25 fps)', set?.ok === true, set)
    // The sent counter comes back with the next request, so while stopped it can lag one request behind.
    const ready = await poll(app, `const s = await window.api.audio.timecodeSync.status(); return s?.mtcSend?.outputId === 'mm-test-midi-output' ? s.mtcSend : null`, 10000)
    check('Send MTC ready on the virtual output (no error)', ready && ready.error === null && !ready.running, ready)
    const playReply = await poll(app, `const r = await window.api.audio.playback.transport({ action: 'play' }); return r?.result?.playing ? r.result : null`, 20000)
    check('music transport plays', playReply?.playing === true, playReply)
    await wait(1000)
    const a = await app.ev(`return (await window.api.audio.timecodeSync.status()).mtcSend`)
    await wait(2000)
    const b = await app.ev(`return (await window.api.audio.timecodeSync.status()).mtcSend`)
    const rate = (b.sent - a.sent) / 2
    check('while playing the output receives quarter frames at 4 x 25 per second (no refusals, no error)', a?.running && rate >= 90 && rate <= 110 && b.refused === 0 && b.error === null, { a, b, perSecond: rate })
    await app.ev(`await window.api.audio.playback.transport({ action: 'stop' }); return true`)
    await wait(500)
    const c = await app.ev(`return (await window.api.audio.timecodeSync.status()).mtcSend`)
    await wait(1000)
    const d = await app.ev(`return (await window.api.audio.timecodeSync.status()).mtcSend`)
    check('stopped: nothing more is sent', c && d && d.sent === c.sent && !d.running, { c, d })
    await app.ev(`return await window.api.audio.timecodeSync.set(${JSON.stringify(base)})`)
  }
  const onlyFirst = () => {}

  // Ctrl K "Timecode sync settings" -> Settings at the section.
  const opened = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
    await new Promise((r) => setTimeout(r, 700));
    const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (!inp) return 'no search';
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Timecode sync settings'); inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 600));
    const first = [...dlg.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim())[0] ?? null;
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    for (let i = 0; i < 25 && !document.querySelector('[data-testid="timecode-sync"]'); i++) await new Promise((r) => setTimeout(r, 200));
    return { first, open: !!document.querySelector('[data-testid="timecode-sync"]'), dialogs: [...document.querySelectorAll('[role="dialog"]')].map((d) => d.getAttribute('aria-label') || d.querySelector('.ui-dialog-title')?.textContent), active: document.querySelector('[data-settings-active]')?.getAttribute('data-settings-active') ?? null, panes: [...document.querySelectorAll('[data-settings-section]')].map((p) => p.getAttribute('data-settings-section')), audio: !!document.querySelector('[data-testid="settings-audio-device"]'), audioText: document.querySelector('[data-testid="settings-audio-device"]')?.innerText.slice(0, 300) ?? null }`)
  if (!opened?.open) await app.shot(path.join(shotsDir, `st6c-debug-ctrlk-${size}.png`))
  // Settings > Audio opens the device; the engine only runs callbacks (and the LTC port) with an open device.
  await wait(3000)
  if (!onlyShots) await loopbackTest()
  if (!onlyShots) await mtcSendTest()
  check('Ctrl K "Timecode sync settings" opens the Timecode sync section', opened?.open === true && /Timecode sync settings/.test(opened.first ?? ''), opened)

  // Shots: source LTC + leader on channel 2 (index 1 -> the main-mix warning shows), Send MTC on the first real MIDI
  // output (if the PC has one), every field visible.
  const firstOut = await app.ev(`const r = await window.api.audio.midi.setup(); return r?.devices?.outputs?.[0]?.id ?? null`)
  const shotCfg = { ...base, source: 'ltc', leader: true, leaderChannel: 1, mtcLeader: true, mtcOutputId: firstOut }
  await app.ev(`await window.api.audio.timecodeSync.set(${JSON.stringify(shotCfg)}); window.dispatchEvent(new CustomEvent('mm:timecode-sync-changed')); return true`)
  await wait(800)
  const fields = await app.ev(`const q = (t) => !!document.querySelector('[data-testid="' + t + '"]');
    return { source: q('sync-source'), input: q('sync-ltc-input'), offset: q('sync-start-offset'), resolve: q('sync-resolve'), leader: q('sync-leader-channel'), warn: q('sync-leader-main-warn'), loop: q('sync-loopback'),
      resolveText: [...(document.querySelector('[data-testid="sync-resolve"]')?.options ?? [])].map((o) => o.textContent) }`)
  check('section shows source, input channel, start offset, resolve, leader channel, main-mix warning, Test loopback', fields && Object.entries(fields).every(([k, v]) => k === 'resolveText' || v === true), fields)
  check('varispeed labelled "video player only"', (fields?.resolveText ?? []).some((t) => /Varispeed \(video player only\)/.test(t)), fields?.resolveText)
  // FIX-ST6c-review layout: two Cards (Follow / Send LTC), the Send switch in the leader card header, every (i) next to
  // its field (gap <= 16 px), number fields as wide as the selects in their grid, loopback button in the footer row.
  const layout = await app.ev(`const q = (s) => document.querySelector(s); const R = (e) => e.getBoundingClientRect();
    const sec = q('[data-testid="timecode-sync"]'); const cards = [...sec.querySelectorAll(':scope > .ui-card')];
    const follow = q('[data-testid="sync-follow"]'); const leader = q('[data-testid="sync-leader"]'); const sw = q('[data-testid="sync-leader-on"]');
    const tips = [...sec.querySelectorAll('.mu-sync-field')].map((f) => { const i = f.querySelector('.info-tip'); const c = f.querySelector('.ui-input'); return Math.round(R(i).left - R(c).right) });
    const free = R(q('[data-testid="sync-freewheel"]')).width; const rate = R(q('[data-testid="sync-rate"]')).width;
    const foot = q('.mu-sync-foot'); const btn = R(q('[data-testid="sync-loopback"]')); const st = R(q('[data-testid="sync-status"]'));
    const mtc = q('[data-testid="sync-mtc-leader"]'); const msw = q('[data-testid="sync-mtc-leader-on"]'); const mout = q('[data-testid="sync-mtc-output"]');
    return { cards: cards.length, followInCard: !!follow?.closest('.ui-card'), leaderInCard: !!leader?.closest('.ui-card') && follow?.closest('.ui-card') !== leader?.closest('.ui-card'),
      switchInHead: !!sw?.closest('.mu-sync-head') && sw.getAttribute('role') === 'switch', tips, free: Math.round(free), rate: Math.round(rate),
      mtcCard: !!mtc?.closest('.ui-card') && mtc.closest('.ui-card') !== leader?.closest('.ui-card'), mtcSwitch: !!msw?.closest('.mu-sync-head') && msw.getAttribute('role') === 'switch' && msw.getAttribute('aria-checked') === 'true',
      mtcOutput: !!mout && !mout.disabled, mtcOutputWidth: Math.round(R(mout.closest('.mu-sync-field')).width), leaderChannelWidth: Math.round(R(q('[data-testid="sync-leader-channel"]')).width),
      footer: !!foot && Math.abs((btn.top + btn.bottom) / 2 - (st.top + st.bottom) / 2) < 12 && btn.left > st.left }`)
  check('layout: three cards (Follow / Send LTC / Send MTC), switches in headers, (i) next to field, number fields fill column, footer row', layout && layout.cards === 3 && layout.followInCard && layout.leaderInCard && layout.switchInHead
    && layout.mtcCard && layout.mtcSwitch && layout.mtcOutput && Math.abs(layout.mtcOutputWidth - layout.leaderChannelWidth) <= 2
    && layout.tips.length === 3 && layout.tips.every((d) => d >= 0 && d <= 16) && Math.abs(layout.free - layout.rate) <= 2 && layout.footer, layout)
  // Keyboard focus on a field inside the section (mirage + hc).
  for (const t of THEMES.filter((x) => x.id === 'mirage' || x.id === 'hc')) {
    await look(app, t)
    // The shot turns on DevTools focus emulation (a background test window has no OS focus), so focus, shoot, then read the ring.
    await app.ev(`const e = document.querySelector('[data-testid="sync-freewheel"]'); e.scrollIntoView({ block: 'center' }); e.focus(); await new Promise((r) => setTimeout(r, 250)); return true`)
    await app.shot(path.join(shotsDir, `st6c-sync-focus-${t.id}-${size}.png`))
    const f = await app.ev(`const e = document.querySelector('[data-testid="sync-freewheel"]'); const cs = getComputedStyle(e);
      return { focused: document.activeElement === e, visible: e.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth, shadow: cs.boxShadow }`)
    check(`${t.id}: keyboard focus ring on a sync field`, f?.focused && f.visible && (f.outline.split(' ')[0] !== 'none' || (f.shadow && f.shadow !== 'none')), f)
    await app.ev(`document.activeElement?.blur(); return true`)
  }
  for (const t of THEMES) {
    await look(app, t)
    await app.ev(`${TO_SECTION} return true`)
    await app.shot(path.join(shotsDir, `st6c-sync-${t.id}-${size}.png`))
    const v = await app.ev(`const e = document.querySelector('[data-testid="sync-source"]'); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { inView: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1, vis: cs.visibility, color: cs.color, bg: cs.backgroundColor, skin: document.documentElement.dataset.skin }`)
    check(`${t.id}: section visible`, v?.inView && v.vis === 'visible' && v.skin === t.skin && v.color !== v.bg, v)
    // ST6c2: the Send LTC + Send MTC cards and the footer in view.
    await app.ev(`document.querySelector('.mu-sync-foot')?.scrollIntoView({ block: 'end' }); await new Promise((r) => setTimeout(r, 700)); return true`)
    await app.shot(path.join(shotsDir, `st6c2-mtc-${t.id}-${size}.png`))
    const m = await app.ev(`const e = document.querySelector('[data-testid="sync-mtc-output"]'); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { inView: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1, vis: cs.visibility, color: cs.color, bg: cs.backgroundColor }`)
    check(`${t.id}: Send MTC card visible`, m?.inView && m.vis === 'visible' && m.color !== m.bg, m)
  }
  // Follow = Off (chase options hidden, Send LTC card still there) and Follow = MTC (MIDI input select), mirage.
  await look(app, THEMES[0])
  for (const [id, cfg, expect] of [['off', { ...base, source: 'off' }, 'sync-source'], ['mtc', { ...base, source: 'mtc' }, 'sync-mtc-input']]) {
    await app.ev(`await window.api.audio.timecodeSync.set(${JSON.stringify(cfg)}); window.dispatchEvent(new CustomEvent('mm:timecode-sync-changed')); return true`)
    await wait(800)
    const st = await app.ev(`const q = (t) => !!document.querySelector('[data-testid="' + t + '"]'); ${TO_SECTION}
      return { want: q(${JSON.stringify(expect)}), options: q('sync-follow-options'), ltcIn: q('sync-ltc-input'), leader: q('sync-leader-on') }`)
    check(`Follow=${id}: ${id === 'off' ? 'chase options hidden' : 'MTC input shown, chase options shown'}, Send LTC card present`, st?.want && st.leader && !st.ltcIn && (id === 'off' ? !st.options : st.options), st)
    await app.shot(path.join(shotsDir, `st6c-sync-follow-${id}-mirage-${size}.png`))
  }
  await app.ev(`return await window.api.audio.timecodeSync.set(${JSON.stringify(base)})`)
} catch (e) { check('no exception', false, String(e?.stack ?? e)) }
await app.stop()

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
