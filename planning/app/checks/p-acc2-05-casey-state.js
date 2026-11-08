const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
out.body = document.body.innerText.slice(0, 300)
out.modals = [...document.querySelectorAll('.modal')].map((m) => m.innerText.slice(0, 300))
out.nameInput = document.querySelector('input[aria-label="Your name"]')?.value ?? null
try { out.list = await window.api.profiles.list() } catch (e) { out.listErr = String(e).slice(0, 150) }
try { out.info = await window.api.profiles.accountInfo?.() } catch (e) { out.infoErr = String(e).slice(0, 150) }
return out
