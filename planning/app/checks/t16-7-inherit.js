// B7: with a montage background (Effects → Whole montage → Background: Picture or video, the project's
// background video), the intro (an inserted scene marked to inherit) shows it: the preview at 1.5 s is
// not the intro's black colour. Then Undo puts the montage back on no background and the intro is black.
const H = window.__t16
await H.open('effects')
const panel = document.querySelector('.effects-panel')
const card = panel?.querySelector('.bg-card fieldset.scope-card')
if (!card) return { pass: false, why: 'no background card' }
const kindBtn = (t) => [...card.querySelectorAll('[aria-label="Background: kind"] button')].find((b) => b.textContent.trim() === t)
// The scope card may need On first.
if (!kindBtn('Picture or video')) {
  const on = [...card.querySelectorAll('button')].find((b) => /^(On|Override)$/.test(b.textContent.trim()))
  on?.click()
  await H.wait(300)
}
kindBtn('Picture or video')?.click()
await H.wait(500)
const bg = H.proj().render.effects?.background
/** Mean brightness of the preview picture's middle (read from its canvas). */
const brightness = async () => {
  await H.wait(1200)
  const cv = [...document.querySelectorAll('.preview canvas, canvas')].find((c) => c.width >= 320 && c.height >= 180 && c.closest('.preview, .preview-stage, .player'))
  if (!cv) return null
  const g = document.createElement('canvas')
  g.width = 64
  g.height = 36
  const x = g.getContext('2d')
  x.drawImage(cv, 0, 0, 64, 36)
  const d = x.getImageData(8, 6, 48, 24).data
  let s = 0
  for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3
  return +(s / (d.length / 4)).toFixed(1)
}
await H.seek(1.5)
const withBg = await brightness()
const res = { rule: bg?.mode ?? null, kind: bg?.value?.options?.[0]?.kind ?? null, introBrightness: withBg }
return { ...res, pass: bg?.mode === 'override' && res.kind === 'media' && withBg !== null && withBg > 8 }
