// Child for ipcLock.test.ts: try to own a pipe, print won/lost, stay alive while holding it.
const [, , modPath, name] = process.argv
const { tryAcquire } = await import(new URL('file:///' + modPath.replace(/\\/g, '/')).href)
const lock = await tryAcquire(name)
console.log(lock ? 'won' : 'lost')
if (lock) setInterval(() => {}, 1000)
else process.exit(0)
