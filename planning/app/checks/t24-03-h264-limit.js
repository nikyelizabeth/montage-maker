// T24: the Export dialog at 5120×1440 with MP4 · H.264 on NVENC says it goes up to 4,096 and suggests HEVC/AV1,
// Export is disabled until "Encode this export on the CPU" is ticked; HEVC clears the message. Custom size:
// an odd width shows the even-number message and leaves the size alone; 3440×1440 typed is applied.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const proj = () => window.__mmPreview.project
const setVal = (el, v) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}
const exportBtn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Export' && !b.closest('.modal'))
exportBtn.click()
await wait(1500)
const dlg = document.querySelector('.modal.export-dialog')
if (!dlg) return { pass: false, why: 'no export dialog' }
const radio = (label) => [...dlg.querySelectorAll('.format-row')].find((r) => r.textContent.includes(label))?.querySelector('input')
radio('MP4 · H.264')?.click()
await wait(800)
const go = () => [...dlg.querySelectorAll('button.primary')].find((b) => /^Export/.test(b.textContent.trim()))
const limitText = () => dlg.querySelector('.export-limit .warn-text')?.textContent ?? null
const r = { res: proj().render.resolution, format: proj().render.format }
r.h264 = { message: limitText(), disabled: go().disabled, title: go().title }
const cpu = dlg.querySelector('.export-limit input[type=checkbox]')
cpu?.click()
await wait(400)
r.cpuTicked = { disabledAfter: go().disabled, why: go().title }
cpu?.click()
await wait(300)
// Leave it showing for the screenshot: H.264 + 5120 with the message.
const shotState = { message: limitText() }
// HEVC: no limit message.
radio('MP4 · HEVC')?.click()
await wait(800)
r.hevc = { format: proj().render.format, message: limitText() }
// Custom size: odd width rejected with a message, then a valid size applied.
const size = dlg.querySelector('select[aria-label="Size"]')
setVal(size, 'custom')
await wait(300)
const w = dlg.querySelector('input[aria-label="Width"]')
const h = dlg.querySelector('input[aria-label="Height"]')
setVal(w, '5121')
await wait(300)
r.custom = { problem: dlg.querySelector('.custom-resolution [role=alert]')?.textContent ?? null, res: proj().render.resolution }
setVal(w, '3440')
await wait(300)
setVal(h, '1440')
await wait(500)
r.custom.applied = proj().render.resolution
r.custom.orientation = dlg.querySelector('[aria-label="Orientation"] .active')?.textContent ?? null
// Back to 5120×1440, H.264 for the screenshot.
setVal(dlg.querySelector('select[aria-label="Size"]'), '5120x1440')
radio('MP4 · H.264')?.click()
await wait(800)
dlg.querySelector('.export-limit')?.scrollIntoView({ block: 'center' })
r.final = { res: proj().render.resolution, message: limitText(), shotState }
r.pass =
  r.res === '5120x1440' && /4,096/.test(r.h264.message ?? '') && /HEVC or AV1/.test(r.h264.message ?? '') && r.h264.disabled && !r.cpuTicked.disabledAfter &&
  r.hevc.format === 'mp4-hevc' && r.hevc.message === null && /even/.test(r.custom.problem ?? '') && r.custom.res === '5120x1440' && r.custom.applied === '3440x1440' &&
  r.final.res === '5120x1440' && /4,096/.test(r.final.message ?? '')
return r
