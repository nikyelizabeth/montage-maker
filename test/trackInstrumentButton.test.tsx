import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { TrackInstrumentButton, instrumentLabel } from '../src/renderer/src/components/music/TrackInstrumentButton'
import { INSTRUMENT_PRESETS } from '../src/shared/music/instrumentPresets'
import type { MusicSection, MusicTrack } from '../src/shared/music/model'

const track = (over: Record<string, unknown>): MusicTrack => ({ id: 't1', name: 'Lead', type: 'instrument', gainDb: 0, pan: 0, mute: false, solo: false, ...over }) as unknown as MusicTrack
const section = { tracks: [] } as unknown as MusicSection
const render = (t: MusicTrack): string => html(createElement(TrackInstrumentButton, { track: t, section }))

test('instrument tracks show a labelled, accessible Instrument button', () => {
  const preset = INSTRUMENT_PRESETS[0]
  const out = render(track({ instrument: { preset: preset.id } }))
  assert.match(out, /data-testid="track-instrument"/)
  assert.ok(out.includes(preset.name))
  assert.match(out, /aria-label="Instrument: /)
  assert.match(out, /title="[^"]*Instrument for Lead/)
  assert.ok(!out.includes('track-instrument-dialog'), 'dialog is closed until clicked')
})

test('no instrument = Default voice; unknown preset id is shown as stored; drum = Drum Rack', () => {
  assert.equal(instrumentLabel(track({})), 'Default voice')
  assert.equal(instrumentLabel(track({ instrument: { preset: 'custom.thing' } })), 'custom.thing')
  assert.equal(instrumentLabel(track({ type: 'drum' })), 'Drum Rack')
  assert.match(render(track({ type: 'drum' })), /Open the Drum Rack for Lead/)
})

test('audio, bus and folder tracks get no instrument control', () => {
  for (const type of ['audio', 'bus', 'folder']) assert.equal(render(track({ type })), '')
})
