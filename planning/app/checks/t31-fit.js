const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom } }
const out = []
const sel = document.querySelector('select[aria-label=Size]')
const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
for (const res of ['1920x1080', '1080x1920', '1080x1080', '5120x1440', '3440x1440']) {
  setter.call(document.querySelector('select[aria-label=Size]'), res)
  document.querySelector('select[aria-label=Size]').dispatchEvent(new Event('change', { bubbles: true }))
  await sleep(800)
  const v = document.querySelector('.preview-view'), s = document.querySelector('.preview-stage'), t = document.querySelector('.transport')
  const vr = r(v), sr = r(s), tr = r(t)
  out.push({
    res: document.querySelector('select[aria-label=Size]')?.value, win: [innerWidth, innerHeight],
    stage: [sr.w, sr.h].map(Math.round), view: [vr.w, vr.h].map(Math.round), readout: document.querySelector('.zoom-readout')?.textContent,
    scroll: v.scrollWidth > v.clientWidth + 1 || v.scrollHeight > v.clientHeight + 1,
    inside: sr.x >= vr.x - 1 && sr.y >= vr.y - 1 && sr.r <= vr.r + 1 && sr.b <= vr.b + 1,
    transportInWin: tr.b <= innerHeight + 1,
    ratio: +(sr.w / sr.h).toFixed(3), want: +(res.split('x')[0] / res.split('x')[1]).toFixed(3)
  })
}
return out
