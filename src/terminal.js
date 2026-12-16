import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { SearchAddon } from '@xterm/addon-search'
import { Unicode11Addon } from '@xterm/addon-unicode11'

const dos = {
  foreground: '#e4e8ff',
  background: '#070984',
  cursor: '#f6fc88',
  selectionBackground: '#3373de',
  black: '#080c45',
  red: '#ff7679',
  green: '#55ff8d',
  yellow: '#ffd35c',
  blue: '#8393ff',
  magenta: '#ff83ed',
  cyan: '#44ebfb',
  brightBlack: '#999fdb',
  brightBlue: '#74abff',
  brightCyan: '#60ffff',
  brightGreen: '#7bff98',
  brightYellow: '#ffff69',
}
const modern = {
  foreground: '#dae1e1',
  background: '#0e1114',
  cursor: '#72e2c2',
  selectionBackground: '#314c50',
  black: '#25292f',
  red: '#f89284',
  green: '#8fdaa8',
  yellow: '#efc885',
  blue: '#91bafa',
  magenta: '#d5a6f6',
  cyan: '#80dac9',
  brightBlack: '#8895a4',
  brightBlue: '#94beff',
  brightCyan: '#77dec7',
  brightGreen: '#acf0c1',
  brightYellow: '#f6d58c',
}

// Half-block lettering keeps the greeting selectable, scrollable and clearable.
const letters = [
  [31, 32, 32, 30, 1, 1, 62, 0],
  [16, 16, 22, 25, 17, 17, 17, 0],
  [0, 0, 14, 1, 15, 17, 15, 0],
  [0, 0, 17, 17, 17, 19, 13, 0],
  [0, 0, 15, 17, 17, 15, 1, 14],
  [16, 16, 22, 25, 17, 17, 17, 0],
  [33, 33, 33, 33, 18, 18, 12, 0],
  [65, 99, 85, 73, 65, 65, 65, 0],
]
function greeting(term, classic) {
  const color = (code, text) => '\x1b[' + code + 'm' + text + '\x1b[0m'
  const ln = (s) => term.writeln(' ' + (s || ''))
  ln()
  if (!classic && term.cols >= 56) {
    const art = [
      '    ╭──────────────╮   ',
      '    │ ╭──────────╮ │   ',
      '    │ │   >_     │ │   ',
      '    │ ╰──────────╯ │   ',
      '    │ ▪      ━━━━━ │   ',
      '    ╰─┬──────────┬─╯   ',
      '   ╭──┴──────────┴──╮  ',
      '   ╰────────────────╯  ',
    ]
    const info = [
      color('1;36', 'ShaughVM') + color('90', '  /  ') + color('37', 'user@shaughvm'),
      color('90', '────────────────────────────'),
      color('36', 'OS      ') + 'Debian GNU/Linux 12',
      color('36', 'Shell   ') + 'Bash 5.2',
      color('36', 'Arch    ') + 'i386',
      color('36', 'Engine  ') + 'CheerpX 1.5.4',
      '',
      [101, 103, 102, 106, 104, 105, 107].map((n) => color(n, '   ')).join(''),
    ]
    art.forEach((line, i) => ln(color('36', line) + '  ' + info[i]))
  } else if (term.cols >= 55) {
    const palette = classic ? [159, 87, 51, 45] : [195, 158, 122, 79]
    for (let row = 0; row < 8; row += 2) {
      const line = letters
        .map((g) => {
          const mask = Math.max(...g).toString(2).length
          return Array.from({ length: mask }, (_, i) => {
            const bit = 1 << (mask - i - 1)
            return ' ▀▄█'[Number(!!(g[row] & bit)) + 2 * Number(!!(g[row + 1] & bit))]
          }).join('')
        })
        .join(' ')
      ln(color('38;5;' + palette[row / 2], line))
    }
  } else ln(color('1;36', 'ShaughVM'))
  ln()
  if (classic || term.cols < 56) {
    ln(color('1;37', 'Debian GNU/Linux 12') + color('90', '  /  ') + color('36', 'Bash 5.2'))
    ln()
  }
  if (term.cols >= 49) {
    ln(color('90', 'Explore the machine'))
    ln(color('33', '  ls -la') + '                  List files')
    ln(color('33', '  cd ~/Projects') + '           Work across upgrades')
    ln(color('33', '  cd ~/examples') + '           Find sample code')
    ln(color('33', '  nano Welcome.txt') + '        Edit a document')
    ln()
  } else {
    ln(color('33', 'ls -la') + '       List files')
    ln(color('33', 'help cd') + '      Learn to navigate')
    ln()
  }
}
export async function attach(node, vm, classic, onSize) {
  let face = classic ? 'VT323' : 'IBM Plex Mono'
  await document.fonts.load('16px "' + face + '"')
  let zoom = 0
  const fontSize = () =>
    Math.max(12, (classic ? (innerWidth < 720 ? 20 : 25) : innerWidth < 720 ? 14 : 16) + zoom)
  const term = new Terminal({
    fontFamily: '"' + face + '",monospace',
    fontSize: fontSize(),
    fontWeightBold: classic ? 400 : 600,
    lineHeight: classic ? 1.04 : 1.18,
    convertEol: true,
    cursorBlink: true,
    cursorStyle: classic ? 'block' : 'bar',
    theme: classic ? dos : modern,
    scrollback: Number(localStorage.getItem('scrollback')) || 6000,
    allowProposedApi: true,
    minimumContrastRatio: 4.5,
    disableStdin: true,
  })
  const fit = new FitAddon(),
    search = new SearchAddon()
  for (const addon of [
    fit,
    search,
    new Unicode11Addon(),
    new WebLinksAddon((e, url) => {
      e.preventDefault()
      if (/^https?:\/\//i.test(url)) window.open(url, '_blank', 'noopener,noreferrer')
    }),
  ])
    term.loadAddon(addon)
  term.unicode.activeVersion = '11'
  term.open(node)
  term.onResize(({ cols, rows }) => {
    vm.resize(cols, rows)
    onSize(cols, rows)
  })
  fit.fit()
  onSize(term.cols, term.rows)
  greeting(term, classic)
  let frame
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      if (!node.clientWidth || !node.clientHeight) return
      term.options.fontSize = fontSize()
      fit.fit()
    })
  })
  observer.observe(node)
  term.onData((data) => vm.type(data))
  let renderer
  return {
    term,
    search,
    async webgl(enabled, restore) {
      if (!enabled) {
        renderer?.dispose()
        renderer = null
        return
      }
      try {
        const { WebglAddon } = await import('@xterm/addon-webgl')
        renderer = new WebglAddon()
        renderer.onContextLoss(() => {
          renderer?.dispose()
          renderer = null
          restore()
        })
        term.loadAddon(renderer)
      } catch {
        renderer?.dispose()
        renderer = null
        restore()
      }
    },
    async setTheme(next) {
      classic = next
      face = classic ? 'VT323' : 'IBM Plex Mono'
      await document.fonts.load('16px "' + face + '"')
      term.options = {
        fontFamily: '"' + face + '",monospace',
        fontSize: fontSize(),
        fontWeightBold: classic ? 400 : 600,
        lineHeight: classic ? 1.04 : 1.18,
        theme: classic ? dos : modern,
        cursorStyle: classic ? 'block' : 'bar',
      }
      fit.fit()
    },
    zoom(n) {
      zoom = n ? Math.max(-4, Math.min(8, zoom + n)) : 0
      term.options.fontSize = fontSize()
      fit.fit()
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      term.dispose()
    },
  }
}
