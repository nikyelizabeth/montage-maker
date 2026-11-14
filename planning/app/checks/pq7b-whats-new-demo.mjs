// check: oneoff owner=pq7b-whats-new-demo retire-after=never
// PQ-7b: Help > What's new opens the licence-clean music demo as an unsaved Music Studio copy.
// Isolated MM_DATA under %TEMP%. Screenshots: planning/app/shots/pq7b-*.png.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/pq7b-whats-new-demo.mjs
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-pq7b-'))
mkdirSync(scratch, { recursive: true })
const priorFile = path.join(scratch, 'prior-saved.montage.json')
const mixWav = path.join(scratch, 'Demo mix.wav')
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex')

const out = { checks: {}, shots: [], limits: [] }
const ok = (name, pass, detail) => {
  out.checks[name] = { pass: !!pass, detail }
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

const fire = `const fire = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };`
const openWhatsNew = (app) =>
  app.ev(
    `
${fire}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const exact = (t) => [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => b.textContent.trim() === t);
const starts = (t) => [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => b.textContent.trim().startsWith(t));
let help = exact('Help');
if (!help) {
  const menu = document.querySelector('button[aria-label="Menu"]');
  fire(menu); await wait(400);
  help = exact('Help') ?? starts('Help');
}
fire(help); await wait(600);
const item = starts("What's new") ?? starts('What’s new');
fire(item); await wait(1200);
const dlg = document.querySelector('[role="dialog"], .modal');
const list = [...(dlg?.querySelectorAll('[data-testid="whats-new-list"] li') ?? [])].map((li) => li.textContent.trim());
const demoBtn = dlg?.querySelector('[data-testid="whats-new-demo"]');
return {
  help: !!help,
  item: !!item,
  dialog: !!dlg,
  title: dlg?.querySelector('h2')?.textContent?.trim() ?? null,
  items: list,
  demoLabel: demoBtn?.textContent?.trim() ?? null,
  text: (dlg?.innerText ?? '').slice(0, 900)
};`,
    30000
  )

const peakOf = (buf) => {
  const channels = buf.readUInt16LE(22)
  const bits = buf.readUInt16LE(34)
  const bytes = bits / 8
  const dataAt = 44
  const frames = Math.floor((buf.length - dataAt) / (channels * bytes))
  let peak = 0
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const v = Math.abs(buf.readIntLE(dataAt + (i * channels + c) * bytes, bytes))
      if (v > peak) peak = v
    }
  }
  return { peak, peakNorm: peak / 2 ** (bits - 1), frames, channels, bits }
}

const app = await startFresh({
  port: 9407,
  env: {
    MM_FLAG_MUSIC_STUDIO: '1',
    MM_TEST_WINDOW_SIZE: '1440x900',
    MM_TEST_SAVEAS_PATH: priorFile,
    MM_TEST_SAVE_WAV: mixWav
  }
})

try {
  await wait(1200)

  // Prior saved project: New Music Project, save, hash (must stay byte-identical after the demo opens).
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2200)); return true`)
  await app.ev(
    `
const el = document.querySelector('[data-testid="arrangement"]') ?? document.body;
el.focus();
el.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', ctrlKey: true, bubbles: true, cancelable: true }));
await new Promise((r) => setTimeout(r, 1600));
return (await window.api.getSession())?.filePath ?? null;`,
    30000
  )
  // If Ctrl+S did not land on the hook path, save explicitly.
  if (!existsSync(priorFile)) {
    await app.ev(
      `const s = await window.api.getSession(); const file = await window.api.saveProject(s.project, { filePath: ${JSON.stringify(priorFile)} }); return file;`,
      30000
    )
  }
  ok('0 prior project file exists', existsSync(priorFile), priorFile)
  const hashBefore = existsSync(priorFile) ? sha(priorFile) : null
  ok('0b prior project hashed', !!hashBefore, hashBefore)

  // 1. Help > What's new…
  const dlg = await openWhatsNew(app)
  ok('1a Help > What\'s new opens dialog', dlg.dialog && dlg.help && dlg.item, dlg)
  const wantTitles = ['Instrument tracks', 'MIDI clips', 'Pop-out windows for Music Studio', 'Send feedback']
  const haveTitles = (dlg.items ?? []).map((t) => t.split(' — ')[0]?.trim())
  ok('1b four What\'s new items present', wantTitles.every((t) => haveTitles.includes(t)) && haveTitles.length === 4, { haveTitles, items: dlg.items })
  ok('1c Open demo project button', dlg.demoLabel === 'Open demo project', dlg.demoLabel)
  const shotDlg = path.join(shotsDir, 'pq7b-whats-new-dialog.png')
  await app.shot(shotDlg)
  out.shots.push(shotDlg)

  // Open demo
  const opened = await app.ev(
    `
const btn = document.querySelector('[data-testid="whats-new-demo"]');
btn?.click();
await new Promise((r) => setTimeout(r, 2200));
const s = await window.api.getSession();
const tracks = (s.project?.music?.tracks ?? []).map((t) => ({ id: t.id, name: t.name, type: t.type, preset: t.instrument?.preset ?? null }));
const midiClips = (s.project?.music?.midi?.clips ?? []).map((c) => ({ id: c.id, trackId: c.trackId, notes: c.notes?.length ?? 0 }));
const uiTracks = [...document.querySelectorAll('[data-testid="arr-track-select"]')].map((b) => b.textContent.trim());
const uiClips = document.querySelectorAll('[data-testid="arr-midi-clip"]').length;
const notice = document.body.innerText.includes('Demo project opened');
return {
  filePath: s.filePath ?? null,
  title: document.title,
  tracks,
  midiClips,
  uiTracks,
  uiClips,
  arrangement: !!document.querySelector('[data-testid="arrangement"]'),
  musicStudio: !!document.querySelector('[data-studio="music"][aria-current="true"], [data-studio="music"].active, [data-page="music"]'),
  studioHint: [...document.querySelectorAll('[data-studio], [data-page]')].slice(0, 8).map((e) => ({ k: e.getAttribute('data-studio') || e.getAttribute('data-page'), t: e.textContent.trim().slice(0, 40), cur: e.getAttribute('aria-current') })),
  notice,
  dialogGone: !document.querySelector('[role="dialog"], .modal')
};`,
    30000
  )
  ok('2a demo dialog closed', opened.dialogGone, opened)
  ok('2b no file path on session', opened.filePath == null, opened.filePath)
  ok(
    '2c title carries no path',
    !/[\\/]|\.montage|\.mmproj|[A-Z]:/i.test(opened.title ?? ''),
    opened.title
  )
  const names = (opened.tracks ?? []).map((t) => t.name)
  ok('2d Keys and Bass instrument tracks', names.includes('Keys') && names.includes('Bass') && opened.tracks.every((t) => t.type === 'instrument'), opened.tracks)
  ok(
    '2e MIDI clips on Keys and Bass',
    (opened.midiClips ?? []).some((c) => c.trackId === 'demo-keys' && c.notes > 0) &&
      (opened.midiClips ?? []).some((c) => c.trackId === 'demo-bass' && c.notes > 0),
    opened.midiClips
  )
  ok(
    '2f UI shows Keys/Bass and MIDI clips',
    (opened.uiTracks ?? []).some((t) => /^Keys/.test(t)) &&
      (opened.uiTracks ?? []).some((t) => /^Bass/.test(t)) &&
      opened.uiClips >= 2 &&
      opened.arrangement,
    { uiTracks: opened.uiTracks, uiClips: opened.uiClips, arrangement: opened.arrangement, studioHint: opened.studioHint }
  )
  const shotStudio = path.join(shotsDir, 'pq7b-music-demo.png')
  await app.shot(shotStudio)
  out.shots.push(shotStudio)

  // Prior file unchanged
  const hashAfter = existsSync(priorFile) ? sha(priorFile) : null
  ok('3 prior project byte-identical after demo', !!hashBefore && hashBefore === hashAfter, { hashBefore, hashAfter })

  // Checkpoint 2: play briefly (meter if the service is up) + offline Mix as WAV must be non-silent.
  const play = await app.ev(
    `
const play = document.querySelector('[data-testid="transport-play"]');
play?.click();
await new Promise((r) => setTimeout(r, 1800));
const peak = document.querySelector('[data-testid="transport-meter"]')?.getAttribute('data-peak-db');
const err = document.querySelector('[data-testid="transport-error"]')?.textContent ?? null;
const time = document.querySelector('[data-testid="transport-time"]')?.textContent ?? null;
document.querySelector('[data-testid="transport-stop"]')?.click();
await new Promise((r) => setTimeout(r, 400));
return { peak, err, time, played: !!play };`,
    20000
  )
  const audible = play.peak != null && play.peak !== '-inf' && Number(play.peak) > -60
  if (audible) {
    ok('4a transport meter shows Keys/Bass level while playing', true, play)
  } else {
    out.limits.push('Live meter peak not confirmed (audio service may be idle or meter silent); offline render still required.')
    ok('4a transport play invoked (meter optional)', play.played, play)
  }

  // Same File > Export ▸ Mix as pattern as qb-music-1 / daw-d18-journey.
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  const mixOpened = await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as')); if (!b) return { ok: false, items: [...document.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim()).slice(0, 20) }; b.click(); await new Promise((r) => setTimeout(r, 700)); return { ok: !!document.querySelector('[data-testid="render-mix-dialog"]'), label: b.textContent.trim() }`)
  ok('4b Mix as WAV dialog started', !!mixOpened?.ok, mixOpened)
  const beforeJobs = await app.ev(`return (await window.api.jobs.list()).filter((x) => x.type === 'audio-render').length`)
  if (mixOpened?.ok) {
    await app.ev(`
document.querySelector('[data-testid="export-view-advanced"]')?.click();
await new Promise((r) => setTimeout(r, 200));
const s = document.querySelector('[data-testid="render-bits"]');
if (s) { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, 'wav24'); s.dispatchEvent(new Event('change', { bubbles: true })); }
document.querySelector('[data-testid="render-start"]')?.click();
await new Promise((r) => setTimeout(r, 500));
return true`)
    let jobs = null
    for (let i = 0; i < 80; i++) {
      jobs = await app.ev(`return (await window.api.jobs.list()).filter((x) => x.type === 'audio-render').slice(${beforeJobs}).map((x) => ({ status: x.status, error: x.error ?? null }))`)
      if (jobs.length && jobs.every((j) => ['done', 'completed', 'succeeded', 'failed', 'cancelled'].includes(j.status))) break
      await wait(400)
    }
    ok('4b2 Mix as WAV job finished', Array.isArray(jobs) && jobs.length >= 1 && jobs.every((j) => j.status === 'done'), jobs)
  } else {
    ok('4b2 Mix as WAV job finished', false, 'dialog did not open')
  }
  const wavOk = existsSync(mixWav)
  let wavInfo = null
  if (wavOk) {
    wavInfo = peakOf(readFileSync(mixWav))
    wavInfo.sha256 = sha(mixWav)
  }
  ok('4c offline demo render exists', wavOk, mixWav)
  ok('4d offline demo render is non-silent', !!wavInfo && wavInfo.peakNorm > 0.001, wavInfo)
  const shotMix = path.join(shotsDir, 'pq7b-demo-after-mix.png')
  try {
    await app.shot(shotMix)
    out.shots.push(shotMix)
  } catch {
    /* shot optional after mix */
  }
} catch (e) {
  ok('script ran to the end', false, e?.message ?? String(e))
  try {
    await app.shot(path.join(shotsDir, 'pq7b-fail.png'))
  } catch {
    /* ignore */
  }
} finally {
  await app.stop()
}

writeFileSync(path.join(scratch, 'pq7b-result.json'), JSON.stringify(out, null, 2))
const failed = Object.entries(out.checks).filter(([, v]) => !v.pass)
console.log(failed.length ? `FAILED: ${failed.map(([k]) => k).join(', ')}` : `ALL ${Object.keys(out.checks).length} CHECKS PASSED`)
console.log(JSON.stringify({ shots: out.shots, limits: out.limits }, null, 2))
process.exitCode = failed.length ? 1 : 0
