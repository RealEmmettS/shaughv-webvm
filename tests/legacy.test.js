import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { homeFiles } from '../src/legacy.js'

const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/legacy-home.bin', import.meta.url))))
const read = (n) => Buffer.from(data[n], 'base64')
test('the January image recovers only its shipped home folder', async () => {
  const { files } = await homeFiles(read)
  assert.equal(Object.keys(files).length, 28)
  assert.ok(Object.hasOwn(files, '.bashrc'))
  assert.match(new TextDecoder().decode(files['examples/c/helloworld.c']), /Hello, World!/)
  assert.ok(!Object.hasOwn(files, 'etc/passwd'))
})
test('rejects a different overlay without writing to it', async () => {
  await assert.rejects(
    homeFiles((n) => (n === 0 ? Buffer.alloc(4096) : read(n))),
    /Unrecognized/,
  )
})
test('accepts a revision-zero superblock with the original image geometry', async () => {
  const meta = read(0)
  meta.fill(0, 1128, 1144)
  const { files } = await homeFiles((n) => (n === 0 ? meta : read(n)))
  assert.ok(Object.hasOwn(files, '.profile'))
})
