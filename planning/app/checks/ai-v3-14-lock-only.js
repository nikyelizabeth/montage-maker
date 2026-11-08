// AI-V3: lock the app (PIN already set on this isolated folder) and report the assistant status error text.
await window.api.security.lock()
await new Promise((r) => setTimeout(r, 4000))
const out = {}
try { out.assistant = await window.api.assistant.status() } catch (e) { out.assistantErr = String(e) }
return out
