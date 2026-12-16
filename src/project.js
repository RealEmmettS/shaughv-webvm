import { safe } from './archive'
import { join, home } from './guest'

export function allowed(name) {
  return (
    safe(name) &&
    !name
      .split('/')
      .some(
        (p) =>
          p.startsWith('.') ||
          /^(node_modules|vendor|dist|target|build|credentials|secrets?|id_rsa|id_ed25519)(\.|$)/i.test(p),
      ) &&
    !/\.(pem|p12|key|pfx|der|crt|env)$/i.test(name)
  )
}
export async function filesIn(vm, dir) {
  if (!dir.startsWith(home + '/Projects/') || !safe(dir.slice(1)))
    throw Error('Open a project folder inside ~/Projects first.')
  const found = new Map()
  let size = 0
  async function visit(path, prefix) {
    for (const f of await vm.list(path)) {
      const name = prefix + f.name
      if (!allowed(name)) continue
      if (f.dir) await visit(f.path, name + '/')
      else if (f.kind === 'f' && f.size < 100000) {
        const file = await vm.read(f.path, 100000)
        let text
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
        } catch {
          continue
        }
        if (text.includes('\0')) continue
        if (found.size >= 100 || (size += text.length) > 500000)
          throw Error('Choose a smaller folder (up to 100 files and 500,000 characters).')
        found.set(name, text)
      }
    }
  }
  const real = await vm.script('realpath -e -- "$1"', [dir])
  if ((await real.text()).trim() !== dir) throw Error('Open a directory without links.')
  await visit(dir, '')
  return found
}
export async function replace(vm, dir, name, old, value) {
  if (!allowed(name)) throw Error('Path outside the approved text files.')
  const path = join(dir, name)
  const check = '[[ $(realpath -m -- "$1") == "$1" && ! -L "$1" ]] || exit 1; '
  const type = await vm.script(
    check + 'if [[ -f "$1" ]]; then echo file; elif [[ ! -e "$1" ]];then echo new;else exit 1;fi',
    [path],
  )
  const present = (await type.text()).trim() === 'file'
  if (present !== (old !== undefined) || (present && (await (await vm.read(path, 100000)).text()) !== old))
    throw Error('File changed in Linux. Reopen the project before editing.')
  if (value === undefined) await vm.script(check + 'rm -- "$1"', [path])
  else {
    if (typeof value !== 'string' || value.length > 90000) throw Error('File exceeds the edit limit.')
    await vm.script(
      check +
        'mkdir -p -- "$(dirname -- "$1")" && [[ $(realpath -m -- "$1") == "$1" ]] && cat /data/in > "$1"',
      [path],
      new TextEncoder().encode(value),
    )
  }
}
export function run(files, command, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const frame = document.createElement('iframe')
    frame.hidden = true
    const channel = new MessageChannel()
    const stop = () => end(null, Error('Stopped'))
    const timer = setTimeout(() => end(null, Error('The isolated command timed out.')), 65000)
    function end(result, error) {
      clearTimeout(timer)
      signal.removeEventListener('abort', stop)
      frame.remove()
      channel.port1.close()
      if (error) reject(error)
      else resolve(result)
    }
    signal.addEventListener('abort', stop, { once: true })
    channel.port1.onmessage = (e) => end(e.data, e.data.error ? Error(e.data.error) : null)
    frame.onload = () =>
      frame.contentWindow.postMessage(
        { files: [...files], command, images: globalThis.shaughImages },
        location.origin,
        [channel.port2],
      )
    frame.src = '/runner.html'
    document.body.append(frame)
  })
}
