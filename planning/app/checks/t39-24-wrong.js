document.querySelector('input[name=u]').value = 'ghost'
document.querySelector('input[name=p]').value = 'wrong-password'
document.querySelector('form').requestSubmit()
return 'submitted'
