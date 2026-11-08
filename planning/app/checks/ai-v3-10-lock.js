// AI-V3: set the test-only PIN 4821 on the isolated fresh folder, then lock; the server must be gone afterwards (checked by ai-v3-llama.mjs).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const res = {}
res.pin = await window.api.security.setPrimary('', 'pin', '4821')
await wait(500)
await window.api.security.lock()
await wait(2500)
res.lockedBody = document.body.innerText.slice(0, 120)
return res
