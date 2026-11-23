// check: regression owner=MC-switch-harness retire-after=never
// Multicam switch bar: patch a group (2 angles) + host clip into a COPY of a fixture project (no UI creates them yet), open it,
// bar shows with one button per angle; click angle 2 -> lane expands to angle 2 (effective arrangement), Ctrl+Z restores, redo,
// save, close, reopen -> switch survived; audio mode toggle sets `audioFrom` on the expanded clips.
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mc-switch-ui.mjs 1366x768
import { existsSync } from 'node:fs'
import path from 'node:path'
import { startFresh, wait, shotsDir as SHOTS } from './lib/fresh.mjs'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const tm = path.join(process.cwd(), 'planning', 'spikes', 'tm')
const clip2 = path.join(tm, 'videos', 'clip02.mp4')
if (!existsSync(clip2)) {
  console.log('FAIL missing fixture', clip2)
  process.exit(1)
}

const app = await startFresh({ port: 9497, env: { MM_TEST_WINDOW_SIZE: size } })
let fails = 0
const check = (name, ok, extra) => {
  console.log(ok ? 'PASS' : 'FAIL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 700))
  if (!ok) fails++
}

const HELPERS = `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clk = (e) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
const bar = () => document.querySelector('.tl-mc-bar');
const angleBtns = () => [...document.querySelectorAll('.tl-mc-angle')];
const clips = () => window.__mmPreview.project.arrangement.scenes[0].panels.flatMap((p) => p.clips);
const key = (k, extra) => window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, extra)));
`

const openTimeline = () =>
  app.ev(`${HELPERS}
const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim()));
if (adv) { clk(adv); await sleep(500); }
const tab = [...document.querySelectorAll('button,[role="tab"]')].find((b) => /^\\d?\\s*(Preview|Timeline)/.test((b.textContent || '').trim()));
if (tab) { clk(tab); await sleep(1000); }
return { tab: tab?.textContent?.trim() ?? null, bar: !!bar() };`)

try {
  await wait(1200)
  const file = await app.makeProject({ name: 'mcswitch', sceneLength: 6, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4' }] })
  await app.open(file)
  await wait(2000)
  const patched = await app.ev(`
const p = JSON.parse(JSON.stringify(window.__mmPreview.project));
// Use the stored (not the expanded) project: it is the same here because no host clip exists yet.
const a = p.arrangement;
const pa = a.scenes[0].panels.find((x) => x.mirrorOf === null) ?? a.scenes[0].panels[0];
const m1 = p.media.find((m) => m.kind === 'video');
m1.hasAudio = true; m1.naturalDuration = 10;
const m2 = { ...JSON.parse(JSON.stringify(m1)), id: m1.id + '-cam2', path: ${JSON.stringify(clip2)}, name: 'clip02.mp4' };
p.media.push(m2);
a.multicam = [{ id: 'mc1', name: 'Show', angles: [{ id: 'a1', sourceId: m1.id, label: 'Wide', offset: 0 }, { id: 'a2', sourceId: m2.id, label: 'Close', offset: 0.5 }, { id: 'a3', sourceId: 'gone-src', label: 'Spare', offset: 0 }], referenceAudioAngleId: 'a1', switches: [] }];
const c = pa.clips[0];
pa.clips = [{ ...c, sourceId: m1.id, start: 0, in: 0, duration: 6, multicamRef: 'mc1' }];
pa.itemCount = 1;
p.requires = Array.from(new Set([...(p.requires ?? []), 'multicam']));
await window.api.saveProject(p, { filePath: ${JSON.stringify(file)} });
return { media: p.media.length, clip: pa.clips[0].id };`)
  check('patched group + host clip saved', patched?.media === 2, patched)

  await app.open(file)
  await wait(2500)
  const tl = await openTimeline()
  console.log('timeline', JSON.stringify(tl))
  const vis = await app.ev(`${HELPERS} return { bar: !!bar(), buttons: angleBtns().map((b) => b.textContent.trim()), pressed: angleBtns().map((b) => b.getAttribute('aria-pressed') ?? b.className.includes('selected')), name: document.querySelector('.tl-mc-name')?.textContent, audio: document.querySelector('.tl-mc-audio')?.textContent };`)
  check('switch bar visible with one button per angle', vis?.bar && vis.buttons.length === 3 && vis.buttons[0] === 'Wide' && vis.buttons[1] === 'Close', vis)
  const gapState = await app.ev(`${HELPERS} const b = angleBtns(); return { ready: b[1]?.getAttribute('data-angle-state'), gap: b[2]?.getAttribute('data-angle-state'), gapText: b[2]?.textContent, gapTitle: b[2]?.title, gapClass: b[2]?.className, readyClass: b[1]?.className };`)
  check('an angle with no source looks different from a ready one (state, label, tooltip reason)', gapState?.ready === 'ready' && gapState?.gap === 'absent' && /missing/.test(gapState?.gapText ?? '') && /no source/.test(gapState?.gapTitle ?? '') && gapState?.gapClass !== gapState?.readyClass, gapState)
  const s1 = path.join(SHOTS, `mc-switch-bar-${size}.png`)
  await app.shot(s1)
  check('shot bar', existsSync(s1), s1)

  const lane = `${HELPERS} return clips().map((c) => ({ src: c.sourceId, start: +c.start.toFixed(3), dur: +c.duration.toFixed(3), in: +(c.in ?? 0).toFixed(3), mc: c.multicamRef ?? null, audioFrom: c.audioFrom ?? null }));`
  const before = await app.ev(lane)
  const srcIds = await app.ev(`${HELPERS} return window.__mmPreview.project.media.map((m) => m.id)`)
  const cam2 = srcIds.find((i) => i.endsWith('-cam2'))

  await app.ev(`${HELPERS} clk(angleBtns()[1]); await sleep(900); return true`)
  const after = await app.ev(lane)
  check('click angle 2: lane expanded and plays angle 2', after.length >= 1 && after.every((c) => !c.mc) && after.some((c) => c.src === cam2), { before, after })
  const s2 = path.join(SHOTS, `mc-switch-angle2-${size}.png`)
  await app.shot(s2)

  await app.ev(`${HELPERS} key('z', { code: 'KeyZ', ctrlKey: true }); await sleep(800); return true`)
  const undone = await app.ev(lane)
  check('Ctrl+Z restores the previous lane', JSON.stringify(undone) === JSON.stringify(before), { before, undone })
  await app.ev(`${HELPERS} key('y', { code: 'KeyY', ctrlKey: true }); await sleep(800); return true`)
  const redone = await app.ev(lane)
  check('redo brings angle 2 back', JSON.stringify(redone) === JSON.stringify(after), { after, redone })

  // Save through the same path the app uses, then close and reopen.
  await app.ev(`${HELPERS} key('s', { code: 'KeyS', ctrlKey: true }); await sleep(1500); return true`)
  await app.open(file)
  await wait(2500)
  await openTimeline()
  const reopened = await app.ev(`${HELPERS}
const sw = window.__mmPreview.project.arrangement.multicam?.[0]?.switches ?? null;
return { lane: clips().map((c) => c.sourceId), multicam: window.__mmPreview.project.arrangement.multicam ?? null, sw };`)
  check('switch survived save + reopen', reopened?.lane?.includes(cam2), reopened)

  const mode = await app.ev(`${HELPERS}
const btn = document.querySelector('.tl-mc-audio'); const label0 = btn?.textContent;
const af0 = clips().map((c) => c.audioFrom ?? null);
clk(btn); await sleep(900);
const af = clips().map((c) => c.audioFrom ?? null);
return { label0, label1: document.querySelector('.tl-mc-audio')?.textContent, af0, af };`)
  check('audio mode toggle flips the label', mode?.label0 !== mode?.label1, mode)
  check('reference mode: picture on angle 2 keeps sound from the reference (audioFrom set); follow mode: none', mode?.af0?.some((x) => x && x.sourceId) && !mode?.af?.some((x) => x), mode)
  const s3 = path.join(SHOTS, `mc-switch-audio-${size}.png`)
  await app.shot(s3)
  check('shots saved', existsSync(s2) && existsSync(s3), [s2, s3])
} finally {
  await app.stop()
}

if (fails) {
  console.log('mc-switch-ui FAIL', fails)
  process.exit(1)
}
console.log('mc-switch-ui ok')
process.exit(0)
