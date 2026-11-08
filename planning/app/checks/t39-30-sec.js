const s = await window.api.security.get()
return { locked: s.locked, mode: s.mode, attemptsLeft: s.attemptsLeft, lockedOut: s.lockedOut, decoy: Object.keys(s).filter((k) => /decoy/i.test(k)).map((k) => k + '=' + s[k]) }
