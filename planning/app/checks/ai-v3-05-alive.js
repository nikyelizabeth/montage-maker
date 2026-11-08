// AI-V3: is the window alive, and what does the assistant status say?
const out = { title: document.title, bodyLen: document.body?.innerText?.length ?? 0, panel: !!document.querySelector('[data-testid="assistant-panel"]') }
try { out.status = await window.api.assistant.status() } catch (e) { out.statusErr = String(e) }
out.msgs = [...document.querySelectorAll('.assistant-msg')].map((m) => m.innerText.slice(0, 300))
return out
