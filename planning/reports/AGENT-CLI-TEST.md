# AGENT-CLI-TEST

Run: 2026-11-06T18:14:16

## Cursor CLI
- path: C:\Users\nickh\AppData\Local\cursor-agent\agent.ps1
- version: 2026.11.05-86047df
- say-OK test: finished=True exit=1 output: ActionRequiredError: You've hit your usage limit You've saved $496 on API model usage this month with Pro. Switch to a different model or set a Spend Limit to continue with Auto. Your usage limits will reset when your monthly cycle ends on 11/18/2026.
- file-edit test: finished=True exit=1 file created=False output: ActionRequiredError: You've hit your usage limit You've saved $496 on API model usage this month with Pro. Switch to a different model or set a Spend Limit to continue with Auto. Your usage limits will reset when your monthly cycle ends on 11/18/2026.
- WARNING: no file written (known Windows issue: Cursor imports Claude Code hooks and silently blocks tools).
- RESULT cursor: FAIL

## Antigravity CLI
- path: C:\Users\nickh\AppData\Local\agy\bin\agy.exe
- version: 1.5.2
- python: C:\WINDOWS\py.exe   agy-headless-bridge installed: True
- say-OK test: finished=True exit=0 output: OK
- file-edit test: finished=True exit=0 file created=True output: Created [ok2.txt](file:///C:/Users/nickh/AppData/Local/Temp/mm-cli-test-20261106-181416/ok2.txt).
- RESULT antigravity: PASS

Scratch folder: C:\Users\nickh\AppData\Local\Temp\mm-cli-test-20261106-181416
