// AI-V3: report lock state and assistant status after a wait.
await new Promise((r) => setTimeout(r, 8000))
const out = { body: document.body.innerText.slice(0, 160) }
try { out.lockedFlag = await window.api.security.status?.() } catch (e) { out.statusErr = String(e) }
try { out.assistant = await window.api.assistant.status() } catch (e) { out.assistantErr = String(e) }
return out
