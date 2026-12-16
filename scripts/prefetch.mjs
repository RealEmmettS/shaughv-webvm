// Trace clean boots of the exact two images being published. Pack their hot
// gzip members in read order. Every individual block remains a valid fallback.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { readFile, writeFile, rm, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const base = 'dist/disks/'
const images = JSON.parse(await readFile(base + 'images.json'))
// Keep pack names stable for installed workers when the OS images are reused.
// A fresh image has no index and will always be traced before publishing.
const existing = await readdir(base)
if (
  Object.values(images).every(
    (name) =>
      existing.includes(name + '.boot.json') &&
      existing.some((part) => part.startsWith(name + '.boot.') && part.endsWith('.bin')),
  )
) {
  console.log('Reusing startup packs for the unchanged guest images.')
  process.exit(0)
}
for (const name of await readdir(base)) {
  if (/^(debian|alpine)-[a-f0-9]{16}\.boot\.(?:json|[a-f0-9]{16}\.bin)$/.test(name)) await rm(base + name)
}
const server = await preview({
  configFile: false,
  preview: { host: '127.0.0.1', port: 5199, strictPort: true },
})
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN })
  for (const system of ['debian', 'alpine']) {
    const prefix = base + images[system] + '.boot.'
    await writeFile(prefix + 'json', '{}')
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const keys = new Set()
    page.context().on('request', (event) => {
      const match = event.url().match(/\/disks\/blocks\/([a-f0-9]{64})\.bin$/)
      if (match) keys.add(match[1])
    })
    await page.goto('http://127.0.0.1:5199/' + (system === 'alpine' ? 'alpine/' : ''))
    const wait = { timeout: 110000 }
    if (system === 'debian') {
      await page.locator('.ready').first().waitFor(wait)
      await page
        .getByText('Welcome.txt', { exact: true })
        .first()
        .waitFor({ ...wait, state: 'attached' })
    } else {
      await page.locator('canvas').waitFor(wait)
      await page.locator('.startup').waitFor({ ...wait, state: 'hidden' })
    }
    await page.waitForTimeout(system === 'alpine' ? 3800 : 200)
    await page.context().close()
    const index = {}
    let batch = [],
      length = 0,
      total = 0,
      packs = 0
    async function flush() {
      if (!length) return
      const data = Buffer.concat(batch.map((b) => b.data))
      const id = createHash('sha256').update(data).digest('hex').slice(0, 16)
      await writeFile(prefix + id + '.bin', data)
      for (const item of batch) index[item.key] = [id, item.offset, item.data.length]
      total += length
      batch = []
      length = 0
      packs++
    }
    for (const key of keys) {
      if (total >= 76 * 1024 * 1024) break
      const data = await readFile(base + 'blocks/' + key + '.bin')
      batch.push({ key, data, offset: length })
      length += data.length
      if (length >= 1536 * 1024) await flush()
    }
    await flush()
    if (!packs) throw Error('No disk requests captured for ' + system)
    console.log(system, Object.keys(index).length, 'startup blocks in', packs, 'requests,', total, 'bytes')
    await writeFile(prefix + 'json', JSON.stringify(index))
  }
} finally {
  await browser?.close()
  await server.close()
}
