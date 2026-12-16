<script>
  import { onMount } from 'svelte'
  import { basicSetup } from 'codemirror'
  import { EditorView, keymap } from '@codemirror/view'
  import { EditorState, Prec } from '@codemirror/state'
  import { oneDark } from '@codemirror/theme-one-dark'
  import { Save, X } from '@lucide/svelte'
  import { short } from './guest'
  let { vm, path, close, refresh, report, dirty = $bindable() } = $props()
  let editor,
    view,
    saved,
    writing = $state(false),
    loaded = $state(false)
  async function save() {
    if (!dirty || writing) return
    writing = true
    try {
      const current = await (await vm.read(path)).text()
      if (current !== saved && !confirm('This file changed in Linux. Replace its newer contents?')) return
      const next = view.state.doc.toString()
      await vm.save(path, new TextEncoder().encode(next))
      saved = next
      dirty = view.state.doc.toString() !== saved
      refresh()
    } catch (e) {
      report(e.message)
    } finally {
      writing = false
    }
  }
  export function activate() {
    view?.requestMeasure()
    view?.focus()
  }
  export function mayClose() {
    return !writing && (!dirty || confirm('Discard your unsaved edits?'))
  }
  onMount(() => {
    let active = true
    async function mount() {
      const data = await vm.read(path, 2 * 1024 * 1024)
      if (data.size > 2 * 1024 * 1024) throw Error('Use Vim to edit files over 2 MiB.')
      saved = new TextDecoder('utf-8', { fatal: true }).decode(await data.arrayBuffer())
      if (saved.includes('\0')) throw Error('Binary file. Use the download button.')
      const language = path.endsWith('.py')
        ? (await import('@codemirror/lang-python')).python()
        : path.endsWith('.c')
          ? (await import('@codemirror/lang-cpp')).cpp()
          : path.endsWith('.js')
            ? (await import('@codemirror/lang-javascript')).javascript()
            : []
      if (!active) return
      view = new EditorView({
        parent: editor,
        state: EditorState.create({
          doc: saved,
          extensions: [
            basicSetup,
            oneDark,
            language,
            EditorView.lineWrapping,
            EditorView.updateListener.of((u) => {
              if (u.docChanged) dirty = u.state.doc.toString() !== saved
            }),
            Prec.high(
              keymap.of([
                {
                  key: 'Mod-s',
                  run() {
                    save()
                    return true
                  },
                },
              ]),
            ),
          ],
        }),
      })
      loaded = true
      view.focus()
    }
    mount().catch((e) => {
      if (active) {
        report(e.message)
        close()
      }
    })
    return () => {
      active = false
      view?.destroy()
    }
  })
</script>

<svelte:window
  onbeforeunload={(e) => {
    if (dirty || writing) e.preventDefault()
  }}
/>
<div class="editing">
  <div class="tools">
    <span title={path}>{short(path)}{dirty ? ' *' : ''}</span>
    <div class="spacer"></div>
    <button title="Save file" class="btn primary" disabled={!dirty || writing} onclick={save}
      ><Save size={16} />{writing ? 'Saving…' : dirty ? 'Save' : 'Saved'}</button
    >
    <button title="Close editor" onclick={close}><X /></button>
  </div>
  {#if !loaded}<small class="pad">Opening…</small>{/if}
  <div class="code" bind:this={editor}></div>
</div>
