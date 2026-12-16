import { test } from 'node:test'
import assert from 'node:assert/strict'
import { request, ask, providers } from '../src/providers.js'

for (const [provider, [base, model]] of Object.entries(providers)) {
  test(provider + ' streams split UTF-8 without leaking credentials', async (t) => {
    const key = 'fake-not-a-real-credential'
    const r = request(provider, model, key, 'hello')
    assert.ok(r.url.startsWith(base))
    assert.ok(!r.url.includes(key) && !JSON.stringify(r.body).includes(key))
    assert.ok(JSON.stringify(r.headers).includes(key))
    const message = 'hello 🌙'
    const data =
      provider === 'OpenAI'
        ? { type: 'response.output_text.delta', delta: message }
        : provider === 'Anthropic'
          ? { delta: { text: message } }
          : provider === 'Google'
            ? { candidates: [{ content: { parts: [{ text: message }] } }] }
            : { choices: [{ delta: { content: message } }] }
    t.mock.method(
      globalThis,
      'fetch',
      async () =>
        new Response(
          new ReadableStream({
            start(ctrl) {
              for (const byte of new TextEncoder().encode(
                'data: ' + JSON.stringify(data) + '\n\ndata: [DONE]\n\n',
              ))
                ctrl.enqueue(Uint8Array.of(byte))
              ctrl.close()
            },
          }),
        ),
    )
    const output = await ask({ provider, model, key }, 'hello', new AbortController().signal, () => {})
    assert.equal(output.text, message)
  })
}
test('rejects endpoint substitution and HTTP credentials errors', async (t) => {
  assert.throws(() => request('custom', '../token', 'test', 'prompt'))
  assert.throws(() => request('Google', '../token', 'test', 'prompt'))
  t.mock.method(globalThis, 'fetch', async () => new Response('secret', { status: 401 }))
  await assert.rejects(
    ask({ provider: 'OpenAI', model: 'demo', key: 'demo' }, 'hi', new AbortController().signal, () => {}),
    /HTTP 401/,
  )
})
test('aborting a session cancels the provider request', async (t) => {
  const c = new AbortController()
  t.mock.method(globalThis, 'fetch', async (_, opts) => {
    assert.equal(opts.signal, c.signal)
    c.abort()
    throw c.signal.reason
  })
  await assert.rejects(
    ask({ provider: 'Kimi', model: 'demo', key: 'demo' }, 'hi', c.signal, () => {}),
    { name: 'AbortError' },
  )
})
