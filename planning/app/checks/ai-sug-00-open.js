// AI-SUG: report state; click the profile card if the home page is showing.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const card = [...document.querySelectorAll('button, [role=button]')].find((b) => b.textContent.includes('Tester'))
if (card && document.body.innerText.includes("Choose who's using")) { card.click(); await wait(2500) }
return { body: document.body.innerText.slice(0, 200), scenes: window.__mmPreview?.project?.arrangement?.scenes?.map((s) => `${s.id} ${s.duration.toFixed(2)} ${s.card ? 'inserted' : 'media'}`) ?? null }
