// GitHub Pages cannot set COOP/COEP, and the worker also supplies disk blocks.
// Check who actually controls this document, including when upgrading from v2.
async function start() {
  const url = new URL(location.href)
  if (/(?:claude|tail)=/.test(url.hash)) url.hash = ''
  for (const key of ['claude', 'tail']) url.searchParams.delete(key)
  if (url.href !== location.href) history.replaceState(null, '', url)
  // Do not carry the old Claude panel's persistent credential into this release.
  localStorage.removeItem('anthropic-api-key')
  const sw = navigator.serviceWorker
  if (!sw) throw Error('Use an HTTPS or localhost tab with service workers enabled.')
  const worker = new URL('/serviceWorker.js?v=3.1', location.origin).href
  await sw.register(worker, { scope: '/', updateViaCache: 'none' })
  if (sw.controller?.scriptURL !== worker) {
    await new Promise((resolve) => {
      const timer = setTimeout(done, 6000)
      function done() {
        clearTimeout(timer)
        sw.removeEventListener('controllerchange', done)
        resolve()
      }
      sw.addEventListener('controllerchange', done)
      if (sw.controller?.scriptURL === worker) done()
    })
  }
  if (sw.controller?.scriptURL !== worker || !crossOriginIsolated) {
    if (sessionStorage.getItem('isolation-retry'))
      throw Error('Cross-origin isolation is unavailable. Enable service workers and reload this tab.')
    sessionStorage.setItem('isolation-retry', '1')
    location.reload()
    return
  }
  sessionStorage.removeItem('isolation-retry')
  const manifest = await fetch('/disks/images.json', { cache: 'no-store' })
  if (!manifest.ok) throw Error('Linux images unavailable. Reconnect and retry.')
  const images = await manifest.json()
  for (const system of ['debian', 'alpine']) {
    if (!new RegExp('^' + system + '-[0-9a-f]{16}$').test(images[system]))
      throw Error('Invalid Linux disk manifest.')
  }
  globalThis.shaughImages = images
  await import('./main.js')
}
start().catch((e) => {
  const message = document.getElementById('app')
  message.style = 'color:white;padding:2em;font:16px monospace'
  message.textContent = 'ShaughVM could not start. ' + e.message + ' '
  const retry = document.createElement('button')
  retry.textContent = 'Retry'
  retry.onclick = () => {
    sessionStorage.removeItem('isolation-retry')
    location.reload()
  }
  message.append(retry)
})
