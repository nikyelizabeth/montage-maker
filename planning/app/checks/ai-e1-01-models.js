// AI-E1: the pinned CLIP entry is offered by the model manager (state missing, not unpinned); the app booted with the worker bundled.
const st = await window.api.models.status()
return { available: st.available, canManage: st.canManage, models: st.models.map((m) => ({ id: m.id, role: m.role, state: m.state, size: m.size })) }
