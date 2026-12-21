# ShaughVM

Use [README.md](README.md) for setup, data boundaries and disk builds. Run `npm test` and `npm run build` from the repository root. Keep the browser VM independent of account services and leave persistent project storage compatible across guest upgrades. Never use a user's existing profile for destructive tests. The deployed app is static GitHub Pages output.

## Task management system

Use [SHAUGHV Tasks](https://github.com/RealEmmettS/shaughv-tasks/blob/main/AGENT-QUICKSTART.md) for repo work. Run `node .tasks/setup.mjs --offline` from a new checkout and open the returned URL. Omit `--offline` to check for updates. Linked worktrees share the primary checkout's board.

Read `.tasks/CLAUDE.md` for shared context, then `.tasks/TASKS.md` and the relevant `.tasks/tasks/<id>.md`. Use `node .tasks/board-server.mjs agent help` for commands. Reuse or create one task per change, use `checkin` for significant updates and `finish ID --by NAME --text RESULT` after verification. Leave decisions in Review.

Task records and shared notes are public when pushed. Keep private information out of them. Leave unrelated setup and update changes out of commits.
