// Never attach a legacy overlay to a disk with a different block layout.
export const home = '/home/user'
export const diskURL = (system) => location.origin + '/disks/' + globalThis.shaughImages[system]
export const projectKey = 'shaughvm-projects-v1'
const options = {
  uid: 1000,
  gid: 1000,
  cwd: home,
  env: [
    'HOME=' + home,
    'SHELL=/bin/bash',
    'USER=user',
    'EDITOR=vim',
    'PATH=/usr/local/bin:/usr/bin:/bin:/usr/games',
    'LANG=C.UTF-8',
    'LC_ALL=C.UTF-8',
    'TERM=xterm-256color',
    'COLORTERM=truecolor',
    'GIT_PAGER=cat',
    'GIT_CONFIG_COUNT=2',
    'GIT_CONFIG_KEY_0=maintenance.auto',
    'GIT_CONFIG_VALUE_0=false',
    'GIT_CONFIG_KEY_1=gc.auto',
    'GIT_CONFIG_VALUE_1=0',
  ],
}

export const join = (base, name) => (base === '/' ? '' : base) + '/' + name
export const parent = (path) => path.slice(0, path.lastIndexOf('/')) || '/'
export const short = (path) => (path === home ? '~' : path.replace(home + '/', '~/'))

export class Guest {
  #pending = Promise.resolve()
  #encoder = new TextEncoder()
  #closed = false
  async start(concept, screen, notify, activity, networkInterface) {
    if (!crossOriginIsolated)
      throw Error('This tab needs cross-origin isolation. Open it directly on localhost.')
    const disk = diskURL('debian')
    const key = 'shaughvm-' + disk.split('/').pop()
    if (navigator.locks) {
      await new Promise((resolve, reject) => {
        navigator.locks
          .request(projectKey, { ifAvailable: true }, (lock) => {
            if (!lock)
              return reject(Error('Your project disk is open in another tab. Close it there and retry.'))
            return new Promise((release) => {
              this.release = release
              resolve()
            })
          })
          .catch(reject)
      })
    }
    notify('Loading CheerpX')
    const cx = await import('@leaningtech/cheerpx')
    notify('Mounting Debian')
    const base = await cx.GitHubDevice.create(disk)
    const changes = await cx.IDBDevice.create(key)
    const projects = await cx.IDBDevice.create(projectKey)
    const profile = await cx.IDBDevice.create('shaughvm-shell-v1')
    const input = await cx.DataDevice.create()
    const output = await cx.IDBDevice.create(key + '-io')
    this.input = input
    this.output = output
    const root = await cx.OverlayDevice.create(base, changes)
    const mounts = [
      { type: 'ext2', dev: root, path: '/' },
      { type: 'dir', dev: projects, path: home + '/Projects' },
      { type: 'dir', dev: input, path: '/data' },
      { type: 'dir', dev: profile, path: '/state' },
      { type: 'dir', dev: output, path: '/transfer' },
      { type: 'devs', path: '/dev' },
      { type: 'devpts', path: '/dev/pts' },
      { type: 'proc', path: '/proc' },
      { type: 'sys', path: '/sys' },
    ]
    this.cx = await cx.Linux.create({ mounts, networkInterface })
    this.cx.registerCallback('cpuActivity', (v) => activity('cpu', v !== 'ready'))
    this.cx.registerCallback('diskActivity', (v) => activity('disk', v !== 'ready'))
    let queued = 0,
      paused = false
    this.write = (bytes, vt) => {
      if (vt !== 1 || this.#closed) return
      const data = new Uint8Array(bytes)
      const count = data.byteLength
      queued += count
      if (queued > 512 * 1024 && !paused) {
        paused = true
        this.send?.(19)
      }
      screen.write(data, () => {
        queued -= count
        if (paused && queued < 65536) {
          paused = false
          this.send?.(17)
        }
      })
    }
    this.resize(screen.cols, screen.rows)
    const prompt =
      concept === 'dos'
        ? String.raw`\[\e[1;32m\]user@shaughvm\[\e[0m\]:\[\e[1;36m\]\w\[\e[1;33m\]$ \[\e[0m\]`
        : String.raw`\[\e[1;36m\]user@shaughvm \[\e[1;34m\]\w \[\e[1;32m\]❯ \[\e[0m\]`
    await input.writeFile(
      '/profile',
      [
        '[ -f ~/.bashrc ] && source ~/.bashrc',
        'shopt -s histappend checkwinsize',
        '[ -r /etc/bash_completion ] && source /etc/bash_completion',
        'HISTFILE=/state/bash_history',
        '[ ! -r "$HISTFILE" ] || history -r',
        'HISTCONTROL=ignoreboth',
        'HISTSIZE=5000',
        'PROMPT_COMMAND="history -a"',
        "alias ll='ls -alF --color=auto'",
        "alias ls='ls --color=auto'",
        "alias ..='cd ..'",
        "PS1='\\[\\e]133;A\\a\\]" + prompt + "'",
        '[ -r ~/.shaughrc ] && source ~/.shaughrc',
      ].join('\n') + '\n',
    )
    notify('Starting Bash')
    // Let Bash acquire its controlling terminal before starting any auxiliary processes.
    await new Promise((ready, reject) => {
      const timer = setTimeout(() => reject(Error('Bash did not respond. Retry to reconnect.')), 45000)
      const marker = screen.parser.registerOscHandler(133, (data) => {
        if (data === 'A') {
          clearTimeout(timer)
          marker.dispose()
          ready()
        }
        return true
      })
      this.loop().catch((e) => {
        if (!this.#closed) {
          reject(e)
          notify(e.message, true)
        }
      })
    })
    await this.script(
      'mkdir -p ~/Projects ~/Documents ~/Downloads; if [[ ! -e ~/Welcome.txt ]]; then printf "%s\\n" "Welcome to ShaughVM." "" "Files here live in this browser." "Use ~/Projects for work you want to keep across system upgrades." "Start with ls -la or explore ~/examples." > ~/Welcome.txt; fi',
    )
  }
  async loop() {
    while (!this.#closed) {
      const result = await this.cx.run('/bin/bash', ['--rcfile', '/data/profile'], options)
      if (this.#closed) return
      if (result.status && result.status !== 130) throw Error('Bash exited with status ' + result.status)
    }
  }
  resize(cols, rows) {
    if (!this.cx || !this.write || !cols || !rows) return
    this.send = this.cx.setCustomConsole(this.write, cols, rows)
  }
  type(str) {
    if (this.send) for (const byte of this.#encoder.encode(str)) this.send(byte)
  }
  // File operations use a second process and native byte devices. Never type into xterm.
  script(body, args = [], data) {
    const action = async () => {
      if (!this.cx || this.#closed) throw Error('The machine is offline.')
      if (data !== undefined) await this.input.writeFile('/in', data)
      let timer
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {
          this.#closed = true
          reject(
            Error(
              'Guest did not respond. Save open work if possible and restart Linux from the ShaughVM menu.',
            ),
          )
        }, 60000)
      })
      const task = this.cx.run(
        '/bin/bash',
        [
          '-c',
          (data !== undefined ? "trap 'rm -f /data/in' EXIT\n" : '') +
            '{\n' +
            body +
            '\n} < /dev/null > /transfer/result 2> /transfer/error',
          'shaughvm',
          ...args,
        ],
        options,
      )
      const { status } = await Promise.race([task, deadline]).finally(() => clearTimeout(timer))
      const blob = await this.output.readFileAsBlob(status ? '/error' : '/result')
      if (status) throw Error((await blob?.text())?.trim() || 'Guest command failed (' + status + ')')
      return blob || new Blob()
    }
    const next = this.#pending.then(action)
    this.#pending = next.catch(() => {})
    return next
  }
  async list(path) {
    const data = await this.script('find "$1" -mindepth 1 -maxdepth 1 -printf \'%f\\0%y\\0%s\\0%m\\0\'', [
      path,
    ])
    const fields = (await data.text()).split('\0')
    const items = []
    for (let i = 0; i + 3 < fields.length; i += 4) {
      const [name, kind, size, mode] = fields.slice(i, i + 4)
      items.push({ name, kind, size: Number(size), mode, dir: kind === 'd', path: join(path, name) })
    }
    return items.sort((a, b) => b.dir - a.dir || a.name.localeCompare(b.name))
  }
  async read(path, limit = 67108864) {
    return this.script(
      '[[ -f "$1" && $(stat -Lc %s -- "$1") -le "$2" ]] || { echo "Choose a regular file within the transfer limit." >&2; exit 1; }; cat -- "$1"',
      [path, String(limit)],
    )
  }
  async save(path, bytes) {
    return this.script('cat /data/in > "$1"', [path], bytes)
  }
  async upload(path, file, signal, show) {
    const tmp = path.slice(0, path.lastIndexOf('/')) + '/.upload-' + crypto.randomUUID()
    try {
      await this.create(tmp, false)
      for (let i = 0; i < file.size; i += 1048576) {
        signal.throwIfAborted()
        show('Uploading ' + Math.floor((100 * i) / file.size) + '% · ' + path.split('/').pop())
        await this.script(
          'cat /data/in >> "$1"',
          [tmp],
          new Uint8Array(await file.slice(i, i + 1048576).arrayBuffer()),
        )
      }
      signal.throwIfAborted()
      await this.script(
        'mv -nT -- "$1" "$2" && [[ ! -e "$1" ]] || { echo "Name in use or move failed." >&2; exit 1; }',
        [tmp, path],
      )
    } finally {
      await this.script('rm -f -- "$1"', [tmp])
    }
  }
  async download(file, signal, show) {
    if (file.kind !== 'f') throw Error('Only regular files can be downloaded.')
    const parts = []
    for (let i = 0; i < file.size; i += 4194304) {
      signal.throwIfAborted()
      show('Downloading ' + Math.floor((100 * i) / file.size) + '%')
      const piece = await this.script('dd if="$1" bs=4194304 iflag=fullblock skip="$2" count=1 status=none', [
        file.path,
        String(i / 4194304),
      ])
      if (piece.size !== Math.min(4194304, file.size - i)) throw Error('The file changed. Refresh and retry.')
      parts.push(piece)
    }
    return new Blob(parts)
  }
  async create(path, dir) {
    return this.script(dir ? 'mkdir -- "$1"' : 'set -C; : > "$1"', [path])
  }
  close() {
    this.#closed = true
    this.send = null
    try {
      this.cx?.delete()
    } finally {
      this.release?.()
    }
  }
}
