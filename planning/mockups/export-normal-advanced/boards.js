// Mockup boards for 3511b Export Normal / Advanced. Static data that mirrors src/shared/exportGoals.ts
// (goal catalogue, studio order, summary + "Why this?" wording). Not product code.
const GOALS = {
  share: { ic: '⤴', label: 'Share online', blurb: 'YouTube, Shorts, Reels…', where: ['YouTube', 'Shorts · TikTok · Reels (9:16)', 'Square post (1:1)'] },
  play: { ic: '▶', label: 'Play anywhere', blurb: 'Phones, TVs, computers', where: ['Computer', 'Phone or tablet', 'TV'] },
  editor: { ic: '✂', label: 'Another editor', blurb: 'Keep editing elsewhere', where: ['Any editing app'] },
  best: { ic: '★', label: 'Best quality', blurb: 'Highest quality that plays', where: ['Playable file'] },
  audio: { ic: '♪', label: 'Audio only', blurb: 'A song file to share', where: ['Share (MP3)', 'Lossless (FLAC)'] },
  stems: { ic: '≣', label: 'Stems', blurb: 'One file per track', where: ['One file per track', 'One file per group'] },
  mix: { ic: '◎', label: 'Mix', blurb: 'For mastering or release', where: ['For mastering (WAV)', 'Release master (WAV 24-bit)', 'CD (WAV 16-bit)'] },
  archive: { ic: '⧉', label: 'Archive', blurb: 'High-quality copy for later', where: ['Long-term copy'] }
}
const STUDIO_GOALS = {
  video: ['share', 'play', 'editor', 'best', 'audio', 'archive'],
  music: ['audio', 'stems', 'mix'],
  combined: ['share', 'play', 'editor', 'best', 'audio', 'stems', 'mix', 'archive']
}
const STUDIO_NAME = { video: 'Video', music: 'Music', combined: 'Music Video' }
const PROJECT = { video: 'Summer Trip', music: 'Sunset Session', combined: 'Coast — Music Video' }

const q = new URLSearchParams(location.search)
const state = {
  theme: q.get('theme') || 'mirage',
  width: q.get('width') || '1280',
  studio: q.get('studio') || 'video',
  variant: q.get('variant') || 'default',
  section: q.get('section') || 'format'
}

function bar(view) {
  const opt = (k, vals) => `<label>${k}<select data-k="${k}">${vals.map(([v, l]) => `<option value="${v}" ${state[k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`
  const variants =
    view === 'normal'
      ? [['default', 'Recommended'], ['why', '"Why this?" open'], ['custom', 'Custom settings'], ['unavailable', 'Nothing verified for a goal'], ['checking', 'Still checking this PC'], ['focus', 'Keyboard focus']]
      : [['default', 'Default'], ['tech', 'Technical summary open']]
  return `<div class="boardbar"><h1>Export · ${view === 'normal' ? 'Normal' : 'Advanced'} view</h1>
  ${opt('theme', [['mirage', 'Mirage'], ['studio', 'Studio'], ['hardware', 'Hardware'], ['light', 'Light'], ['gray', 'Gray'], ['pink', 'Pink'], ['hc', 'High contrast']])}
  ${opt('width', [['1280', '1280×800'], ['1920', '1920×1080']])}
  ${opt('studio', [['video', 'Video'], ['music', 'Music'], ['combined', 'Music Video']])}
  ${opt('variant', variants)}
  ${view === 'advanced' ? opt('section', SECTIONS.map((s) => [s.id, s.label])) : ''}
  <a href="${view === 'normal' ? '02-advanced.html' : '01-normal.html'}${location.search}" style="color:#ff8fc0">open ${view === 'normal' ? 'Advanced' : 'Normal'} →</a></div>`
}

function chrome(body) {
  return `<div class="app-chrome"><div class="menu-row"><span>File</span><span>Edit</span><span>View</span><span>Media</span><span>AI</span><span>Tools</span><span>Window</span><span>Help</span></div>
  <div class="studio-bar"><span class="pill">● ${STUDIO_NAME[state.studio]} studio ▾</span><span style="flex:1;text-align:center;font-weight:600">${PROJECT[state.studio]}</span><span class="pill">≈ 210 MB · 1 min</span><span class="pill" style="background:var(--accent);color:var(--accent-fg);border-color:transparent">Export</span></div></div>
  <div class="app-body"></div><div class="scrim"></div>${body}`
}

function head(view) {
  return `<div class="dlg-head"><h2>Export · ${PROJECT[state.studio]}</h2>
  <div class="seg" role="group" aria-label="Export view"><button aria-pressed="${view === 'normal'}">Normal</button><button aria-pressed="${view === 'advanced'}">Advanced</button></div>
  <button class="iconbtn" aria-label="Export help">?</button><button class="iconbtn" aria-label="Close">✕</button></div>`
}

function foot() {
  const audioOnly = state.studio === 'music'
  return `<div class="dlg-foot"><span class="grow">${audioOnly ? 'WAV 24-bit · ≈ 48 MB · about 20 s' : '≈ 210 MB · about 1 min on this PC'} · 61 GB free</span>
  <button class="btn">Add to queue</button><button class="btn primary">Export</button></div>`
}

function normal() {
  const ids = STUDIO_GOALS[state.studio]
  const v = state.variant
  const isMusic = state.studio === 'music'
  const sel = v === 'custom' ? null : isMusic ? 'mix' : 'share'
  const hidden = v === 'unavailable' ? (isMusic ? [] : ['editor']) : []
  const checking = v === 'checking' ? (isMusic ? [] : ['editor', 'best', 'archive']) : []
  const shown = ids.filter((id) => !hidden.includes(id) && !(state.studio === 'video' && id === 'audio'))
  const cls = shown.length <= 3 ? 'n3' : shown.length > 6 ? 'n8' : ''
  const cards = shown
    .map((id, i) => {
      const g = GOALS[id]
      const wait = checking.includes(id)
      return `<button class="card ${v === 'focus' && i === 1 ? 'focus-demo' : ''}" aria-pressed="${id === sel}" ${wait ? 'aria-disabled="true" style="opacity:.6"' : ''}><span class="ic" aria-hidden="true">${g.ic}</span><b>${g.label}</b><small>${wait ? 'Checking this PC…' : g.blurb}</small></button>`
    })
    .join('')
  const notes = []
  if (state.studio === 'video') notes.push('<b>Audio only</b>: sound-only files come from the Music engine, which this project does not use.')
  if (hidden.includes('editor')) notes.push('<b>Another editor</b>: this PC hasn’t passed a test export of Edit master (MOV). <button class="btn link">Run the test again</button>')
  const where = sel ? GOALS[sel].where : ['—']
  const whereSel = where[0]
  const summary = isMusic
    ? { line: 'WAV · 32-bit float · whole song + 2 s tail', rec: 'Recommended for mastering.', why: '32-bit float WAV keeps all headroom for the mastering step. Rendered by the same engine you hear, offline and sample-exact.' }
    : { line: 'MP4 · H.264 + AAC · 1920×1080 · 30 fps · ≈ 210 MB · about 1 min · graphics card', rec: 'Recommended for YouTube. <span class="ok">✓ Tested on this PC.</span> Loudness target −14 LUFS (advice).', why: 'H.264 MP4 uploads everywhere and YouTube re-encodes it anyway. Tested on this PC (graphics card).' }
  const custom = v === 'custom'
  return `<div class="dlg">${head('normal')}<div class="dlg-body">
  <section><div class="row" style="justify-content:space-between"><h3 class="sec-title" style="margin:0">What’s it for?</h3>
    <div class="row">${custom ? '<span class="chip custom" role="status">● Custom settings</span><button class="btn link">Reset to recommended</button>' : ''}
    <button class="chip">↺ Same as last time</button><button class="chip">My presets ▾</button></div></div>
    <div class="cards ${cls}" role="group" aria-label="What's it for?" style="margin-block-start:8px">${cards}</div>
    ${notes.length ? `<div class="unavail">Not offered here: ${notes.join(' · ')}</div>` : ''}</section>
  <section class="controls">
    <div class="ctl"><label>Where</label><div class="select"><span>${custom ? 'Custom' : whereSel}</span><span>▾</span></div></div>
    <div class="ctl"><label>${isMusic ? 'Length' : 'Size'}</label><div class="select"><span>${isMusic ? 'Whole song + tail' : custom ? '2560×1440 (custom)' : 'Same as project (1920×1080)'}</span><span>▾</span></div></div>
    <div class="ctl"><label>Quality</label><div class="seg" role="group" aria-label="Quality" style="display:flex">${['Smaller file', 'Balanced', 'Best'].map((l, i) => `<button aria-pressed="${!custom && (isMusic ? i === 2 : i === 1)}" style="flex:1">${l}</button>`).join('')}</div></div>
  </section>
  <section class="summary" aria-live="polite">
    <div class="line">${custom ? 'MP4 · HEVC + AAC · 2560×1440 · 30 fps · HDR (HLG) · ≈ 380 MB · about 2 min · graphics card' : summary.line}</div>
    <div class="rec">${custom ? 'Custom settings from Advanced. <span class="ok">✓ Tested on this PC.</span>' : summary.rec} <button class="btn link" aria-expanded="${v === 'why'}">Why this?</button></div>
    ${v === 'why' ? `<div class="popover" role="dialog" aria-label="Why this?">${summary.why}</div>` : ''}
  </section>
  <section class="two">
    <div><h3 class="sec-title">Save to</h3><div class="row"><div class="select" style="flex:1"><span>Videos\\Montage Maker\\${PROJECT[state.studio]}.${isMusic ? 'wav' : 'mp4'}</span></div><button class="btn">Change…</button></div></div>
    <div><h3 class="sec-title">What to export</h3><div class="seg" role="group" aria-label="What to export">${(isMusic ? ['Whole song', 'Loop range', 'Selection'] : ['Whole', 'Range', 'Parts']).map((l, i) => `<button aria-pressed="${i === 0}">${l}</button>`).join('')}</div></div>
  </section>
  <section class="checks"><h3 class="sec-title" style="margin-block:4px">Before you export</h3><ul>
    <li class="ok">✓ Enough disk space (61 GB free)</li>
    ${isMusic ? '<li class="ok">✓ No clipping on the master</li>' : '<li class="warn">! 2 clips are protected: they stay encrypted while rendering. <button class="btn link">Details</button></li>'}
  </ul></section>
  </div>${foot()}</div>`
}

const SECTIONS = [
  { id: 'format', label: 'Format and encoder' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Audio' },
  { id: 'colour', label: 'Colour and HDR' },
  { id: 'range', label: 'Range and parts' },
  { id: 'captions', label: 'Captions and chapters' },
  { id: 'meta', label: 'Metadata' },
  { id: 'batch', label: 'Several videos' },
  { id: 'after', label: 'After export' },
  { id: 'presets', label: 'Presets' }
]
const MUSIC_SECTIONS = ['audio', 'range', 'meta', 'after', 'presets']

const f = (label, value, nb) => `<div class="field ${nb ? 'notbuilt' : ''}"><label>${label}</label><div class="select"><span>${value}</span><span>▾</span></div></div>`
const PANES = {
  format: () => `<h3 class="sec-title">Format and encoder</h3><div class="grid3">${f('Container + codec', 'MP4 · H.264 + AAC')}${f('Encoder', 'Auto (graphics card: NVIDIA NVENC)')}${f('Quality', 'Balanced (CQ 25)')}</div>
    <div class="grid3">${f('Rate control', 'Constant quality', true)}${f('Bitrate', '—', true)}${f('Keyframe every', '2 s', true)}</div>
    <div class="grid3">${f('Profile / level', 'High / auto', true)}${f('Bit depth', '8-bit (10-bit with HDR)')}${f('Chroma', '4:2:0', true)}</div>
    <div class="unavail">Formats this PC hasn’t passed a test export for are listed with the reason, not offered.</div>`,
  video: () => `<h3 class="sec-title">Video</h3><div class="grid3">${f('Orientation', 'Landscape')}${f('Size', '1920×1080 (same as project)')}${f('Frame rate', '30 fps')}</div><div class="grid3">${f('Fit', 'Fit with bars')}${f('Scaling', 'Lanczos', true)}${f('Pixel aspect', 'Square', true)}</div>`,
  audio: () => `<h3 class="sec-title">Audio</h3><div class="grid3">${f('Codec', state.studio === 'music' ? 'WAV' : 'AAC')}${f('Sample rate', '48 kHz')}${f(state.studio === 'music' ? 'Bit depth' : 'Bitrate', state.studio === 'music' ? '32-bit float' : '320 kb/s')}</div>
    <div class="grid3">${f('Channels', 'Stereo')}${f('Loudness target', '−14 LUFS (YouTube)', true)}${f('True peak', '−1 dBTP', true)}</div>${state.studio === 'music' ? `<div class="grid3">${f('Export as', 'One mix file')}${f('Dither', 'Off (on at 16-bit)')}${f('Also save the full mix', 'On')}</div>` : ''}`,
  colour: () => `<h3 class="sec-title">Colour and HDR</h3><div class="grid3">${f('Dynamic range', 'SDR')}${f('HDR type', 'HLG')}${f('Reference white', '203 nits')}</div><button class="btn" style="align-self:start">Export an HDR sample (5 s)</button>`,
  range: () => `<h3 class="sec-title">Range and parts</h3><div class="seg" style="align-self:start"><button aria-pressed="true">Whole</button><button>Range</button><button>Parts</button></div><div class="grid3">${f('From', '0:00')}${f('To', '3:12')}${f('Split into', 'One file')}</div>`,
  captions: () => `<h3 class="sec-title">Captions and chapters</h3><div class="grid3">${f('Captions', 'Off', true)}${f('Style', 'Captions tab style', true)}${f('Chapters from song sections', 'Off', true)}</div>`,
  meta: () => `<h3 class="sec-title">Metadata</h3><div class="grid3">${f('Title', state.studio === 'music' ? 'Sunset Session' : '(none)')}${f('Artist', '(none)', true)}${f('Copyright', '(none)', true)}</div>`,
  batch: () => `<h3 class="sec-title">Several videos</h3><div class="grid3">${f('How many', '1')}${f('Shuffle each one', 'Off')}${f('File names', '{project}_{n}')}</div>`,
  after: () => `<h3 class="sec-title">After export</h3><div class="grid3">${f('When it finishes', 'Show in folder')}${f('Save to', 'File')}${f('If the name is taken', 'Add a number')}</div>`,
  presets: () => `<h3 class="sec-title">Presets</h3><div class="grid3">${f('Preset', 'Custom')}</div><div class="row"><button class="btn">Save as preset…</button><button class="btn">Delete preset</button><button class="btn notbuilt">Import…</button><button class="btn notbuilt">Export…</button></div>`
}

function advanced() {
  const list = state.studio === 'music' ? SECTIONS.filter((s) => MUSIC_SECTIONS.includes(s.id)) : SECTIONS
  const cur = list.some((s) => s.id === state.section) ? state.section : list[0].id
  const tech = state.variant === 'tech'
  return `<div class="dlg">${head('advanced')}<div class="adv">
    <nav aria-label="Export settings">${list.map((s) => `<button aria-current="${s.id === cur}">${s.label}</button>`).join('')}</nav>
    <div class="pane">${PANES[cur]()}
      <details ${tech ? 'open' : ''}><summary>Show technical summary</summary><dl class="tech">
        <dt>Container</dt><dd>${state.studio === 'music' ? 'WAV (RIFF)' : 'MP4'}</dd>
        ${state.studio === 'music' ? '<dt>Samples</dt><dd>32-bit float, 48000 Hz, 2 ch</dd><dt>Renderer</dt><dd>audio service offline render (same graph as playback)</dd>' : '<dt>Video</dt><dd>H.264 High, 1920×1080, 30/1 fps, yuv420p, NVENC CQ 25</dd><dt>Audio</dt><dd>AAC-LC 320 kb/s, 48000 Hz, stereo</dd><dt>Colour</dt><dd>BT.709 SDR</dd><dt>Encoder test</dt><dd>passed on this PC (mp4-h264@nvenc:0, 412 ms)</dd>'}
      </dl></details>
    </div></div>${foot()}</div>`
}

function render(view) {
  document.getElementById('bar').innerHTML = bar(view)
  const fr = document.getElementById('frame')
  fr.dataset.theme = state.theme
  fr.dataset.width = state.width
  fr.innerHTML = chrome(view === 'normal' ? normal() : advanced())
  document.querySelectorAll('[data-k]').forEach((s) =>
    s.addEventListener('change', () => {
      q.set(s.dataset.k, s.value)
      location.search = q.toString()
    })
  )
}
