import { zip, unzip } from 'fflate'
import { join } from './guest'
const limit = 128 * 1024 * 1024
export function safe(name) {
  return (
    !!name &&
    !name.includes('\\') &&
    !/[\0-\x1f]/.test(name) &&
    name.split('/').every((p) => p && p !== '.' && p !== '..')
  )
}
function compressed(input, extract, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    let total = 0,
      count = 0,
      invalid = false
    const filter = (entry) => {
      total += entry.originalSize
      if (++count > 4096 || total > limit || !safe(entry.name.replace(/\/$/, ''))) invalid = true
      return !invalid
    }
    const callback = (err, result) => {
      signal.removeEventListener('abort', abort)
      if (invalid || err) reject(Error('Invalid ZIP or exceeds 128 MiB / 4096 entries.'))
      else resolve(result)
    }
    const abort = () => {
      cancel()
      reject(signal.reason)
    }
    const cancel = extract ? unzip(input, { filter }, callback) : zip(input, { level: 5 }, callback)
    signal.addEventListener('abort', abort, { once: true })
  })
}
export async function pack(vm, path, signal, show) {
  const data = Object.create(null)
  let size = 0,
    count = 0
  async function visit(dir, prefix) {
    for (const f of await vm.list(dir)) {
      signal.throwIfAborted()
      if (++count > 4096 || (size += f.size) > limit)
        throw Error('Archive limit is 128 MiB or 4096 entries. Use tar for larger projects.')
      const name = prefix + f.name
      if (!safe(name)) throw Error('Unsupported path in ZIP.')
      show('Archiving ' + name)
      if (f.dir) {
        data[name + '/'] = new Uint8Array()
        await visit(f.path, name + '/')
      } else if (f.kind === 'f')
        data[name] = new Uint8Array(await (await vm.read(f.path, limit)).arrayBuffer())
      else throw Error('Use tar in Bash to preserve links or special files.')
    }
  }
  await visit(path, '')
  show('Compressing ZIP…')
  return new Blob([await compressed(data, false, signal)], { type: 'application/zip' })
}
export async function restore(vm, path, file, signal, show) {
  if (file.size > limit) throw Error('Choose a ZIP smaller than 128 MiB.')
  const data = await compressed(new Uint8Array(await file.arrayBuffer()), true, signal)
  const folder = join(path, 'Restored-' + crypto.randomUUID().slice(0, 8))
  await vm.create(folder, true)
  for (const [entry, bytes] of Object.entries(data)) {
    signal.throwIfAborted()
    const name = entry.replace(/\/$/, '')
    if (!safe(name)) throw Error('Unsafe ZIP path')
    show('Restoring ' + name)
    const dest = join(folder, name)
    await vm.script('mkdir -p -- "$1"', [entry.endsWith('/') ? dest : dest.slice(0, dest.lastIndexOf('/'))])
    if (!entry.endsWith('/')) await vm.upload(dest, new Blob([bytes]), signal, show)
  }
  return folder
}
