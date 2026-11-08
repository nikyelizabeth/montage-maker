// AI-V3: fire an Ask through main (starts the model server), do not wait for the answer.
window.__v3ask = null
window.api.assistant.ask('Say hello in one short sentence.', undefined).then((r) => { window.__v3ask = r }).catch((e) => { window.__v3ask = String(e) })
await new Promise((r) => setTimeout(r, 20000))
return { answered: window.__v3ask }
