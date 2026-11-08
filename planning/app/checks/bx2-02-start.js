// BX2: open the sheet (shot taken at the end shows it), press Start; dialog closes at once, then Library/Jobs respond while the job runs.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Browser')?.click(); await wait(800)
const s0 = await window.api.browser.get()
await window.api.browser.do('go', { id: s0.state.active, text: 'http://127.0.0.1:9355/' }); await wait(2000)
await window.api.browser.do('testMenu', { id: 'media:convert', srcUrl: 'http://127.0.0.1:9355/clip.mp4', mediaType: 'video' })
await wait(800)
if (find('I understand')) { find('I understand').click(); await wait(800) }
const out = { sheetOpen: !!document.querySelector('.browser-sheet') }
const lab = (re) => [...document.querySelectorAll('.modal label')].find((l) => re.test(l.textContent))
const dl = lab(/Save normal files/)?.querySelector('input'); if (dl?.checked) dl.click(); await wait(200)
const li = lab(/Add to the Library/)?.querySelector('input'); if (li && !li.checked) li.click(); await wait(300)
for (let i = 0; i < 4; i++) { const x = lab(/Add to the Library/)?.querySelector('input'); if (x && !x.checked) { x.click(); await wait(500) } }
out.boxes = [...document.querySelectorAll('.modal input[type="checkbox"]')].map((i) => [i.closest('label')?.textContent.trim().slice(0, 40), i.checked, i.disabled])
out.destText = document.querySelector('.modal')?.innerText.replace(/\s+/g, ' ').slice(0, 800)
return out
const t0 = performance.now()
find('Start')?.click()
while (document.querySelector('.browser-sheet') && performance.now() - t0 < 5000) await wait(20)
out.closeMs = Math.round(performance.now() - t0)
out.sheetClosed = !document.querySelector('.browser-sheet')
out.err = document.querySelector('.modal [role="alert"]')?.textContent ?? null
const timed = async (n) => { const b = find(n); const a = performance.now(); b?.click(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - a) }
out.libraryMs = await timed('Library'); await wait(500)
out.jobsMs = await timed('Jobs'); await wait(1500)
out.jobsText = document.body.innerText.match(/Extract & Convert[^\n]*/)?.[0] ?? null
await wait(8000)
out.libraryMs2 = await timed('Library'); await wait(800)
out.libraryHasClip = /clip/i.test(document.body.innerText)
return out
