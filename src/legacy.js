// Read only the January 2026 Pages ext2 layout. Never open the overlay for writing.
// 4096-byte filesystem blocks, grouped into 128 KiB chunks by CheerpX.
const size = 4096
export const database = 'cjFS_/blocks_terminal/'
const invalid = 'Unrecognized legacy disk or missing blocks. Your original data is unchanged.'
function requireValid(ok) {
  if (!ok) throw Error(invalid)
}

export async function homeFiles(read) {
  const view = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const meta = await read(0),
    groups = view(await read(1))
  const uuid = Array.from(meta.slice(1128, 1144), (b) => b.toString(16).padStart(2, '0')).join('')
  // The original runtime zeroes the revision-0 UUID when it updates the superblock.
  const sb = view(meta.subarray(1024))
  requireValid(
    sb.getUint16(56, true) === 0xef53 &&
      sb.getUint32(0, true) === 48000 &&
      sb.getUint32(4, true) === 192000 &&
      sb.getUint32(24, true) === 2 &&
      sb.getUint32(40, true) === 8000 &&
      sb.getUint32(64, true) === 0x696c9f92 &&
      (uuid === '61bb7d6a251c46ac9ab0bfbc5ab93236' || uuid === '0'.repeat(32)),
  )
  const u32 = (v, i) => v.getUint32(i, true)
  const u16 = (v, i) => v.getUint16(i, true)
  async function inode(id) {
    requireValid(id > 0 && id <= 48000)
    const first = u32(groups, Math.floor((id - 1) / 8000) * 32 + 8)
    const n = (id - 1) % 8000
    const data = await read(first + Math.floor(n / 32))
    const item = view(data.subarray((n % 32) * 128, (n % 32) * 128 + 128))
    return { item, kind: u16(item, 0) & 0xf000, length: u32(item, 4) }
  }
  let remaining = 128 * 1024 * 1024
  async function contents({ item, length }) {
    remaining -= length
    if (remaining < 0) throw Error('Legacy home exceeds the 128 MiB recovery limit. Your data is unchanged.')
    const out = new Uint8Array(length)
    // Direct, single-indirect and double-indirect blocks cover the whole export limit.
    const pointers = new Map()
    async function ptr(block, n) {
      if (!block) return 0
      if (!pointers.has(block)) pointers.set(block, view(await read(block)))
      return u32(pointers.get(block), 4 * n)
    }
    for (let i = 0; i * size < length; i++) {
      const j = i - 1036
      const block =
        i < 12
          ? u32(item, 40 + i * 4)
          : i < 1036
            ? await ptr(u32(item, 88), i - 12)
            : await ptr(await ptr(u32(item, 92), Math.floor(j / 1024)), j % 1024)
      if (block) out.set((await read(block)).subarray(0, length - i * size), i * size)
    }
    return out
  }
  const decoder = new TextDecoder('utf-8', { fatal: true })
  async function entries(id) {
    const dir = await inode(id)
    requireValid(dir.kind === 0x4000)
    const data = await contents(dir),
      table = view(data),
      result = new Map()
    for (let i = 0; i < data.length;) {
      const child = u32(table, i),
        len = u16(table, i + 4),
        chars = data[i + 6]
      requireValid(len >= 8 + chars && len % 4 === 0 && i + len <= data.length)
      if (child) {
        const name = decoder.decode(data.subarray(i + 8, i + 8 + chars))
        if (name !== '.' && name !== '..') {
          requireValid(name && !/[\\/\x00-\x1f]/.test(name) && !result.has(name))
          result.set(name, child)
        }
      }
      i += len
    }
    return result
  }
  const files = Object.create(null),
    seen = new Set()
  let count = 0,
    skipped = 0
  async function walk(id, prefix) {
    requireValid(!seen.has(id) && prefix.length < 4096)
    seen.add(id)
    for (const [name, child] of await entries(id)) {
      if (++count > 4096) throw Error('More than 4096 legacy entries. Your data is unchanged.')
      const path = prefix + name
      const file = await inode(child)
      if (file.kind === 0x4000) {
        files[path + '/'] = new Uint8Array()
        await walk(child, path + '/')
      } else if (file.kind === 0x8000) files[path] = await contents(file)
      else skipped++
    }
  }
  const root = await entries(2),
    home = await entries(root.get('home'))
  await walk(home.get('user'), '')
  return { files, skipped }
}

export async function recover() {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open(database)
    req.onupgradeneeded = () => req.transaction.abort()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(Error('No previous Debian disk found.'))
  })
  try {
    const source = await fetch('/legacy-home.bin')
    requireValid(source.ok)
    const fallback = await new Response(source.body.pipeThrough(new DecompressionStream('gzip'))).json()
    const cache = new Map()
    const result = await homeFiles(async (n) => {
      requireValid(n >= 0 && n < 192000)
      const chunk = Math.floor(n / 32)
      if (!cache.has(chunk)) {
        const record = await new Promise((resolve, reject) => {
          const request = db
            .transaction('files', 'readonly')
            .objectStore('files')
            .get('/' + chunk)
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
        })
        if (record) requireValid(record.contents?.byteLength === 131072)
        if (cache.size >= 16) cache.delete(cache.keys().next().value)
        cache.set(chunk, record?.contents)
      }
      const data = cache.get(chunk)
      if (data) return new Uint8Array(data.buffer ?? data, (data.byteOffset ?? 0) + (n % 32) * size, size)
      requireValid(!!fallback[n])
      return Uint8Array.from(atob(fallback[n]), (c) => c.charCodeAt(0))
    })
    const { zip } = await import('fflate')
    const bytes = await new Promise((resolve, reject) =>
      zip(result.files, (e, data) => (e ? reject(e) : resolve(data))),
    )
    return { archive: new Blob([bytes], { type: 'application/zip' }), skipped: result.skipped }
  } finally {
    db.close()
  }
}
