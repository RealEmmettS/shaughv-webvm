<script>
  import { net, enabled, control, restartNetwork, diagnostic } from './network.svelte.js'
  let server = $state(control),
    error = $state('')
  function restart() {
    try {
      restartNetwork(!enabled, server)
    } catch (e) {
      error = e.message
    }
  }
</script>

<div class="pad stack">
  <strong>{control ? 'Headscale' : 'Tailscale'} · {net.status}</strong>
  {#if !enabled}
    <p>
      Loopback works offline. Connect to your own network to reach other machines. Your VM can access any
      service your network allows.
    </p>
    <label>Headscale server (optional)<input type="url" bind:value={server} placeholder="https://…" /></label>
  {:else}
    {#if net.url}<a class="btn primary" href={net.url} rel="noreferrer" target="_blank"
        >Open network sign-in</a
      >{/if}
    {#if net.ip}<code>{net.ip}</code><small>{net.exit ? 'Exit node detected' : 'No exit node detected'}</small
      >{/if}
  {/if}
  <p>Save work first. Changing the network restarts Linux and stops running processes.</p>
  <button class="btn" onclick={restart}
    >{enabled ? 'Disconnect and restart' : 'Enable network and restart'}</button
  >
  {#if error}<p class="warning">{error}</p>{/if}
  <button class="btn" onclick={diagnostic}>Check site via HTTP</button>
  <small
    >{net.http} Browser request only. This does not test the guest network. ICMP ping is unavailable in this runtime.</small
  >
</div>
