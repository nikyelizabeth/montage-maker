import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  goalCapabilities,
  goalChoices,
  matchesVideoRecipe,
  NO_AUDIO_RENDER,
  recognizeVideoGoal,
  resolveAudioGoal,
  resolveVideoGoal,
  STUDIO_GOALS,
  videoRecipePatch,
  videoSummary,
  whyThis,
  type VideoRecipe
} from '../src/shared/exportGoals'
import type { ExportFormatId, FormatTest } from '../src/shared/exportFormats'
import type { EncoderKind } from '../src/shared/perf'

const project = { resolution: '1920x1080' as const, fps: 30 }
const pass = (format: ExportFormatId, encoder: EncoderKind = 'x264'): FormatTest => ({
  id: `${format}@${encoder === 'x264' ? 'cpu' : encoder}`,
  format,
  encoder,
  testId: encoder === 'x264' ? null : `${encoder}:0`,
  device: 0,
  ok: true
})
const fail = (format: ExportFormatId): FormatTest => ({ id: `${format}@cpu`, format, encoder: 'x264', testId: null, device: 0, ok: false, reason: 'Encoder missing.' })
const PRIVATE = { hevcEncode: true }
const PUBLIC_SAFE = { hevcEncode: false }

const recipe = (r: ReturnType<typeof resolveVideoGoal>): VideoRecipe => {
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { ok: true; recipe: VideoRecipe }).recipe
}

test('goal -> recipe uses only offered + verified formats; HEVC preferred for TV when it passed', () => {
  const caps = goalCapabilities([pass('mp4-h264', 'nvenc'), pass('mp4-hevc', 'nvenc')], false, { audioRender: false, codecs: PRIVATE })
  const r = recipe(resolveVideoGoal('play', 'tv', null, project, caps))
  assert.equal(r.format, 'mp4-hevc')
  assert.equal(r.encoder, 'gpu')
  assert.equal(r.tested, true)
  assert.equal(r.outputQuality, 'high')
  assert.equal(r.resolution, '1920x1080', 'TV keeps "same as project"')
  assert.equal(r.fallbackFrom, undefined)
})

test('never recommends from licensing assumptions: HEVC switched off falls back to H.264 even if HEVC passed', () => {
  // codec switch off, registry still the private profile (e.g. a private build with HEVC encode disabled)
  const caps = goalCapabilities([pass('mp4-h264'), pass('mp4-hevc')], false, { audioRender: false, codecs: PUBLIC_SAFE, backends: { profile: 'private', os: 'win', present: null } })
  const r = recipe(resolveVideoGoal('play', 'tv', null, project, caps))
  assert.equal(r.format, 'mp4-h264')
  assert.equal(r.fallbackFrom, 'mp4-hevc')
  assert.match(whyThis(r), /MP4 · HEVC \(H\.265\) isn't included in this build, so MP4 · H\.264 is used/)
})

test('backend registry: public-safe Windows offers MP4 H.264 + AAC through the Windows encoders, no HEVC/Edit master', () => {
  const tests = [pass('mp4-h264'), pass('mp4-hevc'), pass('mov-prores'), pass('webm-vp9')]
  const caps = goalCapabilities(tests, false, { audioRender: false, codecs: PUBLIC_SAFE })
  // H.264 resolves to h264_mf and AAC to aac_mf (owner 2026-11-13 public-safe profile).
  assert.equal(caps.formats['mp4-h264'].offered, true, caps.formats['mp4-h264'].reason ?? '')
  assert.equal(caps.formats['mp4-hevc'].offered, false)
  assert.equal(caps.formats['webm-vp9'].offered, true)
  const yt = recipe(resolveVideoGoal('share', 'youtube', null, project, caps))
  assert.equal(yt.format, 'mp4-h264')
  assert.equal(yt.fallbackNotInBuild ?? false, false)
  // TV prefers HEVC; HEVC is not in this build, so H.264 is used.
  assert.equal(recipe(resolveVideoGoal('play', 'tv', null, project, caps)).format, 'mp4-h264')
  const editor = goalChoices('video', project, caps).find((g) => g.id === 'editor')
  assert.equal(editor?.available, false)
})

test('backend registry: public-safe with the Windows H.264 encoder failing falls back to WebM VP9', () => {
  const caps = goalCapabilities([fail('mp4-h264'), pass('webm-vp9')], false, { audioRender: false, codecs: PUBLIC_SAFE })
  const yt = recipe(resolveVideoGoal('share', 'youtube', null, project, caps))
  assert.equal(yt.format, 'webm-vp9')
  assert.equal(recipe(resolveVideoGoal('archive', 'keep', null, project, caps)).format, 'webm-vp9')
})

test('backend registry: an encoder missing from this machine makes the format unavailable even if a test once passed', () => {
  const caps = goalCapabilities([pass('mp4-h264'), pass('webm-vp9')], false, {
    audioRender: false,
    codecs: PRIVATE,
    backends: { profile: 'private', os: 'win', present: new Set(['libvpx-vp9', 'libopus', 'aac']) }
  })
  assert.equal(caps.formats['mp4-h264'].offered, false)
  assert.match(caps.formats['mp4-h264'].reason ?? '', /no encoder for it was found on this computer/)
  const r = recipe(resolveVideoGoal('play', 'computer', null, project, caps))
  assert.equal(r.format, 'webm-vp9')
  assert.equal(r.fallbackNotInBuild, true)
  // private default context (no probe) keeps every private format offered
  const priv = goalCapabilities([pass('mp4-h264')], false, { audioRender: false, codecs: PRIVATE })
  for (const id of ['mp4-h264', 'mp4-hevc', 'mkv-h264', 'mkv-hevc', 'webm-vp9', 'mov-prores'] as const) assert.equal(priv.formats[id].offered, true, id)
})

test('unverified HEVC falls back; a goal with no usable format is unavailable with a reason, not a dead card', () => {
  const caps = goalCapabilities([pass('mp4-h264'), fail('mov-prores')], false, { audioRender: false, codecs: PRIVATE })
  assert.equal(recipe(resolveVideoGoal('best', 'delivery', null, project, caps)).format, 'mp4-h264')
  const editor = resolveVideoGoal('editor', 'any', null, project, caps)
  assert.deepEqual(editor, { ok: false, reason: 'Encoder missing.' })
  const choice = goalChoices('video', project, caps).find((g) => g.id === 'editor')!
  assert.equal(choice.available, false)
  assert.equal(choice.reason, 'Encoder missing.')
})

test('MP4 H.264 untested is assumed (the app always made it) but says so honestly', () => {
  const caps = goalCapabilities(undefined, false, { audioRender: false, codecs: PRIVATE })
  const r = recipe(resolveVideoGoal('share', 'youtube', null, project, caps))
  assert.equal(r.tested, false)
  assert.equal(r.encoder, 'cpu')
  assert.match(whyThis(r), /Not tested on this PC yet/)
  assert.equal(resolveVideoGoal('editor', 'any', null, project, caps).ok, false, 'untested Edit master is not offered')
})

test('while tests run, a goal waiting on them says "still checking"', () => {
  const caps = goalCapabilities(undefined, true, { audioRender: false, codecs: PRIVATE })
  assert.deepEqual(resolveVideoGoal('editor', 'any', null, project, caps), { ok: false, reason: 'Still checking what this PC can export.' })
})

test('studio card order: Music shows audio goals only, Music Video shows both', () => {
  assert.deepEqual(STUDIO_GOALS.music, ['audio', 'stems', 'mix'])
  assert.ok(STUDIO_GOALS.combined.includes('share') && STUDIO_GOALS.combined.includes('stems'))
  assert.ok(!STUDIO_GOALS.video.includes('stems'))
})

test('audio goals need the music engine; video-only projects get a one-line reason', () => {
  const off = goalCapabilities([pass('mp4-h264')], false, { audioRender: false, codecs: PRIVATE })
  assert.deepEqual(resolveAudioGoal('mix', 'master', null, off), { ok: false, reason: NO_AUDIO_RENDER })
  const audioCard = goalChoices('video', project, off).find((g) => g.id === 'audio')!
  assert.equal(audioCard.available, false)
  const on = goalCapabilities([pass('mp4-h264')], false, { audioRender: true, codecs: PRIVATE })
  const cd = resolveAudioGoal('mix', 'cd', null, on)
  assert.ok(cd.ok)
  if (cd.ok) assert.deepEqual([cd.recipe.container, cd.recipe.bitDepth, cd.recipe.dither], ['wav', 16, 'tpdf'])
  const mp3 = resolveAudioGoal('audio', 'mp3', 'smaller', on)
  if (mp3.ok) assert.deepEqual([mp3.recipe.container, mp3.recipe.kbps], ['mp3', 192])
  const flac = resolveAudioGoal('audio', 'flac', 'best', on)
  if (flac.ok) assert.equal(flac.recipe.bitDepth, 24, 'FLAC has no 32-bit float')
  const stems = resolveAudioGoal('stems', 'groups', null, on)
  if (stems.ok) assert.equal(stems.recipe.stems, 'groups')
})

test('view sync: patch -> recognised; an Advanced-only change makes it Custom', () => {
  const caps = goalCapabilities([pass('mp4-h264', 'nvenc')], false, { audioRender: false, codecs: PRIVATE })
  const r = recipe(resolveVideoGoal('share', 'vertical', 'best', project, caps))
  const settings = videoRecipePatch(r)
  assert.equal(matchesVideoRecipe(settings, r), true)
  assert.deepEqual(recognizeVideoGoal(settings, 'video', project, caps, { goal: 'share', where: 'vertical', quality: 'best' }), { goal: 'share', where: 'vertical', quality: 'best' })
  // HDR or custom audio cannot be shown in Normal -> Custom settings chip.
  assert.equal(recognizeVideoGoal({ ...settings, hdr: { transfer: 'hlg' } as never }, 'video', project, caps), null)
  assert.equal(recognizeVideoGoal({ ...settings, audioQuality: { codec: 'aac', bitrate: 96 } }, 'video', project, caps), null)
  assert.equal(recognizeVideoGoal({ ...settings, fps: 25 }, 'video', project, caps), null)
})

test('recognition without a hint finds a matching goal; hint keeps the user choice when recipes coincide', () => {
  const caps = goalCapabilities([pass('mp4-h264')], false, { audioRender: false, codecs: PRIVATE })
  const yt = recipe(resolveVideoGoal('share', 'youtube', null, project, caps))
  const s = videoRecipePatch(yt)
  assert.notEqual(recognizeVideoGoal(s, 'video', project, caps), null)
  // Play anywhere -> Computer (balanced) has the same recipe as Share -> YouTube.
  assert.deepEqual(recognizeVideoGoal(s, 'video', project, caps, { goal: 'play', where: 'computer', quality: 'balanced' }), { goal: 'play', where: 'computer', quality: 'balanced' })
})

test('summary line names format, size, fps and where it encodes', () => {
  const caps = goalCapabilities([pass('mp4-h264', 'nvenc')], false, { audioRender: false, codecs: PRIVATE })
  assert.equal(videoSummary(recipe(resolveVideoGoal('share', 'youtube', null, project, caps))), 'MP4 · H.264 + AAC · 1920×1080 · 30 fps · graphics card')
  assert.equal(recipe(resolveVideoGoal('share', 'youtube', null, project, caps, { allowGpu: false })).encoder, 'cpu')
})
