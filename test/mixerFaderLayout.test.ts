import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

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
  assert.match(panel, /<Mixer section=\{song\} \/>/)
  assert.match(app, /<MixerPanel combined=\{studio === 'combined' && FLAGS\.musicStudio\} \/>/)
})

test('drawer strips use the shared music Fader and the pop-out mixer shows the song strips', () => {
  assert.match(drawer, /import \{ Fader \} from '\.\/music\/Strip'/)
  assert.match(drawer, /<Fader horizontal /)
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
