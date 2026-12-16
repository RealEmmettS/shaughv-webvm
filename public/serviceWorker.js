// Pages cannot set the cross-origin isolation headers required by SharedArrayBuffer.
// Intercept only our own resources. Authentication uses a separate, unisolated page.
const diskCache = 'shaughvm-blocks-v1',
  shellCache = 'shaughvm-ui-v3'
const pending = new Map()
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
function single(key, work) {
  if (!pending.has(key))
    pending.set(
      key,
      work().finally(() => pending.delete(key)),
    )
  return pending.get(key)
}
async function cached(url, bucket, immutable = false) {
  const cache = await caches.open(bucket)
  const old = await cache.match(url)
  if (immutable && old) return old
  try {
    const r = await fetch(url)
    if (r.ok) await cache.put(url, r.clone()).catch(() => {})
    return r
  } catch (e) {
    if (old) return old
    throw e
  }
}
const catalog = new Map()
async function block(path, index) {
  if (!catalog.has(path)) {
    const blocks = await single(path, async () => (await cached(path + '.json', diskCache, true)).json())
    catalog.set(path, blocks)
  }
  const key = catalog.get(path)[index]
  if (key === null) return new Uint8Array(131072)
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error('Missing disk block')
  return single(key, async () => {
    const url = '/disks/blocks/' + key + '.bin'
    const response = await cached(url, diskCache, true)
    try {
      if (!response.ok) throw Error('Block download failed')
      const data = await new Response(
        response.body.pipeThrough(new DecompressionStream('gzip')),
      ).arrayBuffer()
      const hash = await crypto.subtle.digest('SHA-256', data)
      const hex = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
      if (hex !== key || data.byteLength !== 131072) throw Error('Invalid disk block')
      return data
    } catch (e) {
      await (await caches.open(diskCache)).delete(url)
      throw e
    }
  })
}
self.addEventListener('fetch', (event) => {
  const r = event.request,
    u = new URL(r.url)
  if (u.origin !== location.origin || r.method !== 'GET' || u.pathname === '/auth.html') return
  const match = u.pathname.match(/^(\/disks\/[a-z]+-[a-f0-9]{16})\.c([a-f0-9]{6})\.txt$/)
  if (match) {
    event.respondWith(
      block(match[1], parseInt(match[2], 16)).then(
        (data) =>
          new Response(data, {
            headers: {
              'Content-Type': 'application/octet-stream',
              'Content-Length': String(data.byteLength),
            },
          }),
      ),
    )
  } else if (r.mode === 'navigate' || r.destination === 'worker' || r.destination === 'sharedworker') {
    event.respondWith(
      (async () => {
        const res = await cached(u.pathname, shellCache)
        const headers = new Headers(res.headers)
        headers.set('Cross-Origin-Opener-Policy', 'same-origin')
        headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
        return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
      })(),
    )
  } else if (/^\/assets\/|^\/fonts\/|^\/disks\/.*\.meta$|^\/sunset\.webp$/.test(u.pathname)) {
    event.respondWith(cached(u.href, shellCache, u.pathname.startsWith('/assets/')))
  } else if (u.pathname === '/disks/images.json') event.respondWith(cached(u.href, shellCache))
})
