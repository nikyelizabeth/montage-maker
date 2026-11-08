const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const click = async (label) => {
  const b = [...document.querySelectorAll('button,[role=tab]')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(label))
  if (b) b.click()
  await sleep(500)
  return !!b
}
const out = {}
out.textTab = await click('Text')
out.intro = await click('Add intro')
out.outro = await click('Add outro')
out.addScene = await click('Add scene')
out.buttons = [...document.querySelectorAll('button,[role=tab]')].map((b) => b.textContent.trim() || b.getAttribute('aria-label')).filter(Boolean).slice(0, 80)
return out
