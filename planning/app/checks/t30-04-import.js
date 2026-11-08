const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = () => window.__mmPreview
window.api.ui.send({ kind: 'cmd', name: 'import', args: { paths: ['C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\numbered-h264-gop250.mp4'], recursive: false } })
let st = null
for (let i = 0; i < 60; i++) {
  await wait(1000)
  st = e().getState()
  if ((e().project?.media?.length ?? 0) > 0 && st.preparing.total > 0 && st.preparing.ready === st.preparing.total) break
}
return { media: e().project.media.length, duration: st.duration, preparing: st.preparing, scenes: e().project.arrangement.scenes.length }
