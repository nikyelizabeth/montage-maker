// check: oneoff owner=ui0-inventory retire-after=never
// UI-0: static inventory of every Properties/Inspector control (source scan) -> docs/spec/2026-11-04-ui-inventory.json
// Run: node planning/app/checks/ui0-inventory.mjs   (merges the DOM harvest planning/app/shots/162-ui0-1920-props-harvest.json as "domSeen")
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'

const dir = path.join(process.cwd(), 'src', 'renderer', 'src', 'components')
// file -> [Properties section id, default scope]
const FILES = {
  'ClipInspector.tsx': ['clips', 'selected clips / panel / scene / project (scope picker)'],
  'LayersPanel.tsx': ['layers', 'project overlays (whole frame or one panel)'],
  'OverlayRuleFields.tsx': ['layers', 'overlay rule'],
  'TextPanel.tsx': ['text', 'project texts / scene'],
  'TextFit.tsx': ['text', 'text'],
  'TextRepeat.tsx': ['text', 'text'],
  'TitleEdit.tsx': ['text', 'text'],
  'PanelsPanel.tsx': ['layout', 'project layout / selected panel'],
  'LayoutPanel.tsx': ['layout', 'project layout (fixed or automatic scenes)'],
  'PanelDirect.tsx': ['layout', 'scene at playhead'],
  'PanelEdgesFields.tsx': ['layout', 'selected panel'],
  'PanelBackgroundFields.tsx': ['layout', 'selected panel'],
  'PanelVisibility.tsx': ['layout', 'selected panel'],
  'PanelMediaList.tsx': ['layout', 'selected panel'],
  'Framing.tsx': ['layout', 'project / panel framing'],
  'EffectsPanel.tsx': ['effects', 'project / scene / panel (scope picker)'],
  'EffectRules.tsx': ['effects', 'project / scene / panel / clip rule'],
  'BackgroundFields.tsx': ['effects', 'project / scene / panel background'],
  'BackgroundControls.tsx': ['effects', 'background layers'],
  'EffectSample.tsx': ['effects', 'effect'],
  'SoundAndTransitions.tsx': ['sound', 'project / panel sound'],
  'EqEditor.tsx': ['sound', 'music track EQ'],
  'SettingsPanel.tsx': ['lengths/output/batch (Item length, Music timing, Export settings, Several videos)', 'project render settings'],
  'ResolutionPicker.tsx': ['output', 'project render settings'],
  'MediaLibrary.tsx': ['media', 'project media (left column "Media" card list)'],
  'AudioPanel.tsx': ['music', 'project music tracks'],
  'MixerPanel.tsx': ['sound', 'mixer (Audio toolbar button)']
}
const out = []
for (const [file, [section, scope]] of Object.entries(FILES)) {
  const fp = path.join(dir, file)
  if (!existsSync(fp)) continue
  const lines = readFileSync(fp, 'utf8').split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/<(input|select|textarea|button|Num|Slider|ColorField|ResolutionPicker|Pick)\b/)
    if (!m) continue
    const chunk = lines.slice(i, i + 14).join(' ')
    const end = chunk.indexOf('>') // rough end of opening tag is unreliable with arrows; take whole chunk
    const grab = (re) => chunk.match(re)?.[1]?.trim()
    const name = grab(/aria-label=(?:"([^"]+)"|\{`([^`]+)`\})/) ?? grab(/aria-label=\{?'([^']+)'/) ?? grab(/title=(?:"([^"]+)")/) ?? grab(/>\s*([A-Za-z][^<{]{2,40})</) ?? ''
    const fields = [...new Set([...chunk.matchAll(/(?:onChange|onSet|onPatch|onPick|onSettings|onPanel|onRender)\w*=\{[^}]*?\(\{\s*([A-Za-z_]\w*)/g)].map((x) => x[1]))]
    const type = grab(/type="(\w+)"/) ?? m[1]
    out.push({ id: `${file.replace('.tsx', '')}:${i + 1}`, name: name.replace(/\s+/g, ' ').slice(0, 90), element: m[1], inputType: type, section, scope, storeFields: fields, source: `src/renderer/src/components/${file}:${i + 1}` })
  }
}
let dom = []
const hp = path.join(process.cwd(), 'planning', 'app', 'shots', '162-ui0-1920-props-harvest.json')
if (existsSync(hp)) dom = JSON.parse(readFileSync(hp, 'utf8'))
const domSeen = dom.filter((d) => !/^(Panel \d+ ·)/.test(d.label)).map((d) => ({ section: d.section, element: d.tag, inputType: d.type, label: d.label.slice(0, 90), defaultState: d.value }))
const doc = {
  generated: '2026-11-04',
  purpose: 'Preservation list for UI-7b: every control a user can reach in Properties/Inspector (and the Media card list moved by UI-1), in the 1.6.1 UI. After UI-7b every entry must still be reachable (test by label/source symbol), with the same store field and scope.',
  method: 'sourceScan = static scan of the component files (heuristic: one entry per JSX input/select/textarea/button/Num element; storeFields = first key of the patch object passed to the change handler, empty when the handler is a named function; verify these by reading the source when moving the control). domSeen = controls found live in Properties with all sections expanded, no selection, 60-item project (conditional controls — those that need a selected clip/overlay/text/panel — appear only in sourceScan).',
  sections: [
    { id: 'clips', title: 'Clips', scope: 'selection: clips, panel, scene or whole montage', notes: 'ClipInspector; shows selection scope picker' },
    { id: 'layers', title: 'Overlays', scope: 'project overlays' },
    { id: 'text', title: 'Titles & text', scope: 'project/scene texts, scripts, inserted scenes' },
    { id: 'layout', title: 'Layout and panels', scope: 'project layout; selected panel block (name, opacity, border, corner, shadow, background, hide, delete, media, lengths, randomize, mirror, framing, offset)' },
    { id: 'effects', title: 'Effects', scope: 'project / scene / panel / clip with inheritance badges (background, filters, transitions, overlays-in-panels)' },
    { id: 'sound', title: 'Sound', scope: 'project mix + panel sound' },
    { id: 'lengths', title: 'Item length', scope: 'project render settings (photoDuration, gifUseNatural, gifMinDuration, gifDuration, videoUseNatural, videoDuration)' },
    { id: 'output', title: 'Export settings', scope: 'project render settings (resolution, fps, quality)' },
    { id: 'batch', title: 'Several videos', scope: 'project render settings (batchCount, shuffleEachRender)' },
    { id: 'music', title: 'Music (Quick only / Montage music card)', scope: 'project audio + lengthMode, loopAudio, audioFadeOut' }
  ],
  counts: { sourceScan: out.length, domSeen: domSeen.length },
  sourceScan: out,
  domSeen
}
writeFileSync(path.join(process.cwd(), 'docs', 'spec', '2026-11-04-ui-inventory.json'), JSON.stringify(doc, null, 1))
console.log(doc.counts, [...new Set(out.map((o) => o.section))])
