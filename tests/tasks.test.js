import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isFileLoadingAllowed, resolveConfig } from 'vite'

test('the VM dev server excludes the task board and keeps Vite’s default protections', async () => {
  const defaults = await resolveConfig({ configFile: false }, 'serve')
  const config = await resolveConfig({}, 'serve')
  for (const pattern of defaults.server.fs.deny) {
    assert.ok(config.server.fs.deny.includes(pattern), `Missing Vite exclusion ${pattern}`)
  }
  const allowed = path => isFileLoadingAllowed(config, `${config.root}/${path}`)
  assert.equal(allowed('index.html'), true)
  assert.equal(allowed('.tasks/TASKS.md'), false)
  assert.equal(allowed('.tasks/.board-local.json'), false)
  assert.equal(allowed('.tasks/secure/README.md'), false)
})
