// AI-ONECHAT: what state is the test instance in (lock screen, setup, project, assistant button, model status).
const st = await window.api.models.status().catch(() => null)
return {
  title: document.title,
  body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300),
  scenes: window.__mmPreview?.project?.arrangement?.scenes?.length ?? null,
  assistantBtn: !!document.querySelector('[data-testid="assistant-btn"]'),
  models: st ? st.models.filter((m) => /llama|qwen/.test(m.id)).map((m) => `${m.id}:${m.state}`) : null
}
