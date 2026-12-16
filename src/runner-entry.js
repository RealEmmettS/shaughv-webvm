import { execute } from './runner'
import { safe } from './archive'
window.addEventListener(
  'message',
  async (e) => {
    if (e.origin !== location.origin || window.parent === window || e.source !== window.parent || !e.ports[0])
      return
    const port = e.ports[0]
    const { files, command, images } = e.data
    try {
      if (!Array.isArray(files) || !files.every(([name]) => safe(name))) throw Error('Unsafe project')
      if (images && /^[a-z]+-[0-9a-f]{16}$/.test(images.debian))
        globalThis.shaughImages = { debian: images.debian }
      port.postMessage(await execute(files, command))
    } catch (e) {
      port.postMessage({ error: e.message })
    }
  },
  { once: true },
)
