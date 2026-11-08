await window.api.workspace.reset(); await new Promise(r=>setTimeout(r,500)); return await window.api.workspace.state()
