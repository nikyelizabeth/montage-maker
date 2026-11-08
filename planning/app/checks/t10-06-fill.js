// Under Fill (montage setting), framing starts from what the panel shows (the panel's shape) and pans
// at once, but never past the picture's edges; vertically there is nothing to cut on a 4:3 picture
// in a 640×720 panel. Esc. Then the fit setting is undone.
const H = window.__t10
await H.seek(3)
const sec = document.querySelector('[data-section="layout"]')
if (sec?.classList.contains('closed')) sec.querySelector('.section-toggle')?.click()
await H.wait(300)
const fill = [...document.querySelectorAll('[data-section="layout"] button')].find((b) => b.textContent.trim() === 'Fill')
if (!fill) return { pass: false, why: 'no Fill button' }
fill.click()
await H.wait(500)
const fitNow = H.proj().render.fitMode
await H.dbl(0.025, 0.45)
const open = !!H.layer()
const crop = () => H.clip0(H.eng().now()).crop ?? null
const res = { fitNow, open, hint: H.badge(), bar: H.bar() }
if (open) {
  await H.drag([0.25, 0.5], [0.26, 0.5])
  res.small = crop()
  await H.drag([0.25, 0.5], [0.49, 0.5], {}, 12)
  res.right = crop()
  await H.drag([0.49, 0.5], [0.01, 0.5], {}, 12)
  res.left = crop()
  await H.drag([0.25, 0.3], [0.25, 0.9], {}, 12)
  res.down = crop()
  await H.wait(100)
  res.shot = true
}
// Screenshot happens after return; keep framing open, the next check closes it.
const shape = (c) => c && +((c.w * 800) / (c.h * 720 / 720 * 600)).toFixed(3)
res.shapeRight = shape(res.right)
res.pass =
  fitNow === 'cover' && open && !res.hint.some((t) => /nothing to pan/.test(t)) &&
  !!res.small && Math.abs(res.small.w - (640 / 720) * (600 / 800)) < 0.002 && res.small.h === 1 &&
  res.right?.x === 0 && Math.abs(res.left?.x + res.left?.w - 1) < 0.0002 && res.down?.y === 0 && res.down?.h === 1 && Math.abs(res.shapeRight - 640 / 720) < 0.01
return res
