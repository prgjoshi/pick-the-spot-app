## What changed
<!-- One or two sentences. -->

## Why
<!-- The problem or the validation question this helps answer. -->

## Checklist
- [ ] Change is in `web/` (not the legacy root, `mobile/` or `server/` code)
- [ ] `npm test`, `npm run build` and `npm run test:e2e` pass (CI shows green)
- [ ] No `undefined` written to the session doc
- [ ] New user-facing step logs an event (`logEvent` / inside `adapter.update`)
- [ ] No API keys in client code or committed files
- [ ] Docs updated if run, test or deploy steps changed (`README.md`, `web/README.md`, `LAUNCH_RUNBOOK.md`)
- [ ] Checked the Vercel preview link on a phone (for UI changes)
