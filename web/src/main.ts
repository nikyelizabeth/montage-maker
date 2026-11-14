// Mirage Web Quick flow (prototype): Add media -> timing -> preview -> export. Local only.
import { installNetGuard } from './netGuard'
import type { QuickClip } from './quickPlan'
import { clampSeconds } from './quickPlan'
import { MediaStore, openOpfs } from './storage'
import { QUICK_PRESETS, WebPlatform } from './webPlatform'

const guard = installNetGuard(window)
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T

interface Probe {
  guardBlocked: string[]
  sealedFiles: number
  exportBytes: number
  exportMs: number
  exportUrl: string
  error: string
}
const probe: Probe = { guardBlocked: guard.blocked, sealedFiles: 0, exportBytes: 0, exportMs: 0, exportUrl: '', error: '' }
;(window as unknown as { __mirage: Probe }).__mirage = probe

async function start(): Promise<void> {
  const key = crypto.getRandomValues(new Uint8Array(32)) // session key; a real profile key store is a later task
  const domain = crypto.getRandomValues(new Uint8Array(16))
  const dir = await openOpfs()
  const platform = new WebPlatform(new MediaStore(dir, key, domain))
  let clips: QuickClip[] = []

  const status = (t: string): void => { $('status').textContent = t }

  async function preview(): Promise<void> {
    const c = $<HTMLCanvasElement>('preview')
    const ctx = c.getContext('2d')!
    if (!clips.length) { ctx.clearRect(0, 0, c.width, c.height); return }
    const bmp = await platform.loadBitmap(clips[0].id)
    WebPlatform.drawContain(ctx, bmp, c.width, c.height)
    bmp.close()
  }

  function renderList(): void {
    const ol = $('clips')
    ol.textContent = ''
    clips.forEach((c, i) => {
      const li = document.createElement('li')
      const name = document.createElement('span')
      name.textContent = c.name
      const sec = document.createElement('input')
      sec.type = 'number'; sec.min = '0.5'; sec.max = '30'; sec.step = '0.5'; sec.value = String(c.seconds)
      sec.setAttribute('aria-label', 'Seconds for ' + c.name)
      sec.onchange = () => { c.seconds = clampSeconds(Number(sec.value)); sec.value = String(c.seconds) }
      const rm = document.createElement('button')
      rm.type = 'button'; rm.textContent = 'Remove'
      rm.onclick = async () => { await platform.removeMedia(c.id); clips.splice(i, 1); probe.sealedFiles--; renderList(); void preview() }
      li.append(name, sec, rm)
      ol.append(li)
    })
  }

  $<HTMLInputElement>('pick').onchange = async (ev) => {
    const input = ev.target as HTMLInputElement
    const files = await Promise.all(Array.from(input.files ?? []).map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })))
    clips = clips.concat(await platform.addMedia(files))
    probe.sealedFiles += files.length
    renderList()
    await preview()
    status(clips.length + ' clip(s) ready')
  }

  $('export').onclick = async () => {
    try {
      probe.error = ''
      const t0 = performance.now()
      const preset = QUICK_PRESETS[$<HTMLSelectElement>('preset').value]
      const bytes = await platform.exportQuick(clips, preset, (d, t) => { if (d % 15 === 0 || d === t) status('Exporting ' + d + '/' + t) })
      probe.exportMs = Math.round(performance.now() - t0)
      probe.exportBytes = bytes.length
      const a = $<HTMLAnchorElement>('download')
      a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'video/mp4' }))
      a.download = 'mirage-web-export.mp4'
      a.hidden = false
      probe.exportUrl = a.href
      status('Export done: ' + bytes.length + ' bytes')
    } catch (e) {
      probe.error = String(e)
      status('Export failed: ' + probe.error)
    }
  }
}

start().catch((e) => { probe.error = String(e); $('status').textContent = String(e) })
