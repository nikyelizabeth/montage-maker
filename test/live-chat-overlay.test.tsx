/** BC-chat-alerts-b: the overlay renders event text as text (never markup) and the panel hides under the privacy curtain. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { ChatEventList, ChatPanel } from '../src/renderer/src/components/live/ChatPanel'
import type { ChatEvent } from '../src/shared/live/chatEvents'

const ev = (over: Partial<ChatEvent>): ChatEvent => ({ id: 'e1', kind: 'message', provider: 'demo', name: 'ann', text: 'hi', amount: 0, at: 1, ...over })

test('event text and names are escaped text nodes, not markup', () => {
  const out = html(<ChatEventList events={[ev({ name: '<img src=x onerror=alert(1)>', text: '<script>alert(1)</script>' })]} />)
  assert.equal(out.includes('<script>'), false)
  assert.equal(out.includes('<img'), false)
  assert.ok(out.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
})

test('alerts show kind and amount; empty list says so', () => {
  const out = html(<ChatEventList events={[ev({ kind: 'donation', amount: 5, text: 'thanks' })]} />)
  assert.ok(out.includes('donation 5'))
  assert.ok(html(<ChatEventList events={[]} />).includes('No chat yet.'))
})

test('the panel renders nothing while the privacy curtain is up', () => {
  assert.equal(html(<ChatPanel curtainActive />), '')
})
