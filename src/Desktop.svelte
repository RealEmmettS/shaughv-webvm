<script>
  import { onMount } from 'svelte'
  import Explorer from './Explorer.svelte'
  import Editor from './Editor.svelte'
  import { diskURL, projectKey, Guest, home } from './guest'
  import { launch } from './desktop'
  import { network } from './network.svelte.js'
  import logo from '../assets/shaughv-logo.png'
  import { Monitor, Maximize, Terminal, Folder, FileText, Search, Clipboard, Keyboard } from '@lucide/svelte'
  const classic = localStorage.getItem('theme') !== 'modern'

  let canvas,
    box,
    linux,
    release,
    observer,
    frame,
    log = $state(''),
    running = $state(false),
    slow = $state(false),
    err = $state(''),
    help = $state(false)
  let status = $state('Preparing Alpine'),
    cx,
    closed = false,
    io,
    input,
    timeout
  const guest = new Guest()
  let side = $state(false),
    selected = $state(''),
    editor = $state(),
    explorer = $state()
  function closeFile() {
    if (editor && !editor.mayClose()) return false
    selected = ''
    return true
  }
  function openFile(path) {
    if (closeFile()) selected = path
  }
  async function scratch() {
    try {
      const path = home + '/Projects/note-' + crypto.randomUUID().slice(0, 6) + '.txt'
      await guest.create(path, false)
      openFile(path)
      explorer?.refresh()
    } catch (e) {
      err = e.message
    }
  }
  let keys = ['1', '2', '3', '4']
  function size() {
    if (!linux || !box) return
    const { width: w, height: h } = box.getBoundingClientRect()
    if (!w || !h) return
    const ratio = Math.min(1920 / w, 1440 / h, Math.max(1, 1024 / w, 768 / h))
    linux.setKmsCanvas(canvas, 2 * Math.floor((w * ratio) / 2), 2 * Math.floor((h * ratio) / 2))
  }
  async function start() {
    if (navigator.locks)
      await new Promise((ok, fail) =>
        navigator.locks
          .request(projectKey, { ifAvailable: true }, (lock) => {
            if (!lock) return fail(Error('Close the other ShaughVM tab to release the project disk.'))
            return new Promise((done) => {
              release = done
              ok()
            })
          })
          .catch(fail),
      )
    status = 'Loading desktop runtime'
    cx = await import('@leaningtech/cheerpx')
    const base = await cx.GitHubDevice.create(diskURL('alpine'))
    const cache = await cx.IDBDevice.create('shaughvm-' + globalThis.shaughImages.alpine)
    const root = await cx.OverlayDevice.create(base, cache)
    const projects = await cx.IDBDevice.create(projectKey)
    input = await cx.DataDevice.create()
    io = await cx.IDBDevice.create('desktop-clipboard')
    linux = await cx.Linux.create({
      mounts: [
        { type: 'ext2', dev: root, path: '/' },
        { type: 'dir', dev: projects, path: '/home/user/Projects' },
        { type: 'dir', dev: io, path: '/transfer' },
        { type: 'dir', dev: input, path: '/data' },
        { type: 'devs', path: '/dev' },
        { type: 'devpts', path: '/dev/pts' },
        { type: 'proc', path: '/proc' },
        { type: 'sys', path: '/sys' },
      ],
      networkInterface: network(),
    })
    if (closed) {
      linux.delete()
      return
    }
    guest.cx = linux
    guest.input = input
    guest.output = io
    const decoder = new TextDecoder()
    function showDesktop() {
      if (closed || running) return
      running = true
      slow = false
      status = 'Xorg · i3'
      canvas.focus()
      clearTimeout(timeout)
    }
    let graphical = false
    linux.setCustomConsole(
      (bytes, vt) => {
        if (vt !== 7 && !running) log = (log + decoder.decode(bytes, { stream: true })).slice(-3400)
        if (graphical && log.includes('i3bar')) showDesktop()
      },
      100,
      32,
    )
    size()
    linux.setActivateConsole((vt) => {
      if (vt === 7) {
        graphical = true
        status = 'Starting the window manager'
        // Xorg can activate VT7 long before i3 initializes on a cold network.
        // Only the window manager's own log can mark the session ready.
        if (log.includes('i3bar')) showDesktop()
      }
    })
    observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(size)
    })
    observer.observe(box)
    status = 'Starting Xorg and i3'
    const result = await linux.run('/bin/sh', ['-c', launch], { uid: 0, gid: 0, cwd: '/' })
    if (!closed) throw Error('Desktop stopped (' + result.status + ')')
  }
  async function run(cmd) {
    err = ''
    try {
      if (!running) return
      const result = await linux.run('/bin/sh', ['-c', cmd], {
        uid: 1000,
        gid: 1000,
        cwd: '/home/user/Projects',
        env: [
          'HOME=/home/user',
          'USER=user',
          'DISPLAY=:0',
          'XDG_RUNTIME_DIR=/run/user/1000',
          'PATH=/usr/local/bin:/usr/bin:/bin',
          'XAUTHORITY=/home/user/.Xauthority',
        ],
      })
      if (result.status) throw Error('The desktop action failed. Try the keyboard shortcut.')
      canvas.focus()
    } catch (e) {
      err = e.message
    }
  }
  async function clip(copy) {
    try {
      if (copy) {
        await run('xclip -o -selection clipboard >/transfer/clip')
        if (!err) await navigator.clipboard.writeText(await (await io.readFileAsBlob('/clip')).text())
      } else {
        await input.writeFile('/clip', await navigator.clipboard.readText())
        await run('xclip -selection clipboard </data/clip; rm /data/clip')
      }
    } catch (e) {
      err = e.message
    }
  }
  // CheerpX's on-screen keyboard inserts after a sentinel. A second pointer
  // click on the KMS surface can move the caret before it, swallowing a key.
  function keepCaret(event) {
    const field = event.target
    if (
      field instanceof HTMLTextAreaElement &&
      field.parentElement === document.body &&
      !event.isComposing &&
      field.value === '_' &&
      field.selectionStart === 0
    ) {
      field.setSelectionRange(1, 1)
    }
  }
  onMount(() => {
    window.addEventListener('beforeinput', keepCaret, true)
    timeout = setTimeout(() => {
      if (!running && !closed) slow = true
    }, 20000)
    start().catch((e) => (err = e.message))
    return () => {
      window.removeEventListener('beforeinput', keepCaret, true)
      closed = true
      cancelAnimationFrame(frame)
      clearTimeout(timeout)
      observer?.disconnect()
      linux?.delete()
      release?.()
    }
  })
</script>

<svelte:head><title>Alpine desktop · ShaughVM</title></svelte:head>
<div class="app desktop" class:dos={classic} class:modern={!classic}>
  <header>
    <a class="brand" href="/"><img alt="" src={logo} />ShaughVM</a>
    <strong>Alpine</strong>
    <button title="Launcher" disabled={!running} onclick={() => run('dmenu_run')}><Search size={18} /></button
    >
    <button title="Terminal" disabled={!running} onclick={() => run('xterm -fa "DejaVu Sans Mono" -fs 13')}
      ><Terminal size={18} /></button
    >
    <button
      title="Projects"
      disabled={!running}
      onclick={() => {
        side = !side
        if (side) explorer?.refresh(home + '/Projects')
      }}><Folder size={18} /></button
    >
    <button title="Editor" disabled={!running} onclick={scratch}><FileText size={18} /></button>
    {#each keys as key}<button
        class="ws"
        disabled={!running}
        onclick={() =>
          run('i3-msg -s "$(find /run /tmp -name \'ipc-socket.*\' 2>/dev/null | head -1)" workspace ' + key)}
        >{key}</button
      >{/each}
    <div class="spacer"></div>
    <button title="Keyboard and clipboard" onclick={() => (help = !help)}><Keyboard size={18} /></button>
    <button
      title="Fullscreen"
      onclick={() =>
        document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()}
      ><Maximize size={17} /></button
    >
  </header>
  <div class="canvasbox" bind:this={box}>
    <canvas tabindex="0" bind:this={canvas} aria-label="Alpine Linux desktop"></canvas>
    {#if !running}
      <div class="startup">
        <h2 role="status">{status}</h2>
        <p>The first launch downloads desktop components. Keep this tab open.</p>
        {#if slow}
          <p>Still waiting for the desktop. If startup has stalled, you can retry with cached downloads.</p>
          <button class="btn" onclick={() => location.reload()}>Retry startup</button>
        {/if}
        <pre>{log.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')}</pre>
      </div>
    {/if}
    {#if running}
      <div class="filepanel" hidden={!side}>
        <div class="titlebar">
          <Folder size={17} />Files
          <div class="spacer"></div>
          <button onclick={() => (side = false)}>Close</button>
        </div>
        <div class="content">
          <Explorer
            bind:this={explorer}
            vm={guest}
            ready={true}
            start={home + '/Projects'}
            open={openFile}
            report={(msg) => (err = msg)}
          />
        </div>
      </div>
      {#if selected}{#key selected}<div class="overlay">
            <Editor
              bind:this={editor}
              vm={guest}
              path={selected}
              close={closeFile}
              refresh={() => explorer?.refresh()}
              report={(msg) => (err = msg)}
            />
          </div>{/key}{/if}
    {/if}
    {#if help}
      <section class="popup pad stack">
        <strong>Desktop controls</strong>
        <p>
          Alt + Enter opens a terminal. Alt + D opens the launcher. Use the folder for Projects or the page
          for a new note. Alt + 1–4 switches workspaces. Alt + Q closes a window.
        </p>
        <button disabled={!running} onclick={() => clip(false)}
          ><Clipboard size={17} />Send clipboard to Linux</button
        >
        <button disabled={!running} onclick={() => clip(true)}>Copy clipboard from Linux</button>
        <a href="/"><Monitor size={17} />Return to Debian</a>
        <button
          onclick={() => {
            help = false
            canvas.focus()
          }}>Close</button
        >
      </section>
    {/if}
    {#if err}<button class="error" onclick={() => (running ? (err = '') : location.reload())}
        >{err} {running ? 'Dismiss' : 'Retry'}</button
      >{/if}
  </div>
</div>

<style>
  .desktop {
    height: 100dvh;
    display: flex;
    flex-direction: column;
  }
  .desktop header {
    gap: 16px;
    overflow-x: auto;
  }
  .desktop header button {
    min-width: 30px;
    min-height: 32px;
  }
  .desktop button:hover {
    color: var(--a);
    background: var(--hover);
  }
  .canvasbox {
    flex: 1;
    min-height: 0;
    position: relative;
  }
  canvas {
    width: 100%;
    height: 100%;
    outline: none;
    background: #111230;
    display: block;
  }
  .startup {
    position: absolute;
    inset: 0;
    padding: 5vw;
    overflow: auto;
    background: var(--base);
  }
  pre {
    white-space: pre-wrap;
    font: 14px/1.5 monospace;
    color: var(--a);
  }
  .filepanel {
    position: absolute;
    right: 0;
    top: 0;
    bottom: 0;
    background: var(--bg);
    width: min(430px, 100%);
    display: flex;
    flex-direction: column;
    border: 2px solid var(--edge);
    overflow: auto;
    z-index: 4;
  }
  .overlay {
    position: absolute;
    inset: 5%;
    background: var(--bg);
    z-index: 7;
    box-shadow: 0 10px 70px #000a;
    border: 2px solid var(--a);
  }
  .overlay :global(.editing) {
    top: 0;
  }
  .desktop .popup {
    top: 8px;
    right: 12px;
    left: auto;
    padding: 18px;
  }
  @media (max-width: 740px) {
    .desktop header {
      gap: 4px;
    }
    .ws,
    strong,
    .brand img {
      display: none;
    }
    .desktop .brand {
      font-size: 16px;
    }
  }
</style>
