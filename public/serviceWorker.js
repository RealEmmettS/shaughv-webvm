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
// Keep only the most recent compressed packs in memory. Each slice is
// authenticated against the same uncompressed hash as an individual GET.
const packs = new Map()
async function segment(path, entry) {
  const [id, offset, size] = entry
  if (!/^[a-f0-9]{16}$/.test(id)) throw Error('Invalid pack')
  const url = path + '.boot.' + id + '.bin'
  const blob = await single(url, async () => {
    if (packs.has(url)) return packs.get(url)
    const response = await cached(url, diskCache, true)
    if (!response.ok) throw Error('Pack unavailable')
    const pack = await response.blob()
    if (packs.size >= 4) packs.delete(packs.keys().next().value)
    packs.set(url, pack)
    return pack
  })
  return new Response(blob.slice(offset, offset + size))
}

async function decode(response, key) {
  if (!response.ok) throw Error('Block download failed')
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const hash = await crypto.subtle.digest('SHA-256', data)
  const hex = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
  if (hex !== key || data.byteLength !== 131072) throw Error('Invalid disk block')
  return data
}

const catalog = new Map()
async function block(path, index) {
  if (!catalog.has(path)) {
    const indexFiles = await single(path, () =>
      Promise.all([
        cached(path + '.json', diskCache, true).then((r) => r.json()),
        cached(path + '.boot.json', diskCache, true)
          .then((r) => (r.ok ? r.json() : {}))
          .catch(() => ({})),
      ]),
    )
    catalog.set(path, indexFiles)
  }
  const [blocks, boot] = catalog.get(path)
  const key = blocks[index]
  if (key === null) return new Uint8Array(131072)
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error('Missing disk block')
  return single(key, async () => {
    if (boot[key]) {
      try {
        return await decode(await segment(path, boot[key]), key)
      } catch {
        delete boot[key]
      }
    }
    const url = '/disks/blocks/' + key + '.bin'
    try {
      return await decode(await cached(url, diskCache, true), key)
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
