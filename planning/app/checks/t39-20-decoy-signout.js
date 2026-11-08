const out = {}
out.decoy = await window.api.security.setDecoy('4821', 'primary', '1357')
window.api.profile.signOut('pause', true)
return out
