/**
 * LEGAL-rename-prores-and-vendor-tag: user-facing "Edit master (MOV)" rename;
 * internal id `mov-prores` / codec `prores` unchanged; no -vendor apl0.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatEncodeArgs } from '../src/main/encoderArgs'
import {
  EDIT_MASTER_PROFILE_NAMES,
  EXPORT_FORMATS,
  exportFormat,
  formatEncoderLabel,
  hdrRefusal,
  qualityDetail,
  PRORES_PROFILE
} from '../src/shared/exportFormats'
import { HELP_TOPICS } from '../src/shared/helpTopics'
import { transparencyNote } from '../src/shared/montage/layers'
import { CPU_ENCODER } from '../src/shared/perf'
import type { MediaItem } from '../src/shared/types'

const item = (id: string, kind: MediaItem['kind'], extra: Partial<MediaItem> = {}): MediaItem => ({
  id,
  path: `C:/ov/${id}.mp4`,
  name: id,
  kind,
  naturalDuration: 2,
  width: 400,
  height: 200,
  durationOverride: null,
  filter: 'inherit',
  panels: [],
  ...extra
})

const USER_FACING_SOURCES: { name: string; text: string }[] = [
  ...EXPORT_FORMATS.flatMap((f) => [
    { name: `format:${f.id}:label`, text: f.label },
    { name: `format:${f.id}:note`, text: f.note }
  ]),
  ...(['high', 'standard', 'small'] as const).map((q) => ({
    name: `qualityDetail:mov-prores:${q}`,
    text: qualityDetail(exportFormat('mov-prores'), q, 'x264')
  })),
  { name: 'formatEncoderLabel:mov-prores', text: formatEncoderLabel(exportFormat('mov-prores'), CPU_ENCODER) },
  { name: 'hdrRefusal:h264', text: hdrRefusal(exportFormat('mp4-h264'), { transfer: 'hlg', refWhite: 203 }) ?? '' },
  { name: 'hdrRefusal:vp9', text: hdrRefusal(exportFormat('webm-vp9'), { transfer: 'hlg', refWhite: 203 }) ?? '' },
  { name: 'transparency:hevc', text: transparencyNote(item('t', 'video', { codec: 'hevc' })) },
  { name: 'transparency:h264', text: transparencyNote(item('t', 'video', { codec: 'h264' })) }
]

for (const topic of HELP_TOPICS) {
  const chunks: string[] = [topic.title, topic.summary, ...(topic.keywords ?? [])]
  for (const section of topic.sections) {
    if (section.heading) chunks.push(section.heading)
    if (section.text) chunks.push(...section.text)
    if (section.points) chunks.push(...section.points)
    if (section.steps) chunks.push(...section.steps)
  }
  USER_FACING_SOURCES.push({ name: `help:${topic.id}`, text: chunks.join('\n') })
}

test('user-facing export/help/transparency strings never say ProRes', () => {
  for (const s of USER_FACING_SOURCES) {
    assert.doesNotMatch(s.text, /ProRes/i, s.name)
  }
})

test('mov-prores format shows Edit master (MOV); old preset id still resolves', () => {
  const f = exportFormat('mov-prores')
  assert.equal(f.id, 'mov-prores')
  assert.equal(f.video, 'prores')
  assert.equal(f.label, 'Edit master (MOV)')
  assert.match(f.note, /independently compressed frames/)
  // Saved presets keep the internal id; the picker label is always from EXPORT_FORMATS.
  const preset = { format: 'mov-prores' as const, quality: 'high' as const }
  assert.equal(exportFormat(preset.format).label, 'Edit master (MOV)')
  assert.equal(qualityDetail(exportFormat(preset.format), preset.quality, 'x264'), 'High (4:2:2 10-bit)')
  assert.equal(formatEncoderLabel(f, CPU_ENCODER), 'CPU (Edit master)')
})

test('Edit master profile display names map 1:1; quality uses Light/Standard/High', () => {
  assert.equal(EDIT_MASTER_PROFILE_NAMES[0], 'Proxy')
  assert.equal(EDIT_MASTER_PROFILE_NAMES[1], 'Light')
  assert.equal(EDIT_MASTER_PROFILE_NAMES[2], 'Standard')
  assert.equal(EDIT_MASTER_PROFILE_NAMES[3], 'High')
  assert.equal(EDIT_MASTER_PROFILE_NAMES[4], '4:4:4:4 (with alpha)')
  assert.equal(EDIT_MASTER_PROFILE_NAMES[5], '4:4:4:4 Extra')
  assert.equal(PRORES_PROFILE.small, 1)
  assert.equal(PRORES_PROFILE.standard, 2)
  assert.equal(PRORES_PROFILE.high, 3)
  assert.equal(qualityDetail(exportFormat('mov-prores'), 'small', 'x264'), 'Light (4:2:2 10-bit)')
  assert.equal(qualityDetail(exportFormat('mov-prores'), 'standard', 'x264'), 'Standard (4:2:2 10-bit)')
})

test('prores_ks encoder args omit -vendor apl0', () => {
  const codec = formatEncodeArgs(exportFormat('mov-prores'), CPU_ENCODER, { quality: 'high', preset: 'medium', threads: 4 }, false).codec
  assert.equal(codec[1], 'prores_ks')
  assert.ok(!codec.includes('-vendor'))
  assert.ok(!codec.includes('apl0'))
})
