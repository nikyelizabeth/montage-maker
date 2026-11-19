import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PANEL_SIZE } from '../src/shared/windowPlacement'

// FIX-mixer-fader-alignment-overflow: static guards for the strip fader layout (real-layout rects need the app harness).
const css = readFileSync('src/renderer/src/styles.css', 'utf8')
const strip = readFileSync('src/renderer/src/components/music/Strip.tsx', 'utf8')
const drawer = readFileSync('src/renderer/src/components/MixerDrawer.tsx', 'utf8')

test('vertical fader thumb travels inside the track (no centring transform on the ends)', () => {
  const rule = css.split('\n').find((l) => l.startsWith('.mu-slider.v .mu-slider-thumb'))
  assert.ok(rule, 'vertical thumb rule exists')
  assert.ok(!/translateY/.test(rule), 'no translateY overhang')
  assert.match(rule, /bottom: calc\(var\(--f, 0\) \* \(100% - 10px\)\)/)
  assert.match(strip, /'--f': frac/)
  assert.match(strip, /const THUMB_H = 10/)
})

test('strip fader row keeps a minimum height and never forces a fixed pixel height', () => {
  assert.match(css, /\.mixer \.mx-strip \.mu-slider\.v, \.mixer \.mx-strip \.mx-meters \.mu-meter\.v \{ height: auto; \}/)
  assert.match(css, /\.mixer \.mx-strip \.mu-fader-row \{ flex: 1 0 auto; min-height: var\(--mx-fader-h, 90px\); \}/)
})

test('mute is a red M in the strip and the Music Video drawer (no warn/yellow fill)', () => {
  assert.match(css, /\.mu-toggle\.t-mute\.on, \.mu-toggle\.t-mute\.is-selected \{[^}]*color: var\(--danger\)/)
  assert.ok(!/tone="warn"/.test(drawer), 'drawer mute no longer uses the warn tone')
  assert.match(drawer, /className="mu-toggle t-mute"/)
})

test('Music Video full mixer mounts the same music/Mixer component as the Music page', () => {
  const panel = readFileSync('src/renderer/src/components/MixerPanel.tsx', 'utf8')
  const workspace = readFileSync('src/renderer/src/components/music/MusicWorkspace.tsx', 'utf8')
  const app = readFileSync('src/renderer/src/App.tsx', 'utf8')
  assert.match(workspace, /import \{ Mixer \} from '\.\/Mixer'/)
  assert.match(panel, /import \{ Mixer \} from '\.\/music\/Mixer'/)
  // `combined`: the Music Video song mix (its Modulation dialog offers Modulate picture, R14-modulation-video-b)
  assert.match(panel, /<Mixer section=\{song\} combined \/>/)
  assert.match(app, /<MixerPanel combined=\{studio === 'combined' && FLAGS\.musicStudio\} \/>/)
})

test('drawer strips use the shared music Fader and the pop-out mixer shows the song strips', () => {
  assert.match(drawer, /import \{ Fader \} from '\.\/music\/Strip'/)
  assert.match(drawer, /<Fader[\s\S]*?horizontal/)
  assert.ok(!/from '\.\.\/ui\/Fields'/.test(drawer), 'drawer no longer has its own range slider')
  const views = readFileSync('src/renderer/src/components/ViewPanels.tsx', 'utf8')
  assert.match(views, /<MixerPanel windowed combined=\{!!song\} \/>/)
  assert.match(views, /useTrackCommands\(song\)/)
})

test('drawer fader keeps a filled tone rail and round thumb (approved strip look)', () => {
  assert.match(css, /\.mixer-drawer-fader \.mu-slider\.h \.mu-slider-thumb \{[^}]*border-radius:\s*50%/)
  assert.match(css, /\.mixer-drawer-fader \.mu-slider\.h \.mu-slider-rail::before \{[^}]*width:\s*calc\(var\(--f/)
  assert.match(css, /\.mixer-drawer-fader \.mu-slider\.h \.mu-slider-rail::before \{[^}]*background:\s*var\(--tone\)/)
  assert.match(strip, /\['--f' as string\]: frac/)
})

test('drawer Video audio / Master meters are not a black bar under the last control', () => {
  // Idle .meter-track defaults to var(--bg); the drawer must override to a strip-face mix, not --bg.
  const drawerCss = css.slice(css.indexOf('.mixer-drawer-strip .meter-track'))
  assert.match(drawerCss, /\.mixer-drawer-strip \.meter-track[\s\S]*?background:\s*color-mix\([^;]*var\(--panel-2\)/)
  assert.ok(!/\.mixer-drawer-strip \.meter-track[\s\S]*?background:\s*var\(--bg\)/.test(drawerCss.slice(0, 400)), 'drawer meter track must not use --bg')
  assert.match(css, /\.mixer-drawer-nometer \{[^}]*height:\s*0/)
  assert.match(drawer, /s\.meter \? <Meter id=\{s\.meter\} \/> : <div className="mixer-drawer-nometer" \/>/)
})

test('the mixer section heading rule only styles the section heading, not the song strip names (h4.mx-name)', () => {
  // A descendant `.mixer-section h4` made the Music Video song strips read KICK/SNARE, left-aligned.
  assert.ok(!/(^|[\s,}])\.mixer-section h4\b/m.test(css), '`.mixer-section h4` must be scoped to the section heading (`.mixer-section > h4`)')
  assert.match(css, /\.mixer-section > h4 \{[^}]*text-transform: uppercase/)
})

test('strip names stay readable: Light uses a light colour tint, High contrast plain text', () => {
  assert.match(css, /:root\[data-theme='light'\] \.mixer \.mx-name \{ color: color-mix\(in srgb, var\(--strip-color, var\(--text\)\) 35%, var\(--text\)\); \}/)
  assert.match(css, /:root\[data-contrast='high'\] \.mixer \.mx-name \{ color: var\(--text\); \}/)
})

test('pop-out mixer default size fits one full strip; explanations sit behind "?" popovers (help-text rule)', () => {
  assert.ok(PANEL_SIZE.mixer.w >= 900 && PANEL_SIZE.mixer.h >= 560, JSON.stringify(PANEL_SIZE.mixer))
  const panel = readFileSync('src/renderer/src/components/MixerPanel.tsx', 'utf8')
  for (const id of ['mixer-help-listening', 'mixer-help-normalize', 'mixer-help-levels', 'mixer-help-overlay', 'mixer-help-background', 'mixer-help-group-master']) {
    assert.match(panel, new RegExp(`testId="${id}"`))
  }
  assert.ok(!/<p className="hint">\s*(Only how loud|Normalization measures|Overlay videos are silent|Background videos are silent|Group and master levels)/.test(panel), 'no always-visible explanation paragraph')
  assert.ok(!/<span className="muted small">Levels:/.test(panel), 'no header hint line')
})

test('POLISH-B4b L5/L6: drawer rotates coalesce keys onEnd; muted Video audio fader is not inert', () => {
  assert.match(drawer, /onEnd=\{\(\) => \{\s*gesture\.current \+= 1/)
  assert.match(drawer, /drawer:\$\{s\.key\}:\$\{gesture\.current\}/)
  assert.ok(!/disabled:\s*mix\.panelsMute/.test(drawer), 'Video audio fader must stay enabled while muted')
})

test('POLISH-B4b E5a: docked / mix mixer scrolls the board, not Add/Tools rows', () => {
  assert.match(css, /\.music-dock > \.mixer \{[^}]*overflow-y:\s*hidden/)
  assert.match(css, /\.mixer\.docked \.mx-board \{[^}]*overflow-y:\s*auto/)
  assert.match(css, /\.music-body\[data-mode='mix'\] > \.mixer \.mx-board \{[^}]*overflow-y:\s*auto/)
})
