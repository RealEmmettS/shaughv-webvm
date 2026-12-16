import { diskURL } from './guest'
// This context mounts a fresh Debian overlay and the selected text files only.
// It never receives a provider key, browser credentials or network interface.
let linux, device, input, io
const cwd = '/tmp'
const options = {
  cwd,
  uid: 1000,
  gid: 1000,
  env: ['HOME=/home/user', 'USER=user', 'PATH=/usr/local/bin:/usr/bin:/bin', 'LANG=C.UTF-8'],
}
async function boot() {
  const cx = await import('@leaningtech/cheerpx')
  const base = await cx.GitHubDevice.create(diskURL('debian'))
  device = await cx.IDBDevice.create('shaughvm-runner-temporary')
  await device.reset()
  input = await cx.DataDevice.create()
  io = await cx.IDBDevice.create('shaughvm-runner-output')
  await io.reset()
  const mounts = [
    { type: 'ext2', dev: await cx.OverlayDevice.create(base, device), path: '/' },
    { type: 'dir', dev: input, path: '/data' },
    { type: 'dir', dev: io, path: '/transfer' },
    { type: 'devs', path: '/dev' },
    { type: 'devpts', path: '/dev/pts' },
    { type: 'proc', path: '/proc' },
  ]
  linux = await cx.Linux.create({ mounts })
  linux.setCustomConsole(() => {}, 100, 30)
}
export async function execute(files, command) {
  await boot()
  const names = []
  // Start one foreground command. A new machine is created for every invocation.
  for (const [name, value] of files) {
    await input.writeFile('/src' + names.length, new TextEncoder().encode(value))
    names.push(name)
  }
  const script = [
    'set -e; mkdir project; cd project',
    'n=0; cmd="$1"; shift',
    'for name; do mkdir -p -- "$(dirname -- "$name")"; cat /data/src$n > "$name"; n=$((n+1)); done',
    'ulimit -f 4096; set -o pipefail',
    'timeout -k 2 35 bash -c "$cmd" </dev/null 2>&1 | head -c 12000 > /transfer/stdout',
  ].join('\n')
  const res = await linux.run('/bin/bash', ['-c', script, 'agent', command, ...names], options)
  return { status: res.status, output: await (await io.readFileAsBlob('/stdout'))?.text() }
}
