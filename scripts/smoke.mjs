import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'

// Always use fresh contexts, never an existing VM or saved account.
const url = process.env.TEST || 'http://127.0.0.1:5137/'
const engines = { chromium, firefox, webkit }
const names = process.argv.slice(2)
for (const name of names.length ? names : Object.keys(engines)) {
  const browser = await engines[name].launch(name === 'chromium' ? { chromiumSandbox: true } : {})
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'allow' })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(90000)
    const ready = async () => {
      await p.locator('.ready,.failed').first().waitFor()
      assert.equal(await p.locator('.failed').count(), 0)
      assert.equal(await p.evaluate(() => crossOriginIsolated), true)
    }
    const metrics = { name, url }
    const start = Date.now()
    await p.goto(url)
    await ready()
    metrics.bootMs = Date.now() - start
    await p.locator('.dos .terminal-area').click()
    const rows = p.locator('.xterm-rows')
    async function run(cmd, value) {
      const t = Date.now()
      await p.keyboard.insertText(cmd)
      await p.keyboard.press('Enter')
      await rows.getByText(value, { exact: true }).first().waitFor({ state: 'attached' })
      return Date.now() - t
    }
    metrics.firstCommandMs = await run("printf '%s%s\\n' hello ' café'", 'hello café')
    const sizes = []
    for (const width of [1440, 1060]) {
      await p.setViewportSize({ width, height: 900 })
      await p.waitForTimeout(420)
      const dims = (await p.locator('body').innerText()).match(/(\d+) × (\d+)/)
      assert.ok(dims)
      await run('stty size', dims[2] + ' ' + dims[1])
      sizes.push(dims[0])
    }
    assert.notEqual(sizes[0], sizes[1])
    metrics.sizes = sizes
    // This first sample includes the cost of loading seq from the guest disk.
    metrics.firstThousandLinesMs = await run("seq 1000; echo through'put'", 'throughput')
    metrics.warmThousandLinesMs = await run("seq 1000; echo through'put2'", 'throughput2')
    if (name === 'chromium') {
      const cdp = await p.context().newCDPSession(p)
      await cdp.send('Performance.enable')
      const sample = async () =>
        Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
      const a = await sample()
      await p.waitForTimeout(2000)
      const b = await sample()
      metrics.mainThreadIdleTaskMsPerSecond = Math.round(
        (1000 * (b.TaskDuration - a.TaskDuration)) / (b.Timestamp - a.Timestamp),
      )
      metrics.jsHeapBytes = b.JSHeapUsedSize
    }
    const warm = Date.now()
    await p.reload()
    await ready()
    metrics.reloadMs = Date.now() - warm
    assert.deepEqual(errors, [])
    console.log(JSON.stringify(metrics))
  } finally {
    await browser.close()
  }
}
