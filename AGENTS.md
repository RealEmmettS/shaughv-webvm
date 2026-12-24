# ShaughVM

Use [README.md](README.md) for setup, data boundaries and disk builds. Run `npm test` and `npm run build` from the repository root. Keep the browser VM independent of account services and leave persistent project storage compatible across guest upgrades. Never use a user's existing profile for destructive tests. The deployed app is static GitHub Pages output.

## Task management system

Keep tasks and check-ins in the background. Without a project hook or account launcher, run `node .tasks/board-server.mjs session` once when work starts. Open once on request with `node .tasks/board-server.mjs ensure --open`. Use `node .tasks/board-server.mjs agent auto-open on|off` only when asked to change the local preference for this project (default off). Use `agent checkins [ID]` to read local updates.

Write task descriptions, comments, results and local check-ins and checkouts in plain English. Use `agent evidence` for technical details. Comment on discoveries, setbacks and fixes. Finish with the problem, how you investigated, the solution, what changed and what passed. Before a requested commit, use `node .tasks/board-server.mjs agent handoff [ID]` and include related tracked records and archives. Leave unfinished tasks open with the next step.

Use [SHAUGHV Tasks](https://github.com/RealEmmettS/shaughv-tasks/blob/main/AGENT-QUICKSTART.md) for repo work. Run `node .tasks/setup.mjs --offline` from a new checkout and open the returned URL. Omit `--offline` to check for updates. Linked worktrees share the primary checkout's board.

Read `.tasks/CLAUDE.md` for shared context, then `.tasks/TASKS.md` and the relevant `.tasks/tasks/<id>.md`. Use `node .tasks/board-server.mjs agent help` for commands. Reuse or create one task per change, use `checkin` for significant updates and `finish ID --by NAME --text RESULT` after verification. Leave decisions in Review.

Task records and shared notes are public when pushed. Keep private information out of them. Leave unrelated setup and update changes out of commits.
