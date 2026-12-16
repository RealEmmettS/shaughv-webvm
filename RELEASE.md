# ShaughVM 3.0 release notes

## What changed

The original project dates to January 2022. The fork's January 16–18, 2026 changes include [ed8cae5](https://github.com/RealEmmettS/shaughv-webvm/commit/ed8cae5), which credits Claude Opus 4.5. Version 3 replaces the earlier SvelteKit project, bundled terminal scripts, retired Claude panel, URL key handling, blog scraping, broken font path, duplicate CI, alternating title and old deployment guide. It preserves the computer logo, custom domain, GitHub Pages deployment and Apache license.

* CheerpX 1.5.4, xterm.js 6, UTF-8 input, C.UTF-8 locale, synchronized console resizing, flow control and optional WebGL.
* A single interactive Bash. Additional work such as file transfers uses separate noninteractive guest processes with byte devices. Multiple interactive shells remain disabled because console isolation was unreliable.
* Classic DOS and Modern Terminal layouts, touch controls, local artwork, skippable animation and reduced motion. Activity lights represent runtime events, not CPU percentages.
* Debian 12 and Alpine 3.25 x86 with Xorg and i3. Each build uses a package manifest and the current repositories for those release lines. Package revisions and image IDs can change between builds.
* A service worker coalesces concurrent requests, verifies the SHA-256 digest of each decompressed 128 KiB block and caches the compressed data. Zero blocks require no network requests. The Pages build traces both cold boots and groups their compressed blocks into static packs. Every block is still available individually. Frontend-only pushes reuse the previous successful main build’s disks when that short-lived artifact is available. The release gate rejects output at or above 786,432,000 bytes, the size of the previous Debian image alone. See [Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).
* IndexedDB overlays are keyed by image identity. Projects and history have independent, stable keys. Browsers with Web Locks prevent competing project mounts. The January recovery reader uses the read-only transaction mode. The pristine image used by `scripts/legacy.mjs` had SHA-256 `a09f2749c96ed8162b9354e400102e985fa03869ef3a89aa5616dd6a25bc589e`. The repository contains just the compressed home recovery subset.
* All 60 labs use seeded generators, outcome checks, hints and worked solutions. Firebase progress and the agent are optional. Account preview is distinct from a live Firebase session.

## Qualification

After `npm ci`, run `npm test`, `npm audit` and `npm run build`. For the browser checks, install test engines with `npx playwright install chromium firefox webkit`, start preview and run `npm run smoke`. Set `TEST=https://shaughvm.com/` to check production. Pass an engine name after `--` for a single engine. The runner uses fresh contexts. Reported command times include automation, input and terminal rendering. Chromium heap and main-thread task samples exclude WebAssembly and worker memory and CPU. They are not system resource estimates.

Local qualification included the following checks.

* Four generated attempts per lab in Bash with failing and passing states. Additional alternate solutions and a separate sweep of every worked example inside CheerpX.
* Chromium, Firefox and WebKit boot and repeated navigation. Bash, Vim, Nano, Python, Node, Git, a compiled C program, desktop graphics and touch viewport checks.
* Byte comparison of a 5,242,907-byte binary through upload, download, ZIP, restore and reload. A separate disposable CheerpX 1.2.3 profile recovered a 4,608,000-byte file and a note through the legacy exporter.
* Mocked streaming APIs with split UTF-8 input, failure and cancellation. A real disposable guest verified a mock agent's edit, offline command and undo. The project snapshot excluded a separate private file and a test .env.
* Local Firestore emulator checks for allowed operations, invalid fields, wrong versions, completion rollback, unauthorized users and cross-account access. External GitHub, VPN and billable inference were not used for qualification.

## Known limits

* CheerpX is an x86 user-space runtime. Kernel capabilities, ICMP ping and some desktop applications that expect a full system bus can fail. Use the toolbar's Projects and editor tools. If a long series of child processes makes the guest unresponsive, save open work and choose **ShaughVM → Restart Linux**. A synthetic stress run encountered a runtime fault after hundreds of child processes.
* The browser downloads the CheerpX runtime from its vendor and uncached disk blocks from Pages. The cache is not a complete offline installation. Permissions, site data eviction and private browsing can affect storage.
* The account popup requires a separate GitHub OAuth registration, Firebase configuration and deployed Firestore rules. The app defaults to guest mode. Real network access depends on an authorized tailnet. Direct browser inference depends on provider CORS, supported models and the user's API billing. Native 64-bit agent CLIs and subscription sign-in are outside this 32-bit build.
* WebKit automation and mobile viewport tests do not establish physical iPhone or Safari compatibility. Browser benchmarks should be repeated on the target device and network.
