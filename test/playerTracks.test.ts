import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { commandById } from '../src/shared/commands'
import {
  PLAYER_COMMAND_IDS,
  audioLabel,
  cycleSubtitle,
  parseStreams,
  parseSubtitleRef,
  parseVtt,
  pickDefaultAudio,
  siblingSubtitles,
  srtToVtt,
  subtitleOptions,
  trackMenuReason,
  type PlayerTracks
} from '../src/shared/player'

const fixture = (n: string): unknown => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'))

test('parseStreams: multi-audio mkv with text and bitmap subtitles', () => {
  const { audio, subtitles } = parseStreams(fixture('ffprobe-two-audio-mkv.json'))
  assert.deepEqual(audio.map((a) => [a.index, a.lang, a.channels, a.isDefault]), [[1, 'eng', 2, true], [2, 'spa', 6, false]])
  assert.deepEqual(subtitles.map((s) => [s.index, s.lang, s.text]), [[3, 'eng', true], [4, 'fre', false], [5, null, true]])
})

test('parseStreams: mp4 soft subs; malformed entries and control characters are dropped', () => {
  const { audio, subtitles } = parseStreams(fixture('ffprobe-mp4-softsubs.json'))
  assert.equal(audio.length, 1)
  assert.deepEqual(subtitles.map((s) => s.index), [2, 3])
  assert.equal(subtitles[0].title, 'Captions')
  assert.deepEqual(parseStreams(null), { audio: [], subtitles: [] })
  assert.deepEqual(parseStreams({ streams: 'x' }), { audio: [], subtitles: [] })
})

test('pickDefaultAudio: preferred language (2- or 3-letter), else the default flag, else the first', () => {
  const { audio } = parseStreams(fixture('ffprobe-two-audio-mkv.json'))
  assert.equal(pickDefaultAudio(audio, ['es-ES', 'en']), 2) // a region suffix is ignored
  assert.equal(pickDefaultAudio(audio, ['spa']), 2)
  assert.equal(pickDefaultAudio(audio, ['es']), 2)
  assert.equal(pickDefaultAudio(audio, ['en']), 1)
  assert.equal(pickDefaultAudio(audio, ['ja']), 1) // default flag
  assert.equal(pickDefaultAudio([], ['en']), null)
  assert.equal(pickDefaultAudio(audio.map((a) => ({ ...a, isDefault: false })), []), 1) // the first
})

test('labels name the language, channels and codec', () => {
  const { audio } = parseStreams(fixture('ffprobe-two-audio-mkv.json'))
  assert.equal(audioLabel(audio[0], 0), 'English – Stereo · stereo · aac')
  assert.equal(audioLabel(audio[1], 1), 'Spanish · 5.1 · ac3')
})

test('subtitle menu: Off, text tracks, bitmap disabled with a reason, sibling files; cycling skips unsupported', () => {
  const t: PlayerTracks = { ...parseStreams(fixture('ffprobe-two-audio-mkv.json')), external: ['clip.srt'] }
  const opts = subtitleOptions(t)
  assert.deepEqual(opts.map((o) => o.id), ['off', 's:3', 's:4', 's:5', 'f:clip.srt'])
  const bitmap = opts.find((o) => o.id === 's:4')!
  assert.ok(bitmap.disabled && /not supported/.test(bitmap.label) && bitmap.tip)
  assert.equal(cycleSubtitle(opts, 'off'), 's:3')
  assert.equal(cycleSubtitle(opts, 's:3'), 's:5')
  assert.equal(cycleSubtitle(opts, 'f:clip.srt'), 'off')
  assert.equal(cycleSubtitle([{ id: 'off', label: 'Off' }], 'off'), null)
})

test('subtitle references: only streams and plain .srt/.vtt names', () => {
  assert.deepEqual(parseSubtitleRef('s:3'), { kind: 'stream', index: 3 })
  assert.deepEqual(parseSubtitleRef('f:a b.en.srt'), { kind: 'file', name: 'a b.en.srt' })
  for (const bad of ['off', 's:-1', 's:x', 'f:..\\x.srt', 'f:../x.srt', 'f:C:/x.srt', 'f:x.txt', 'f:', 3, null]) assert.equal(parseSubtitleRef(bad), null, String(bad))
})

test('siblingSubtitles: same base name in the same folder', () => {
  const names = ['Clip.srt', 'clip.en.vtt', 'clip.mp4', 'clipper.srt', 'other.srt', 'clip.srt.bak', 'clip.a-very-long-language-name-here.srt']
  assert.deepEqual(siblingSubtitles('clip.mkv', names), ['clip.en.vtt', 'Clip.srt'])
})

test('srtToVtt: timecodes, BOM, ASS tags; unreadable text gives null', () => {
  const srt = '\uFEFF1\r\n00:00:01,000 --> 00:00:02,500\r\n{\\an8}Hello\r\n'
  assert.equal(srtToVtt(srt), 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.500\nHello\n')
  const vtt = 'WEBVTT\n\n00:01.000 --> 00:02.000\nHi\n'
  assert.equal(srtToVtt(vtt), vtt)
  assert.equal(srtToVtt('not a subtitle file'), null)
  assert.equal(srtToVtt(''), null)
})

test('parseVtt: short and long timestamps, multi-line text, NOTE blocks and bad cues skipped', () => {
  const vtt = 'WEBVTT\n\nNOTE hi\n\n1\n00:00:01.000 --> 00:00:02.500\nLine one\nLine two\n\n00:03.000 --> 00:04.000 align:start\nShort\n\n00:05.000 --> 00:04.000\nBackwards\n\n00:06.000 --> 00:07.000\n\n'
  assert.deepEqual(parseVtt(vtt), [{ start: 1, end: 2.5, text: 'Line one\nLine two' }, { start: 3, end: 4, text: 'Short' }])
  assert.deepEqual(parseVtt(srtToVtt('1\n01:00:00,500 --> 01:00:01,000\nLate\n')!), [{ start: 3600.5, end: 3601, text: 'Late' }])
  assert.deepEqual(parseVtt(''), [])
})

test('menus show only with a choice; protected items get a reason', () => {
  const one: PlayerTracks = { audio: [parseStreams(fixture('ffprobe-two-audio-mkv.json')).audio[0]], subtitles: [], external: [] }
  assert.match(trackMenuReason('audio', one, false)!, /only one/)
  assert.match(trackMenuReason('subtitles', one, false)!, /No subtitles/)
  assert.match(trackMenuReason('audio', one, true)!, /protected/)
  assert.equal(trackMenuReason('subtitles', { ...one, external: ['a.srt'] }, false), null)
})

test('commands: player.audioTrack and player.subtitles are declared, keyed and handled by the player', () => {
  for (const id of ['player.audioTrack', 'player.subtitles']) {
    const c = commandById(id)!
    assert.ok(c.shortcut, id)
    assert.ok(PLAYER_COMMAND_IDS.includes(id), id)
  }
})
