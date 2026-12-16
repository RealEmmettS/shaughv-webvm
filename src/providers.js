export const providers = {
  OpenAI: ['https://api.openai.com/v1/responses', 'gpt-5-mini'],
  Anthropic: ['https://api.anthropic.com/v1/messages', 'claude-sonnet-4-6'],
  Google: ['https://generativelanguage.googleapis.com/v1beta/models/', 'gemini-2.5-flash'],
  xAI: ['https://api.x.ai/v1/chat/completions', 'grok-4'],
  Qwen: ['https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions', 'qwen-plus'],
  Kimi: ['https://api.moonshot.ai/v1/chat/completions', 'kimi-k2.5'],
}
export function request(provider, model, key, input) {
  if (!Object.hasOwn(providers, provider) || !model || !/^[a-zA-Z0-9._:-]+$/.test(model) || !key.trim())
    throw Error('Choose a provider, a model ID and a key.')
  let [url] = providers[provider]
  const headers = { 'Content-Type': 'application/json' }
  const messages = [{ role: 'user', content: input }]
  let body = { model, messages, stream: true, stream_options: { include_usage: true } }
  if (provider === 'Anthropic') {
    headers['x-api-key'] = key
    headers['anthropic-version'] = '2023-06-01'
    headers['anthropic-dangerous-direct-browser-access'] = 'true'
    body = { model, messages, max_tokens: 4096, stream: true }
  } else if (provider === 'Google') {
    url += encodeURIComponent(model) + ':streamGenerateContent?alt=sse'
    headers['x-goog-api-key'] = key
    body = { contents: [{ role: 'user', parts: [{ text: input }] }] }
  } else {
    headers.Authorization = 'Bearer ' + key
    if (provider === 'OpenAI') body = { model, input, stream: true, store: false }
  }
  return { url, headers, body }
}
export async function ask(opts, input, signal, update) {
  const { url, headers, body } = request(opts.provider, opts.model, opts.key, input)
  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      body: JSON.stringify(body),
      headers,
      signal,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    })
  } catch (e) {
    if (signal.aborted) throw e
    throw Error('Cannot reach this provider. Check connectivity and browser access (CORS).')
  }
  if (!res.ok)
    throw Error('Provider returned HTTP ' + res.status + '. Check the model ID, key, and remaining credits.')
  let pending = '',
    text = '',
    tokens = 0,
    incoming = 0
  function line(s) {
    if (!s.startsWith('data:')) return
    const data = s.slice(5).trim()
    if (!data || data === '[DONE]') return
    const d = JSON.parse(data)
    if (d.error || ['error', 'response.failed', 'response.incomplete'].includes(d.type))
      throw Error('The provider did not complete this response.')
    const usage = d.usage || d.response?.usage || d.message?.usage || d.usageMetadata
    if (usage) {
      incoming = usage.input_tokens ?? incoming
      tokens = usage.total_tokens ?? usage.totalTokenCount ?? incoming + (usage.output_tokens || 0)
    }
    text +=
      d.type === 'response.output_text.delta'
        ? d.delta
        : (d.delta?.text ??
          d.candidates?.[0]?.content?.parts
            ?.filter((p) => !p.thought)
            .map((p) => p.text)
            .join('') ??
          d.choices?.[0]?.delta?.content ??
          '')
    if (text.length > 64000) throw Error('Response exceeded the session limit.')
    update(text, tokens)
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  try {
    for (;;) {
      const part = await reader.read()
      if (part.done) break
      pending += part.value
      const lines = pending.split('\n')
      pending = lines.pop()
      for (const s of lines) line(s)
    }
    line(pending)
  } finally {
    await reader.cancel()
  }
  if (!text.trim()) throw Error('No text returned. Try a different model.')
  return { text, tokens }
}
