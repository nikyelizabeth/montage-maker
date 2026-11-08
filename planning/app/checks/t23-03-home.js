// Types the name in the prompt; the home page follows with the tile, initials and the auto-open choice.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const input = document.querySelector('.name-prompt input')
if (!input) return { pass: false, why: 'no prompt' }
setVal(input, 'Alex Rivera')
document.querySelector('.name-prompt button[type="submit"]').click()
for (let i = 0; i < 20 && !document.querySelector('.home-page'); i++) await sleep(200)
const tile = document.querySelector('.home-tile')
const r = {
  promptGone: !document.querySelector('.name-prompt'),
  name: tile?.querySelector('.home-name')?.textContent,
  initials: tile?.querySelector('.profile-avatar')?.textContent,
  tileFocused: document.activeElement === tile,
  autoOpen: !!document.querySelector('.home-auto input[type="checkbox"]'),
  appInert: document.querySelector('.app')?.inert ?? null,
  profile: await window.api.profile.get()
}
return { ...r, pass: r.promptGone && r.name === 'Alex Rivera' && r.initials === 'AR' && r.tileFocused && r.autoOpen && r.profile.displayName === 'Alex Rivera' }
