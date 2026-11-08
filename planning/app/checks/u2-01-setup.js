// Clicks through first-run setup (defaults, no protection) until the wizard is gone.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const modalBtns = () => [...document.querySelectorAll('.modal button')]
const log = []
for (let i = 0; i < 14 && document.querySelector('.modal'); i++) {
  const bs = modalBtns()
  const names = bs.map((b) => b.textContent.trim())
  log.push(names.join(' | '))
  const pick = bs.find((b) => /^(Finish|Done|Start|Get started)/i.test(b.textContent.trim()) && !b.disabled) ?? bs.find((b) => /^(Next|Continue|Skip)/i.test(b.textContent.trim()) && !b.disabled)
  if (!pick) break
  pick.click()
  await wait(600)
}
return { left: !!document.querySelector('.modal'), log }
