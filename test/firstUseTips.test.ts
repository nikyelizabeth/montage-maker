import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  FIRST_USE_TIPS,
  cleanFirstUse,
  dismissTip,
  isTipDismissed,
  nextTipFor,
  resetFirstUseTips,
  tipById
} from '../src/shared/firstUseTips'
import { isWhatsThisKey, whatsThisFromAttrs } from '../src/shared/whatsThis'
import { helpScreenOf, screenHelpFor } from '../src/shared/screenHelp'
import { groupOfCategory, helpTopicIdFromResult, searchHelpArticles } from '../src/shared/commandSearch'
import { HELP_TOPICS } from '../src/shared/helpTopics'

test('first-use tips: dismiss, reset, and next for workspace', () => {
  assert.ok(FIRST_USE_TIPS.length >= 3)
  assert.equal(cleanFirstUse(undefined), undefined)
  assert.deepEqual(cleanFirstUse({ dismissed: ['timeline-split', 1, ''] }), { dismissed: ['timeline-split'] })
  const d = dismissTip(undefined, 'timeline-split')
  assert.ok(isTipDismissed(d, 'timeline-split'))
  assert.equal(nextTipFor('montage', d)?.id, 'command-search')
  assert.equal(nextTipFor('montage', resetFirstUseTips())?.id, 'timeline-split')
  assert.equal(tipById('nope'), undefined)
})

test('whats-this attrs and key detection', () => {
  assert.deepEqual(whatsThisFromAttrs({ title: 'Split at playhead', ariaLabel: 'Split' }), {
    title: 'Split',
    body: 'Split at playhead'
  })
  assert.equal(whatsThisFromAttrs({}), null)
  assert.ok(isWhatsThisKey({ key: 'F1', ctrlKey: false, altKey: false, metaKey: false }))
  assert.ok(isWhatsThisKey({ key: '?', ctrlKey: false, altKey: false, metaKey: false }))
  assert.ok(!isWhatsThisKey({ key: 'F1', ctrlKey: true, altKey: false, metaKey: false }))
})

test('screen help covers music arrange and montage', () => {
  const music = screenHelpFor('music-arrange')
  assert.equal(music.heading, 'Music Studio · Arrange')
  assert.ok(music.items.some((i) => /Record a take/i.test(i.title)))
  assert.ok(music.shortcuts.some((s) => s.keys === 'Space'))
  assert.equal(helpScreenOf({ view: 'montage', studio: 'music', musicView: 'mix' }), 'music-mix')
  assert.equal(helpScreenOf({ view: 'library' }), 'library')
  assert.equal(screenHelpFor('montage', 'quick').heading, 'Montage · Quick')
})

test('Ctrl K HELP group: guided topics and offline Markdown pages', () => {
  assert.equal(groupOfCategory('Help article'), 'HELP')
  assert.deepEqual(searchHelpArticles(''), [])
  const found = searchHelpArticles('export')
  assert.ok(found.length > 0)
  assert.ok(found.every((r) => r.category === 'Help article' && (r.id.startsWith('help.topic.') || r.id.startsWith('help.page.'))))
  const ids = new Set(HELP_TOPICS.map((t) => t.id))
  for (const r of found.filter((x) => x.id.startsWith('help.topic.'))) {
    const topic = helpTopicIdFromResult(r.id)
    assert.ok(topic && ids.has(topic))
    assert.ok(HELP_TOPICS.some((t) => t.title === r.label))
  }
  assert.ok(found.some((r) => r.id.startsWith('help.page.')), 'export query should also hit offline Markdown pages')
  assert.equal(helpTopicIdFromResult('help.tutorial'), null)
})
