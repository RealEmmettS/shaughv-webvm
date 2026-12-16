// Both previews read the current public image. Writes are isolated by browser and concept.
export const home = '/home/user'
const image = 'debian_mini_20260118_21109045481.ext2'
const disk = 'https://shaughvm.com/' + image
const options = {
  uid: 1000, gid: 1000, cwd: home,
  env: ['HOME=' + home, 'SHELL=/bin/bash', 'USER=user', 'EDITOR=vim',
    'PATH=/usr/local/bin:/usr/bin:/bin:/usr/games', 'LANG=C.UTF-8', 'LC_ALL=C.UTF-8',
    'TERM=xterm-256color', 'COLORTERM=truecolor']
}

export const join = (base, name) => (base === '/' ? '' : base) + '/' + name
export const parent = path => path.slice(0, path.lastIndexOf('/')) || '/'
export const short = path => path === home ? '~' : path.replace(home + '/', '~/')

export class Guest {
  #pending = Promise.resolve()
  #encoder = new TextEncoder()
  #closed = false
  async start(concept, screen, notify, activity) {
    if (!crossOriginIsolated) throw Error('This tab needs cross-origin isolation. Open it directly on localhost.')
    const key = 'studio-' + concept + '-' + image
    if (navigator.locks) {
      await new Promise((resolve, reject) => {
        navigator.locks.request(key, {ifAvailable: true}, lock => {
          if (!lock) return reject(Error('This preview disk is already open. Close its other tab and retry.'))
          return new Promise(release => { this.release = release; resolve() })
        }).catch(reject)
      })
    }
    notify('Loading CheerpX')
    const cx = await import('@leaningtech/cheerpx')
    notify('Mounting Debian')
    const base = await cx.GitHubDevice.create(disk)
    const changes = await cx.IDBDevice.create(key)
    const input = await cx.DataDevice.create()
    const output = await cx.IDBDevice.create(key + '-io')
    this.input = input
    this.output = output
    const root = await cx.OverlayDevice.create(base, changes)
    const mounts = [
      {type:'ext2', dev:root, path:'/'}, {type:'dir',dev:input,path:'/data'},
      {type:'dir',dev:output,path:'/transfer'}, {type:'devs',path:'/dev'},
      {type:'devpts',path:'/dev/pts'}, {type:'proc',path:'/proc'}, {type:'sys',path:'/sys'}
    ]
    this.cx = await cx.Linux.create({mounts})
    this.cx.registerCallback('cpuActivity', v => activity('cpu',v !== 'ready'))
    this.cx.registerCallback('diskActivity', v => activity('disk',v !== 'ready'))
    this.write = (bytes,vt) => { if (vt === 1 && !this.#closed) screen.write(new Uint8Array(bytes)) }
    this.resize(screen.cols,screen.rows)
    const prompt = concept === 'dos'
      ? String.raw`\[\e[1;32m\]user@shaughvm\[\e[0m\]:\[\e[1;36m\]\w\[\e[1;33m\]$ \[\e[0m\]`
      : String.raw`\[\e[1;36m\]user@shaughvm \[\e[1;34m\]\w \[\e[1;32m\]❯ \[\e[0m\]`
    await input.writeFile('/profile', [
      '[ -f ~/.bashrc ] && source ~/.bashrc', 'shopt -s histappend checkwinsize',
      'HISTCONTROL=ignoreboth', 'HISTSIZE=5000', 'PROMPT_COMMAND="history -a"',
      "alias ll='ls -alF --color=auto'", "alias ls='ls --color=auto'",
      "alias ..='cd ..'", "PS1='\\[\\e]133;A\\a\\]" + prompt + "'", '[ -r ~/.shaughrc ] && source ~/.shaughrc'
    ].join('\n') + '\n')
    notify('Starting Bash')
    // Let Bash acquire its controlling terminal before starting any auxiliary processes.
    await new Promise((ready, reject) => {
      const timer = setTimeout(() => reject(Error('Bash did not respond. Retry to reconnect.')), 45000)
      const marker = screen.parser.registerOscHandler(133, data => {
        if (data === 'A') { clearTimeout(timer); marker.dispose(); ready() }
        return true
      })
      this.loop().catch(e=>{ if (!this.#closed) { reject(e); notify(e.message, true) } })
    })
    // The legacy Pages export lost ownership when docker cp ran as root.
    const provision = await this.cx.run('/bin/bash', ['-c',
      'if [[ $(stat -c %u /home/user) == 0 ]]; then chown -R 1000:1000 /home/user; fi'
    ], {...options,uid:0,gid:0})
    if (provision.status) throw Error('Cannot prepare your home directory.')
    await this.script('mkdir -p ~/Projects ~/Documents ~/Downloads; if [[ ! -e ~/Welcome.txt ]]; then printf "%s\\n" "Welcome to ShaughVM." "" "Files here live in this browser." "Start with ls -la or explore ~/examples." > ~/Welcome.txt; fi')

  }
  async loop() {
    while (!this.#closed) {
      const result = await this.cx.run('/bin/bash',['--rcfile','/data/profile'], options)
      if (result.status && result.status !== 130) throw Error('Bash exited with status ' + result.status)
    }
  }
  resize(cols,rows) {
    if (!this.cx || !this.write || !cols || !rows) return
    this.send = this.cx.setCustomConsole(this.write,cols,rows)
  }
  type(str) {
    if (this.send) for (const byte of this.#encoder.encode(str)) this.send(byte)
  }
  // File operations use a second process and native byte devices. Never type into xterm.
  script(body, args = [], data) {
    const action = async () => {
      if (!this.cx || this.#closed) throw Error('The machine is offline.')
      if (data !== undefined) await this.input.writeFile('/in',data)
      const {status} = await this.cx.run('/bin/bash', ['-c',
        '{\n' + body + '\n} < /dev/null > /transfer/result 2> /transfer/error',
        'shaughvm', ...args], options)
      const blob = await this.output.readFileAsBlob(status ? '/error' : '/result')
      if (status) throw Error((await blob?.text())?.trim() || 'Guest command failed (' + status + ')')
      return blob || new Blob()
    }
    const next = this.#pending.then(action)
    this.#pending = next.catch(()=>{})
    return next
  }
  async list(path) {
    const data = await this.script("find \"$1\" -mindepth 1 -maxdepth 1 -printf '%f\\0%y\\0%s\\0%m\\0'",[path])
    const fields = (await data.text()).split('\0')
    const items = []
    for (let i=0; i+3<fields.length; i+=4) {
      const [name,kind,size,mode] = fields.slice(i,i+4)
      items.push({name,kind,size:Number(size),mode,dir:kind==='d',path:join(path,name)})
    }
    return items.sort((a,b)=> b.dir-a.dir || a.name.localeCompare(b.name))
  }
  async read(path) { return this.script('cat -- "$1"',[path]) }
  async save(path,bytes) { return this.script('cat /data/in > "$1"',[path],bytes) }
  async create(path,dir) { return this.script(dir ? 'mkdir -- "$1"' : 'set -C; : > "$1"',[path]) }
  close() {
    this.#closed = true
    this.send = null
    try { this.cx?.delete() } finally { this.release?.() }
  }
}
