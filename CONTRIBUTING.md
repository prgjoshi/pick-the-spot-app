# Working on Pick the Spot

This is the day-to-day loop for changing the app and getting it onto GitHub. Hosting is paused, so `main` is simply the version everyone tests from (see [LAUNCH_RUNBOOK.md](LAUNCH_RUNBOOK.md)). It works the same whether you're typing the commands yourself or asking Claude Code (Desktop, VS Code or terminal) to do them.

## The loop

1. **Start from a fresh `main`**
   ```bash
   git checkout main
   git pull origin main
   ```
2. **Make a branch** named for the change
   ```bash
   git checkout -b feature/short-description   # or fix/…, docs/…
   ```
3. **Make the change in `web/`.** The root `src/`, `mobile/` and `server/` folders are legacy and not used.
4. **Test locally** (from `web/`)
   ```bash
   npm test && npm run build && npm run test:e2e
   ```
5. **Commit and push**
   ```bash
   git add -A
   git commit -m "Short summary of what changed"
   git push -u origin feature/short-description
   ```
6. **Open a pull request** on GitHub into `main`. The template has a short checklist.
7. **Wait for CI to go green.** GitHub Actions re-runs the unit tests, build and browser tests. If it fails, open the failed run; the Playwright screenshots are attached as an artifact.
8. **Try it on a phone.** For UI changes, run `npm run dev:lan` on the branch and open the Network URL on your phone.
9. **Merge.** `main` now has the change; pull it wherever you run test sessions.
10. **Clean up**
    ```bash
    git checkout main && git pull origin main
    git branch -d feature/short-description
    ```

## Rules of thumb

- Keep each PR to one change. Small PRs are easy to review and easy to roll back.
- Never commit `.env` or API keys. `.gitignore` already excludes `.env`; the Places key lives only in your local `web/.env`.
- If a change affects how to run or test the app, update the docs in the same PR.
- The rules that keep the app working (Firestore writes, event logging, expiry windows, dietary filters) are in [CLAUDE.md](CLAUDE.md). Claude Code reads that file automatically.

## Recommended GitHub settings (one-time, in the repo's Settings)

- **Branches → Add rule for `main`:** require a pull request before merging, and require the `Web MVP — unit, build, e2e` status check to pass. This stops broken code from reaching `main`.
- **General → Pull Requests:** enable "Automatically delete head branches".
- **Vercel is disconnected on purpose.** If Vercel checks still show up on PRs, remove the Vercel app under GitHub Settings → Applications (or delete/disconnect the project in Vercel).
