const H = window.__t32
const wait = H.wait
const step = [...document.querySelectorAll('button')].find((b) => /^4\s*Preview/.test(b.textContent.trim()))
step?.click()
await wait(1200)
if (!document.querySelector('.layer-handles')) return { step: !!step, noHandles: true, buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40) }
document.querySelector('.preview-stage')?.scrollIntoView({ block: 'center' })
await wait(500)
await H.seek(1)
await H.clickPic(0.25, 0.25)
const card = document.querySelector('.panel-card')
return {
  step: !!step,
  inputs: [...(card?.querySelectorAll('input') ?? [])].map((i) => i.type),
  buttons: [...(card?.querySelectorAll('button') ?? [])].map((b) => b.textContent.trim()),
}
