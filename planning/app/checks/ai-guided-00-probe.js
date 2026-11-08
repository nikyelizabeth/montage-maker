// AI-GUIDED: which page is this, and is it visible (the screenshot showed a profile picker).
return { href: location.href.slice(0, 120), hidden: document.hidden, vis: document.visibilityState, w: innerWidth, h: innerHeight, picker: !!document.querySelector('.profile-picker, [data-testid="profile-picker"]'), text: document.body.innerText.slice(0, 80) }
