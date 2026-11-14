// check: regression owner=qa-ui retire-after=never
// Diagnostic for qa-ui "not reachable" surfaces: dumps the header/nav DOM after opening a project and after going Home.
import { startFresh, wait } from './lib/fresh.mjs'
const app = await startFresh({ port: 9470, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1' } })
try {
  const f = await app.makeProject({ name: 'diag', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }], sceneLength: 4 })
  await app.open(f)
  await wait(2000)
  const dump = `return JSON.stringify({ nav: !!document.querySelector('nav[aria-label="Workspace"]'), navBtns: [...document.querySelectorAll('nav[aria-label="Workspace"] button')].map((b) => b.textContent.trim()), headerBtns: [...document.querySelectorAll('header button[aria-label]')].map((b) => b.getAttribute('aria-label')).slice(0, 25), studio: [...document.querySelectorAll('[data-studio]')].map((b) => b.dataset.studio + (b.disabled ? ':disabled' : '')), dialogs: document.querySelectorAll('[role=dialog]').length })`
  console.log('after open:', await app.ev(dump))
  console.log('page menu:', await app.ev(`const t = [...document.querySelectorAll('header button[aria-label]')].find((x) => /^Page:/i.test(x.getAttribute('aria-label'))); t.click(); await new Promise((r) => setTimeout(r, 500)); const r = [...document.querySelectorAll('[role^="menuitem"]')].map((x) => x.textContent.trim()); document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return JSON.stringify(r)`))
  await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 600)); const i = document.querySelector('input[aria-label="Search commands"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Home'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const o = [...document.querySelectorAll('[role="option"]')].find((x) => /^Home/i.test(x.textContent.trim())); o?.click(); await new Promise((r) => setTimeout(r, 1200)); return !!o`)
  console.log('after home:', await app.ev(dump))
} finally { await app.stop().catch(() => {}) }
