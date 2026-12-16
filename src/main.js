import { mount } from 'svelte'
import '@fontsource-variable/inter/index.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@fontsource/vt323/latin.css'
import '@xterm/xterm/css/xterm.css'
import './style.css'
const App = location.pathname.startsWith('/alpine')
  ? (await import('./Desktop.svelte')).default
  : (await import('./App.svelte')).default

mount(App, { target: document.getElementById('app') })
