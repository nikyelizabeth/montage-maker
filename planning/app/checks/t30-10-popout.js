const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = () => window.__mmPreview
e().pause(); e().setRate(1); e().seek(5); await wait(500)
document.querySelector('[aria-label="Show Timeline in its own window"]')?.click()
await wait(3500)
return { popped: document.body.innerText.includes('shown in a separate window'), time: e().now(), dir: e().getState().dir }
