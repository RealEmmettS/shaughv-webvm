# ShaughVM 3.0

[Open the terminal](https://shaughvm.com/) · [Start Alpine](https://shaughvm.com/alpine/)

Run a Debian Bash session or an Alpine i3 desktop in a browser. ShaughVM uses CheerpX for 32-bit x86 execution, Svelte for the workspace, xterm.js for the console and CodeMirror for editing. The GitHub Pages deployment serves static files. There is no ShaughVM shell server, upload endpoint or API relay.

## First session

* Classic DOS opens by default. Select **View → Modern Terminal** to change it. The settings button switches back. Scanlines, glow and WebGL rendering are optional.
* Try `ls -la`, `cd ~/examples` or `nano Welcome.txt`. Use **F2** for Files, **F3** for Library, **F4** for Learn Linux, **F6** for search and **F9** for View in Classic DOS. Interactive programs such as Vim retain their alternate-screen shortcuts.
* Put durable work in **~/Projects**. Debian and Alpine share that local disk. Close the other tab before switching. A browser that clears site data can remove every project, so export important work.
* Use **Files → ZIP** to download a folder. Restore unpacks into a new directory. The ZIP limit is 128 MiB and 4,096 entries. Use `tar` in Bash and download the resulting file for larger trees, symlinks or Unix modes. CodeMirror handles UTF-8 files up to 2 MiB. Files refreshes on demand after shell changes.
* **Learn Linux** has 12 chapters of five challenges. Click the practice folder command, then press Enter in Bash. Checks run against your files. Hints and worked solutions are optional. New attempts use 128 random bits and a versioned generator. Resume uses the same seed. Progress for guests lasts in the current tab.
* **ShaughVM → Alpine desktop** starts Xorg and i3. Use Alt+Enter for xterm, Alt+D for the launcher and Alt+1 through Alt+4 for workspaces. The toolbar includes Projects, an editor, clipboard actions and a link back to Debian.

## Local data and upgrades

A new OS build gets its own overlay. Changes outside Projects can be specific to that build. Bash history lives on a separate local disk. Customize the prompt and aliases in `~/.shaughrc`. The old Claude integration's saved API key is removed on startup. Rotate any credentials previously shared in a URL.

For the January 18, 2026 Debian build, look for **Export previous Debian home** in the home directory of Files, using the original browser and origin. The exporter reads the earlier IndexedDB store without mounting or updating it. It checks the ext2 layout and combines local blocks with a small fallback derived from the public image. It includes hidden files, skips links and special files, and enforces the ZIP limits. Inspect the private ZIP before sharing. Open Projects and select Restore to import a copy. Old Alpine changes stay in their old IndexedDB store.

## Optional services

* **Network** restarts Linux with a browser-side Tailscale connection or your HTTPS Headscale server. Only connect to networks you trust. The browser HTTP check measures the site, not guest connectivity. ICMP ping fails in this CheerpX runtime. No VPN account is needed for local lessons.
* **Coding agent** uses a session API key. Open a subfolder of Projects and inspect the scope before approving. The provider receives prompts, selected file content and tool results, and can charge your account. Do not use sensitive projects. Keys stay in JavaScript memory until disconnect or page teardown. OpenAI, Anthropic, Google, Qwen, Kimi and xAI adapters use direct HTTPS. Model availability varies. xAI and Kimi have experimental browser support.
* The agent sees a snapshot of up to 100 small UTF-8 files, excluding hidden paths and common secret names. Its commands run on a disposable, offline Debian copy. Its explicit edits update the project, with a diff and undo checkpoint. The snapshot and exclusions cannot detect every secret. Review generated code before running it in the main session.
* GitHub sign-in is an explicitly labeled animation preview until a Firebase project is configured. The preview uses a fictional identity. No live account or cross-device sync is required to use Linux.

## Development

Use Node 24, npm, Git and Bash with standard Unix tools.

```sh
npm ci
npm test
npm run dev
```

Open http://127.0.0.1:5137/ directly. The service worker supplies cross-origin isolation and translates virtual disk reads into hashed blocks. The first visit may reload once. Use a fresh browser profile for testing. Local Vite uses the published static disk assets unless you provide `public/disks/images.json` and its corresponding files. `npm run build` writes `dist`. Stop the development server before `npm run preview`.

On an x86-64 Linux build host with Docker, i386 support, sudo, e2fsprogs and Python 3, run `bash scripts/images.sh` in a clean checkout. This creates `disks/`, which can be moved under `dist/` after the web build. See [the package manifest](dockerfiles/packages), [build pipeline](.github/workflows/deploy.yml) and [release notes](RELEASE.md). Never commit generated disks or private configuration.

### Project tasks

We use [SHAUGHV Tasks](https://shaughv.com/tasks) to track work on ShaughVM. From the repo root, run `node .tasks/setup.mjs --offline` and open the local URL it prints. The board includes its own dependencies. Omit `--offline` to check for updates.

Linked Git worktrees share one running board. Across clones, share changes by committing [the task list](.tasks/TASKS.md) and the corresponding records in `.tasks/tasks/`. Task notes and shared memory are public when pushed. Keep private data out of them. Local settings, logs and `.tasks/secure/` are ignored.

### Optional Firebase setup

The site works without these steps. Only use Spark without a linked billing account. Set up the [GitHub provider](https://firebase.google.com/docs/auth/web/github-auth), authorize the site origin and set the OAuth callback shown in Firebase. Keep the GitHub secret in Firebase. Create Firestore and deploy [the per-user rules](firestore.rules) before enabling the frontend. Set the repository Actions variable `VITE_FIREBASE_CONFIG` to the public web-app configuration as JSON and rebuild. Never put a service account, OAuth secret or model key in a Vite variable.

Authentication uses a separate unisolated page so OAuth can open a provider popup. The only Firestore payload is lesson number, course version, attempt seed and completion flag under the authenticated user's path. No files, VM activity, commands, keys or model conversations belong there. The account does not provide a separate browser disk.

## Credits and licensing

ShaughVM is derived from [Leaning Technologies' WebVM](https://github.com/leaningtech/webvm). The application source retains the [Apache 2.0 license](LICENSE.txt). CheerpX is loaded from Leaning Technologies and is subject to its own terms. Linux packages, fonts and other third-party dependencies retain their respective licenses.
