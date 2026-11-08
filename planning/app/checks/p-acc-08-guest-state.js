// A guest session: what the window shows and what the guest may not do.
const info = await window.api.profile.signOutInfo()
const acct = await window.api.profiles.accountInfo()
const list = await window.api.profiles.list()
const priv = await window.api.profiles.privacyGet()
let setName = null
try { await window.api.profile.set({ displayName: 'Hacker' }); setName = 'allowed' } catch (e) { setName = 'refused: ' + String(e.message).slice(-70) }
const lock = await window.api.security.setPrimary('', 'pin', '1234').catch((e) => ({ threw: String(e.message).slice(-60) }))
return { signOutInfo: info, accountMode: acct.mode, listAvailable: list.available, privacyAvailable: priv.available, setName, setLock: lock, modals: document.querySelectorAll('.modal').length, homeTile: !!document.querySelector('[data-tile="me"]'), addTile: !!document.querySelector('[data-tile="add-account"]') }
