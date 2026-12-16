<script>
  import {
    Search,
    ArrowLeft,
    ChevronRight,
    Check,
    BookOpen,
    Lightbulb,
    RotateCcw,
    Play,
    ArrowUpRight,
  } from '@lucide/svelte'
  import { profile, progress } from './progress.svelte.js'
  import { tick } from 'svelte'
  import { chapters, mission, library, seed, count } from './learn'
  let { panel = $bindable(), vm, insert, refresh, report, classic, account } = $props()
  let query = $state(''),
    selection = $state(null),
    level = $state(null),
    hints = $state(0),
    result = $state(''),
    busy = $state(false)
  let chapter = $state(null)
  let completed = $derived(
    Object.values(profile.labs)
      .filter((x) => x.completed)
      .map((x) => x.lesson),
  )
  const titles = Array.from({ length: count }, (_, i) => mission(i, '0'.repeat(32)).title)
  $effect(() => {
    const uid = profile.uid
    level = null
    chapter = null
  })
  let hits = $derived(
    library.filter((x) =>
      (x.name + ' ' + x.meaning + ' ' + x.flags).toLowerCase().includes(query.toLowerCase()),
    ),
  )
  async function begin(i, replay = false) {
    if (busy) return
    busy = true
    try {
      const owner = profile.uid
      const m = mission(i, replay ? seed() : profile.labs[i]?.seed || seed())
      await vm.script(
        'set -e; mkdir -p ~/Lab; if [[ ! -d "$1" ]]; then mkdir -- "$1"; cd -- "$1"; ' +
          (m.setup || ':') +
          '; fi',
        [m.dir],
      )
      if (owner !== profile.uid) return
      progress(i, m.id)
      chapter = Math.floor(i / 5)
      level = m
      panel = 'Learn Linux'
      result = ''
      hints = 0
      refresh()
    } catch (e) {
      report(e.message)
    } finally {
      busy = false
    }
  }
  async function check() {
    busy = true
    try {
      const owner = profile.uid,
        attempt = level
      const data = await vm.script(
        'cd -- "$1" || exit 1; if ' + level.check + '; then echo yes; else echo no; fi',
        [level.dir],
      )
      const verdict = (await data.text()).trim()
      if (owner !== profile.uid || attempt !== level) return
      result = verdict
      if (result === 'yes' && !completed.includes(level.index)) {
        progress(level.index, level.id, true)
      }
    } catch (e) {
      report(e.message)
    } finally {
      busy = false
    }
  }
  function back() {
    level = null
    result = ''
    hints = 0
  }
  $effect(() => {
    if (panel === 'Learn Linux' || panel === 'Library') {
      const state = [level, chapter]
      tick().then(() => document.querySelector('aside .content:not([hidden])')?.scrollTo(0, 0))
    }
  })
</script>

{#if panel === 'Library'}
  <div class="pad stack">
    <label class="searchbox"
      ><Search size={18} /><input placeholder="Search commands or tasks" bind:value={query} /></label
    >
    <small>{hits.length} {hits.length === 1 ? 'command' : 'commands'}</small>
    <div class="records">
      {#each hits as item}
        <button
          class="item library"
          onclick={() => (selection = selection === item.name ? null : item.name)}
          aria-expanded={selection === item.name}
        >
          <b>{item.name}</b><span>{item.meaning}</span><ChevronRight size={16} />
        </button>
        {#if selection === item.name}
          <div class="reference stack">
            <p>{item.flags}</p>
            <code>{item.example}</code>
            <div class="line">
              <button class="btn primary" onclick={() => insert(item.example)}
                ><ArrowUpRight size={16} />Insert</button
              >
              <button class="btn" onclick={() => begin(item.lesson)} disabled={busy}
                ><BookOpen size={15} />Practice</button
              >
            </div>
          </div>
        {/if}
      {/each}
      {#if !hits.length}<p>Try a task like “files” or “text”.</p>{/if}
    </div>
  </div>
{:else if panel === 'Learn Linux'}
  <div class="pad stack">
    {#if !level}
      {#if chapter === null}
        <h2>Linux essentials</h2>
        <small>{completed.length} of {count} labs complete</small>
        <div class="segments">
          {#each chapters as _, i}<i
              class:passed={completed.filter((n) => Math.floor(n / 5) === i).length === 5}
            ></i>{/each}
        </div>
        <div class="records">
          {#each chapters as name, i}
            <button class="item lab" onclick={() => (chapter = i)}>
              <b>{String(i + 1).padStart(2, '0')}</b>
              <span
                >{name}<small>{completed.filter((n) => Math.floor(n / 5) === i).length} / 5 complete</small
                ></span
              >
              <ChevronRight size={17} />
            </button>
          {/each}
        </div>
      {:else}
        <button class="textlink" onclick={() => (chapter = null)}><ArrowLeft size={15} />All chapters</button>
        <h2>{chapters[chapter]}</h2>
        <div class="records">
          {#each titles.slice(chapter * 5, chapter * 5 + 5) as title, offset}
            {@const i = chapter * 5 + offset}
            <button class="item lab" disabled={busy} onclick={() => begin(i)}>
              <b
                >{#if completed.includes(i)}<Check size={18} />{:else}{offset + 1}{/if}</b
              >
              <span>{title}<small>{profile.labs[i] ? 'Resume' : 'Start lesson'}</small></span><ChevronRight
                size={17}
              />
            </button>
          {/each}
        </div>
      {/if}
      {#if !profile.uid}<small>Guest progress lasts for this tab.</small>{/if}
      {#if profile.message}<small>{profile.message}</small>{/if}
    {:else}
      <button class="textlink" onclick={back} disabled={busy}><ArrowLeft size={15} /> All lessons</button>
      <small>{String(level.index + 1).padStart(2, '0')} / {chapters[Math.floor(level.index / 5)]}</small>
      <h2>{level.title}</h2>
      <p>{level.description}</p>
      <div class="task stack">
        <strong>Your task</strong>
        <p>{level.goal}</p>
      </div>
      <small>Start in your practice folder</small>
      <button class="cmd" title="Insert in terminal" onclick={() => insert('cd ~/' + level.folder)}
        >cd ~/{level.folder}<ArrowUpRight size={18} /></button
      >
      {#if result === 'yes'}
        <div class="success"><Check size={18} /> Correct! Lab complete.</div>
        <button
          class="btn primary"
          disabled={busy}
          onclick={() => (level.index + 1 < count ? begin(level.index + 1) : back())}
          >{level.index + 1 < count ? 'Next lesson' : 'All lessons'}<ChevronRight size={17} /></button
        >
      {:else}
        {#if result === 'no'}<p role="status" class="warning">
            Keep going. Check the result in your practice folder.
          </p>{/if}
        <button class="btn primary" disabled={busy} onclick={check}
          ><Play size={15} />{busy ? 'Checking…' : 'Check my work'}</button
        >
        {#if hints > 0}<p>{level.hint}</p>{/if}
        {#if hints > 1}<p>{level.more}</p>{/if}
        {#if hints > 2}<code>{level.solution}</code>
        {:else}<button class="btn" onclick={() => hints++}
            ><Lightbulb size={16} />{['Give me a hint', 'Another hint', 'Show solution'][hints]}</button
          >{/if}
      {/if}
      <button class="textlink" disabled={busy} onclick={() => begin(level.index, true)}
        ><RotateCcw size={15} />Practice again</button
      >
    {/if}
  </div>
{/if}
