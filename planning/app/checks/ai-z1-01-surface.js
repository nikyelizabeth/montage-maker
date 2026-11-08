// AI-Z1: state of the first screen and the assistant bridge in a fresh isolated instance.
const out = { title: document.title, body: document.body.innerText.slice(0, 300) }
out.hasAssistantApi = !!window.api?.assistant
try { out.status = await window.api.assistant.status() } catch (e) { out.statusErr = String(e).slice(0, 200) }
return out
