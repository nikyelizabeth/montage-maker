// BX: right-click video -> Extract & Convert (test hook drives chooseMenu): is the dialog visible, in front, focused?
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
const r = await window.api.browser.do('testMenu', { id: 'media:convert', srcUrl: 'http://127.0.0.1:9355/clip.mp4', mediaType: 'video' })
await wait(1000)
const notice = !!btn('I understand')
if (notice) { btn('I understand').click(); await wait(800) }
const m = document.querySelector('.modal-backdrop .modal')
const rect = m?.getBoundingClientRect()
const top = rect ? document.elementFromPoint(rect.x + 30, rect.y + 30) : null
return {
  r, notice,
  inFront: !!(top && m.contains(top)),
  focused: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName,
  source: document.querySelector('[data-testid="media-dialog-source"]')?.textContent,
  formats: [...document.querySelectorAll('select[aria-label="Format"] option')].map((o) => o.value),
  text: m?.innerText.replace(/\s+/g, ' ').slice(0, 600),
  hiddenMsg: !!document.querySelector('.browser-start')
}
