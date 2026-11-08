// AI-ONECHAT: switch to the first chat, rename it, search, delete the other with the confirm.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const q = (id) => document.querySelector(`[data-testid="${id}"]`)
const items = () => [...document.querySelectorAll('[data-testid="assistant-chat-item"]')]
const setVal = (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
const out = {}
// switch
items().find((li) => li.innerText.startsWith('How long is scene 1?')).querySelector('button.open').click()
await wait(1000)
out.switched = { title: q('assistant-chat-title')?.innerText, messages: [...document.querySelectorAll('.assistant-msg:not(.thinking)')].map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 120)), listClosed: !q('assistant-chatlist') }
// rename
q('assistant-chats-toggle').click()
await wait(500)
items().find((li) => li.innerText.startsWith('How long is scene 1?')).querySelector('button[title="Rename"]').click()
await wait(300)
const inp = document.querySelector('.assistant-chatlist input[type=text]')
setVal(inp, 'Scene lengths')
await wait(200)
;[...document.querySelectorAll('.assistant-chatlist button')].find((b) => b.textContent.trim() === 'Save').click()
await wait(800)
out.renamed = items().map((li) => li.innerText.replace(/\s+/g, ' '))
out.titleNow = q('assistant-chat-title')?.innerText
// search
setVal(document.querySelector('.assistant-chatlist input[type=search]'), 'scene')
await wait(600)
out.search = items().map((li) => li.innerText.replace(/\s+/g, ' '))
setVal(document.querySelector('.assistant-chatlist input[type=search]'), '')
await wait(600)
// delete the other chat: first click asks, "Keep" cancels, then delete for real
items().find((li) => li.innerText.startsWith('How many media')).querySelector('button[title="Delete"]').click()
await wait(300)
out.confirmText = items().find((li) => li.innerText.includes('Delete “'))?.innerText.replace(/\s+/g, ' ')
;[...document.querySelectorAll('.assistant-chatlist button')].find((b) => b.textContent.trim() === 'Keep').click()
await wait(300)
out.afterKeep = items().length
items().find((li) => li.innerText.startsWith('How many media')).querySelector('button[title="Delete"]').click()
await wait(300)
;[...document.querySelectorAll('.assistant-chatlist button')].find((b) => b.textContent.trim() === 'Delete').click()
await wait(800)
out.afterDelete = items().map((li) => li.innerText.replace(/\s+/g, ' '))
return out
