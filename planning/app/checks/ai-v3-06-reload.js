// AI-V3: reload the window (state lost) so the crash can be reproduced with error hooks.
setTimeout(() => location.reload(), 100)
return 'reloading'
