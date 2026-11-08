// V2: download the run-time (onnxruntime-web) through the app's model manager.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
try { out.start = await window.api.models.download('ort-web-1.22.0') } catch (e) { out.start = 'ERR ' + e.message }
for (let i = 0; i < 30; i++) {
  await wait(3000)
  const s = await window.api.models.status()
  const cur = s.models.find((x) => x.id === 'ort-web-1.22.0')
  out.state = cur?.state
  if (cur?.state === 'installed' || cur?.state === 'error') break
}
out.after = (await window.api.models.status()).models.map((x) => ({ id: x.id, state: x.state }))
return out
