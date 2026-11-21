import assert from 'node:assert/strict'
import { test } from 'node:test'
import { popLiveUndo, pushLiveUndo, cloneSceneSet } from '../src/shared/live/filters'
import type { LiveSceneSet } from '../src/shared/live/scene'
import { validateLiveSceneSet } from '../src/shared/live/scene'
import {
  LIVE_TEMPLATE_FONTS,
  LIVE_TEMPLATE_IDS,
  LIVE_TEMPLATES,
  applyLiveTemplate,
  brandWithoutMissingLogo,
  defaultLiveBrandStyle,
  formatCountdown,
  resolveLiveBrandStyle,
  tickCountdown,
  type LiveBrandStyle
} from '../src/shared/live/templates'

const empty = (): LiveSceneSet => ({ sources: [], scenes: [] })

const withCam = (): LiveSceneSet => ({
  sources: [{ id: 'cam', kind: 'camera', label: 'Cam' }],
  scenes: [{ id: 'main', name: 'Main', layout: { id: 'single' }, sources: ['cam'] }]
})

test('cp1 catalogue: five LV-6 templates; fonts licence-clean; not video SCENE_TEMPLATES', () => {
  assert.equal(LIVE_TEMPLATE_IDS.length, 5)
  for (const id of LIVE_TEMPLATE_IDS) {
    assert.equal(LIVE_TEMPLATES[id].id, id)
    assert.ok(LIVE_TEMPLATES[id].label.length > 0)
  }
  for (const [name, meta] of Object.entries(LIVE_TEMPLATE_FONTS)) {
    assert.equal(meta.licence, 'SIL OFL 1.1', name)
    assert.ok(meta.package.startsWith('@fontsource/'), name)
  }
  // Distinct from video montage sceneTemplates (intro/outro/break).
  assert.equal((LIVE_TEMPLATES as Record<string, unknown>)['intro'], undefined)
})

test('brand resolve: unknown font and bad colour reported; defaults applied', () => {
  const bad = {
    title: 'Show',
    primary: 'not-a-colour',
    accent: '#abc',
    titleFont: 'Comic Sans MS',
    bodyFont: 'Inter'
  } as unknown as LiveBrandStyle
  const r = resolveLiveBrandStyle(bad)
  assert.equal(r.style.titleFont, 'Space Grotesk')
  assert.equal(r.style.bodyFont, 'Inter')
  assert.ok(r.warnings.some((w) => /Title font/.test(w)))
  assert.ok(r.missingAssets.includes('font:Comic Sans MS'))
  assert.ok(HEX_OK(r.style.primary))
})

function HEX_OK(c: string): boolean {
  return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(c)
}

test('apply: all five instantiate; brand title substituted; never touches existing sources', () => {
  const brand = { ...defaultLiveBrandStyle(), title: 'Night Shift' }
  for (const id of LIVE_TEMPLATE_IDS) {
    const set = withCam()
    const r = applyLiveTemplate(set, id, brand, id === 'countdown' ? { countdownSec: 90 } : {})
    assert.equal(r.error, null, id)
    assert.ok(r.sceneId, id)
    assert.ok(r.addedSourceIds.length >= 1, id)
    // Existing camera untouched (same object shape; apply never rewrites it).
    assert.deepEqual(
      r.set.sources.filter((s) => s.id === 'cam'),
      [{ id: 'cam', kind: 'camera', label: 'Cam' }]
    )
    assert.equal(validateLiveSceneSet(r.set), null, id)
    const scene = r.set.scenes.find((s) => s.id === r.sceneId)!
    assert.equal(scene.templateId, id)
    if (id !== 'countdown') {
      const headline = r.set.sources.find((s) => s.id === r.addedSourceIds[0])!
      assert.match(headline.text ?? '', /Night Shift|Thanks for watching/)
    } else {
      const count = r.set.sources.find((s) => s.countdownSec !== undefined)!
      assert.equal(count.countdownSec, 90)
      assert.equal(count.text, formatCountdown(90))
    }
  }
})

test('apply: refuses when source cap would be exceeded; set unchanged', () => {
  const sources = Array.from({ length: 7 }, (_, i) => ({
    id: `s${i}`,
    kind: 'text' as const,
    label: `T${i}`,
    text: 'x'
  }))
  const set: LiveSceneSet = { sources, scenes: [{ id: 'main', name: 'Main', layout: { id: 'single' }, sources: ['s0'] }] }
  // Countdown adds 2 sources → would be 9 > 8.
  const r = applyLiveTemplate(set, 'countdown', defaultLiveBrandStyle())
  assert.equal(r.error, 'At most 8 sources')
  assert.equal(r.sceneId, null)
  assert.equal(r.set, set)
})

test('apply: missing logo reported; originals preserved on undo', () => {
  const original = withCam()
  const brand: LiveBrandStyle = { ...defaultLiveBrandStyle(), logoPath: '' }
  const cleared = brandWithoutMissingLogo({ ...defaultLiveBrandStyle(), logoPath: 'C:\\missing\\logo.png' })
  assert.equal(cleared.logoPath, '')

  const history = pushLiveUndo([], cloneSceneSet(original))
  const r = applyLiveTemplate(original, 'starting-soon', brand)
  assert.equal(r.error, null)
  assert.ok(r.missingAssets.includes('logo') || r.warnings.some((w) => /logo/i.test(w)))
  assert.ok(!r.set.sources.some((s) => s.kind === 'image'))

  const { restored } = popLiveUndo(history)
  assert.deepEqual(restored, original)
  // Applied set still has the camera; undo restores the pre-apply snapshot.
  assert.equal(r.set.sources.some((s) => s.id === 'cam'), true)
  assert.equal(restored!.sources.length, 1)
  assert.equal(restored!.scenes.length, 1)
})

test('countdown format + tick; requireLogo blocks apply', () => {
  assert.equal(formatCountdown(65), '01:05')
  assert.equal(formatCountdown(3601), '1:00:01')
  let set = empty()
  const r = applyLiveTemplate(set, 'countdown', defaultLiveBrandStyle(), { countdownSec: 5 })
  assert.equal(r.error, null)
  set = r.set
  const id = set.sources.find((s) => s.countdownSec !== undefined)!.id
  set = tickCountdown(set, id, 2)
  assert.equal(set.sources.find((s) => s.id === id)!.countdownSec, 3)
  assert.equal(set.sources.find((s) => s.id === id)!.text, '00:03')

  const blocked = applyLiveTemplate(empty(), 'ending', defaultLiveBrandStyle(), { requireLogo: true })
  assert.ok(blocked.error)
  assert.equal(blocked.sceneId, null)
  assert.deepEqual(blocked.set, empty())
})
