// UX-export-normal-and-advanced-build checkpoint 3: music.exportWav opens the export window with Music goals. Every goal
// produces the SAME audio RenderRequest the "Mix as audio file" dialog produced for those choices before 3511c.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  AUDIO_GOALS,
  DEFAULT_MIX_CHOICES,
  GOAL_QUALITIES,
  audioRecipeChoices,
  goalCapabilities,
  mixRenderRequest,
  mixSummary,
  recognizeAudioGoal,
  resolveAudioGoal,
  type AudioGoalId,
  type MixChoices
} from '../src/shared/exportGoals'
import { validateRenderRequest } from '../src/shared/audioRender'
import { readSource } from './helpers/source'

/** RenderMixDialog.start() as it was before 3511c (copied verbatim from the DAW-B8 dialog). */
function before(c: MixChoices): unknown {
  const { range, tail, bits, dither, container, kbps, title, stems, withMaster } = c
  const tailSeconds = Number(tail)
  const r = range === 'loop' ? { kind: 'loop' } : { kind: 'all', tailSeconds }
  return {
    range: r,
    bitDepth: bits,
    dither: bits === 16 && dither && container !== 'mp3' ? 'tpdf' : 'none',
    ...(container !== 'wav' ? { container } : {}),
    ...(container === 'mp3' ? { kbps } : {}),
    ...(title.trim() ? { title: title.trim() } : {}),
    // `dme` (R12b-dme) did not exist then and passes through; the old two modes map exactly as before.
    ...(stems !== 'mix' ? { stems: { mode: stems === 'dme' ? 'dme' : stems === 'groups' ? 'groups' : 'tracks',...(withMaster ? { master: true } : {}) } } : {})
  }
}
/** The old dialog's Format list: a goal must land on an entry a user could pick by hand. */
const OLD_FORMATS = ['wav16', 'wav24', 'wav32', 'aiff16', 'aiff24', 'flac16', 'flac24', 'mp324']

const caps = goalCapabilities([], false, { audioRender: true })

test('every Music goal x destination x quality -> the same RenderRequest the old dialog sent for those choices', () => {
  let n = 0
  for (const id of Object.keys(AUDIO_GOALS) as AudioGoalId[]) {
    for (const w of AUDIO_GOALS[id].where) {
      for (const q of GOAL_QUALITIES) {
        for (const base of [DEFAULT_MIX_CHOICES, { ...DEFAULT_MIX_CHOICES, range: 'loop' as const, title: ' Song ', withMaster: true, tail: '2' }]) {
          const r = resolveAudioGoal(id, w.id, q, caps)
          assert.ok(r.ok)
          const c = audioRecipeChoices(r.recipe, base)
          assert.ok(OLD_FORMATS.includes(`${c.container}${c.bits}`), `${id}/${w.id}/${q}: ${c.container}${c.bits} is an old Format entry`)
          assert.deepEqual(mixRenderRequest(c), before(c), `${id}/${w.id}/${q}`)
          assert.equal(validateRenderRequest(mixRenderRequest(c)).ok, true, `${id}/${w.id}/${q} valid`)
          n++
        }
      }
    }
  }
  // 8 destinations (R12b-dme added Stems > Dialogue, music, effects) x 3 qualities x 2 bases.
  assert.equal(n, 8 * 3 * 2)
})

test('goal choices: Mix master = WAV 32-bit float, CD = 16-bit with dither, Stems = one file per track, MP3 keeps its kbps per quality', () => {
  const pick = (g: AudioGoalId, w: string, q: (typeof GOAL_QUALITIES)[number] | null = null): MixChoices => {
    const r = resolveAudioGoal(g, w, q, caps)
    assert.ok(r.ok)
    return audioRecipeChoices(r.recipe, DEFAULT_MIX_CHOICES)
  }
  assert.deepEqual(mixRenderRequest(pick('mix', 'master')), { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 32, dither: 'none' })
  assert.deepEqual(mixRenderRequest(pick('mix', 'cd')), { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 16, dither: 'tpdf' })
  assert.deepEqual(mixRenderRequest(pick('stems', 'tracks')), { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none', stems: { mode: 'tracks' } })
  assert.deepEqual(mixRenderRequest(pick('audio', 'mp3', 'smaller')), { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none', container: 'mp3', kbps: 192 })
  assert.deepEqual(mixRenderRequest(pick('audio', 'mp3', 'best')), { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none', container: 'mp3', kbps: 320 })
})

test('Normal recognises the dialog default (WAV 24-bit mix = Release master) and Advanced-only choices as Custom', () => {
  assert.deepEqual(recognizeAudioGoal(DEFAULT_MIX_CHOICES, 'music', caps), { goal: 'mix', where: 'release', quality: 'balanced' })
  assert.equal(recognizeAudioGoal({ ...DEFAULT_MIX_CHOICES, container: 'aiff', bits: 16, dither: false }, 'music', caps), null)
  // The hint keeps the user's pick when two goals give the same choices.
  const hint = { goal: 'audio' as const, where: 'flac', quality: 'balanced' as const }
  const flac = audioRecipeChoices((resolveAudioGoal('audio', 'flac', 'balanced', caps) as { ok: true; recipe: Parameters<typeof audioRecipeChoices>[0] }).recipe, DEFAULT_MIX_CHOICES)
  assert.deepEqual(recognizeAudioGoal(flac, 'music', caps, hint), hint)
})

test('a goal pick (and Reset) clears "Also save as" extras, so the pick is recognised instead of staying Custom', () => {
  const withExtras: MixChoices = { ...DEFAULT_MIX_CHOICES, container: 'aiff', bits: 16, also: ['flac16', 'mp324'] }
  assert.equal(recognizeAudioGoal(withExtras, 'music', caps), null, 'extra formats read as Custom')
  assert.equal(recognizeAudioGoal({ ...DEFAULT_MIX_CHOICES, also: ['flac16'] }, 'music', caps), null, 'even on a goal format')
  const r = resolveAudioGoal('mix', 'master', null, caps)
  assert.ok(r.ok)
  const picked = audioRecipeChoices(r.recipe, withExtras)
  assert.deepEqual(picked.also, [])
  assert.equal('variants' in mixRenderRequest(picked), false, 'no hidden extra files are rendered')
  assert.deepEqual(recognizeAudioGoal(picked, 'music', caps), { goal: 'mix', where: 'master', quality: r.recipe.quality })
})

test('MP3 quality reads in kbps everywhere (the control and Activity wording)', () => {
  assert.equal(mixSummary({ ...DEFAULT_MIX_CHOICES, container: 'mp3', bits: 24, kbps: 192 }), 'MP3 192 kbps · whole song')
  assert.equal(mixSummary({ ...DEFAULT_MIX_CHOICES, also: ['mp324'], kbps: 320 }), 'WAV 24-bit + MP3 320 kbps · whole song')
})

test('footer and summary come from the same choices (SIGNOFF note b); the dialog sends mixRenderRequest', () => {
  const r = resolveAudioGoal('mix', 'master', null, caps)
  assert.ok(r.ok)
  const c = audioRecipeChoices(r.recipe, DEFAULT_MIX_CHOICES)
  assert.equal(mixSummary(c), 'WAV 32-bit float · whole song')
  assert.equal(mixSummary({ ...c, tail: '2' }), 'WAV 32-bit float · whole song + 2 s tail')
  const src = readSource('src/renderer/src/components/music/RenderMixDialog.tsx')
  assert.match(src, /const request = mixRenderRequest\(c\)/)
  assert.match(src, /data-testid="render-foot-summary">\s*\{mixSummary\(c\)\}/)
  assert.match(readSource('src/renderer/src/components/ExportNormal.tsx'), /line=\{mixSummary\(c\)\}/)
})
