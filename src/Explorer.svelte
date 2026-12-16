<script>
  import {
    Ellipsis,
    Search,
    Archive,
    ArchiveRestore,
    Folder,
    FolderOpen,
    FileText,
    FileCode,
    FilePlus,
    FolderPlus,
    ArrowUp,
    House,
    Upload,
    RefreshCw,
    Eye,
    EyeOff,
    Download,
    Check,
    X,
  } from '@lucide/svelte'
  import { home, parent, join } from './guest'
  let { vm, open, report, ready, start = home } = $props()
  let hasLegacy = $state(false),
    recovering = $state(false)
  async function exportPrevious() {
    if (
      !confirm(
        'Download your earlier Debian home folder, including hidden files? This ZIP can contain private data. Links and special files are skipped. Keep it safe.',
      )
    )
      return
    recovering = true
    try {
      const { recover } = await import('./legacy')
      const { archive, skipped } = await recover()
      saveAs(archive, 'ShaughVM-v2-home.zip')
      report('Use Restore in Projects to import this ZIP. ' + skipped + ' links or special files skipped.')
    } catch (e) {
      report(e.message)
    } finally {
      recovering = false
    }
  }
  $effect(() => {
    if (start === home && indexedDB.databases)
      indexedDB
        .databases()
        .then((list) => {
          hasLegacy = list.some((d) => d.name === 'cjFS_/blocks_terminal/')
        })
        .catch(() => {})
  })
  let path = $state(home),
    files = $state([]),
    showHidden = $state(false),
    create = $state(''),
    name = $state(''),
    picker,
    loading = $state(false)
  let visible = $derived(
    files.filter(
      (f) => (showHidden || !f.name.startsWith('.')) && f.name.toLowerCase().includes(query.toLowerCase()),
    ),
  )
  let request = 0
  let info = $state(null),
    query = $state(''),
    filter = $state(false),
    busy = $state(''),
    controller,
    folderPicker,
    zipPicker,
    storage = $state('')
  let crumbs = $derived(path.split('/').slice(1).filter(Boolean))
  export function current() {
    return path
  }
  async function usage() {
    const value = await navigator.storage?.estimate?.()
    if (value?.quota)
      storage =
        Math.ceil(value.usage / 1048576) +
        ' MiB used · ' +
        (value.quota / 1073741824).toFixed(1) +
        ' GiB quota'
  }
  function valid(name) {
    return name && !name.includes('/') && name !== '.' && name !== '..'
  }
  async function change(mode) {
    const f = info
    info = null
    try {
      if (mode === 'Delete') {
        if (!confirm('Permanently delete ' + f.path + (f.dir ? ' and its contents' : '') + '?')) return
        await vm.script('rm -r -- "$1"', [f.path])
      } else {
        const name = prompt(
          mode === 'Move' ? 'New absolute path including file name' : mode,
          mode === 'Duplicate' ? f.name + '-copy' : f.path,
        )
        if (!name) return
        const dest = name.startsWith('/') ? name : join(path, name)
        if (!dest.slice(1).split('/').every(valid) || dest.startsWith(f.path + '/'))
          throw Error('Choose a valid destination.')
        await vm.script(
          '[[ ! -e "$2" && ! -L "$2" ]] || { echo "Name in use" >&2; exit 1; }; ' +
            (mode === 'Duplicate' ? 'cp -aTn' : 'mv -nT') +
            ' -- "$1" "$2"',
          [f.path, dest],
        )
      }
      refresh()
    } catch (e) {
      report(e.message)
    }
  }
  const show = (msg) => (busy = msg)
  async function transfer(work) {
    if (busy) return
    controller = new AbortController()
    busy = 'Preparing…'
    try {
      await work(controller.signal)
    } catch (e) {
      report(e.name === 'AbortError' ? 'Transfer stopped. Completed files were kept.' : e.message)
    } finally {
      busy = ''
      refresh()
    }
  }
  function saveAs(data, name) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(data)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  }
  async function archive(file) {
    const dir = path
    await transfer(async (signal) => {
      const api = await import('./archive.js')
      if (file) await api.restore(vm, dir, file, signal, show)
      else saveAs(await api.pack(vm, dir, signal, show), (dir.split('/').pop() || 'root') + '.zip')
    })
    zipPicker.value = ''
  }
  export async function refresh(to = path) {
    if (!ready) return
    const id = ++request
    loading = true
    try {
      const result = await vm.list(to)
      if (id === request) {
        if (path !== to) query = ''
        path = to
        files = result
        create = ''
        info = null
        usage()
      }
    } catch (e) {
      report(e.message)
    } finally {
      if (id === request) loading = false
    }
  }
  $effect(() => {
    if (ready) refresh(start)
  })
  async function add() {
    if (!name.trim() || name.includes('/') || ['.', '..'].includes(name))
      return report('Enter a single filename.')
    try {
      const file = join(path, name)
      await vm.create(file, create === 'folder')
      if (create === 'file') open(file)
      name = ''
      await refresh()
    } catch (e) {
      report(e.message)
    }
  }
  function download(f) {
    transfer(async (signal) => saveAs(await vm.download(f, signal, show), f.name))
  }
  async function upload(items) {
    const target = path,
      files = Array.from(items)
    await transfer(async (signal) => {
      for (const file of files) {
        const parts = (file.webkitRelativePath || file.name).split('/')
        if (!parts.every(valid)) throw Error('Invalid path')
        let dir = target
        for (const part of parts.slice(0, -1)) {
          dir = join(dir, part)
          await vm.script('[[ ! -L "$1" ]] && mkdir -p -- "$1"', [dir])
        }
        await vm.upload(join(dir, parts.at(-1)), file, signal, show)
      }
    })
    picker.value = ''
    folderPicker.value = ''
  }
  async function drop(event) {
    event.preventDefault()
    const entries = Array.from(event.dataTransfer.items, (x) => x.webkitGetAsEntry?.()).filter(Boolean)
    if (!entries.length) return upload(event.dataTransfer.files)
    const files = []
    async function visit(entry) {
      if (entry.isFile) {
        const file = await new Promise((resolve, reject) => entry.file(resolve, reject))
        Object.defineProperty(file, 'webkitRelativePath', { value: entry.fullPath.slice(1) })
        files.push(file)
      } else {
        const reader = entry.createReader()
        for (;;) {
          const items = await new Promise((resolve, reject) => reader.readEntries(resolve, reject))
          if (!items.length) break
          for (const item of items) await visit(item)
        }
      }
    }
    try {
      for (const entry of entries) await visit(entry)
      await upload(files)
    } catch (e) {
      report(e.message)
    }
  }
  const size = (n) => (n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB')
</script>

<div class="files" role="region" aria-label="Files" ondragover={(e) => e.preventDefault()} ondrop={drop}>
  <input
    hidden
    type="file"
    accept=".zip"
    bind:this={zipPicker}
    onchange={() => archive(zipPicker.files[0])}
  />
  <input
    hidden
    multiple
    webkitdirectory
    type="file"
    bind:this={folderPicker}
    onchange={() => upload(folderPicker.files)}
  />
  <input hidden multiple type="file" bind:this={picker} onchange={() => upload(picker.files)} />
  <div class="tools">
    <button title="Home directory" onclick={() => refresh(home)}><House /></button>
    <button title="Parent folder" disabled={path === '/'} onclick={() => refresh(parent(path))}
      ><ArrowUp /></button
    >
    <button title="Refresh" onclick={() => refresh()}><RefreshCw class={loading ? 'spin' : ''} /></button>
    <div class="spacer"></div>
    <button
      title="New file"
      onclick={() => {
        create = 'file'
        name = ''
      }}><FilePlus /></button
    >
    <button
      title="New folder"
      onclick={() => {
        create = 'folder'
        name = ''
      }}><FolderPlus /></button
    >
    <button title="Upload files" onclick={() => picker.click()}><Upload /></button>
    <button title="Show hidden files" aria-pressed={showHidden} onclick={() => (showHidden = !showHidden)}
      >{#if showHidden}<EyeOff />{:else}<Eye />{/if}</button
    >
  </div>
  <div class="filepath">
    <button title="Filesystem root" onclick={() => refresh('/')}><FolderOpen size={16} />/</button>
    {#each crumbs as part, i}<button onclick={() => refresh('/' + crumbs.slice(0, i + 1).join('/'))}
        >{part}/</button
      >{/each}
  </div>
  <div class="tools extra">
    <button
      title="Filter files"
      onclick={() => {
        filter = !filter
        query = ''
      }}><Search /></button
    >
    <button title="Upload folder" onclick={() => folderPicker.click()}><FolderPlus />Import</button>
    <button title="Export this folder as ZIP" disabled={!!busy} onclick={() => archive()}
      ><Archive />ZIP</button
    >
    <button title="Restore ZIP into new folder" onclick={() => zipPicker.click()}
      ><ArchiveRestore />Restore</button
    >
  </div>
  {#if filter}<input placeholder="Filter this folder" bind:value={query} />{/if}
  {#if busy}<div class="transfer" role="status">
      {busy}<button class="btn" onclick={() => controller.abort()}>Cancel</button>
    </div>{/if}
  {#if info}
    <div class="pad stack fileinfo">
      <div class="line">
        <b>{info.name}</b>
        <div class="spacer"></div>
        <button title="Dismiss" onclick={() => (info = null)}><X size={16} /></button>
      </div>
      <small>Mode {info.mode} · {info.kind === 'd' ? 'Folder' : size(info.size)}</small>
      <div class="line">
        {#each ['Rename', 'Move', 'Duplicate', 'Delete'] as op}<button
            class="textlink"
            onclick={() => change(op)}>{op}</button
          >{/each}
      </div>
    </div>
  {/if}
  {#if create}
    <form
      class="tools"
      onsubmit={(e) => {
        e.preventDefault()
        add()
      }}
    >
      <input placeholder={'New ' + create + ' name'} bind:value={name} required />
      <button title="Create" type="submit"><Check /></button>
      <button title="Cancel" type="button" onclick={() => (create = '')}><X /></button>
    </form>
  {/if}
  {#if hasLegacy && path === home}
    <button class="btn" disabled={recovering} onclick={exportPrevious}
      ><Download size={16} />{recovering ? 'Preparing archive…' : 'Export previous Debian home'}</button
    >
  {/if}
  <div class="flist">
    {#if path !== home && path !== '/'}<button class="file" onclick={() => refresh(parent(path))}
        ><Folder />..</button
      >{/if}
    {#each visible as f}
      <div class="fileline">
        <button
          class="file"
          title={f.path + ' · ' + f.mode}
          onclick={() => (f.dir ? refresh(f.path) : open(f.path))}
        >
          {#if f.dir}<Folder class="folder" />{:else if /\.(c|py|lua|rb|js)$/.test(f.name)}<FileCode
            />{:else}<FileText />{/if}
          <span>{f.name}</span><small>{f.dir ? '<DIR>' : size(f.size)}</small>
        </button>
        {#if !f.dir}<button class="download" title={'Download ' + f.name} onclick={() => download(f)}
            ><Download size={15} /></button
          >{/if}
        <button
          class="download"
          title={'Actions for ' + f.name}
          onclick={() => (info = info === f ? null : f)}><Ellipsis size={16} /></button
        >
      </div>
    {:else}
      <p class="pad">{loading || !ready ? 'Reading disk…' : 'Empty folder'}</p>
    {/each}
  </div>
  <div class="count">
    {visible.length}
    {visible.length === 1 ? 'item' : 'items'}<span class="spacer"></span><small
      >{storage || 'Drop files here'}</small
    >
  </div>
</div>
