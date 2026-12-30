// Generative AI with the user's own API key. The browser talks to the chosen
// company directly: the key never reaches our server and any cost is on the user's account.
export const PROVIDERS = {
  gemini: { name: 'Gemini', company: 'Google', keys: 'https://aistudio.google.com/apikey', note: '18+ only. On the free tier Google may use and review what you send.' },
  openai: { name: 'OpenAI', company: 'OpenAI', keys: 'https://platform.openai.com/api-keys', base: 'https://api.openai.com/v1' },
  anthropic: { name: 'Claude', company: 'Anthropic', keys: 'https://platform.claude.com/settings/keys' },
  groq: { name: 'Groq', company: 'Groq', keys: 'https://console.groq.com/keys', base: 'https://api.groq.com/openai/v1' },
  xai: { name: 'Grok', company: 'xAI', keys: 'https://console.x.ai', base: 'https://api.x.ai/v1' },
}

// kept in memory only, so it disappears when the page is closed or refreshed
const empty = { provider: '', key: '', model: '', models: [] }
export const session = { ...empty }
export const disconnect = () => Object.assign(session, empty)

// longest wait for an answer
const WAIT = 90000

async function call(name, url, headers, body) {
  let response
  try {
    response = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: { ...headers, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(WAIT),
    })
  } catch (error) {
    if (error.name === 'TimeoutError') throw new Error(`${name} took too long. Try again.`)
    throw new Error(`Could not reach ${name}. Check your internet and your key.`)
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error?.message || (typeof data.error === 'string' && data.error) || `${name} error ${response.status}`)
  return data
}

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta'

const gemini = {
  async models(key) {
    const data = await call('Gemini', `${GEMINI}/models?pageSize=1000`, { 'x-goog-api-key': key })
    const models = (data.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace('models/', ''))
      .filter((id) => id.startsWith('gemini') && !/image|tts|audio|live|embed|robotics|computer/.test(id))
    const best = models.includes('gemini-flash-latest')
      ? 'gemini-flash-latest'
      : models.find((id) => id.includes('flash') && !id.includes('lite'))
    return { models, best }
  },
  async generate(system, chat) {
    const data = await call('Gemini', `${GEMINI}/models/${session.model}:generateContent`, { 'x-goog-api-key': session.key }, {
      systemInstruction: { parts: [{ text: system }] },
      contents: chat.map(({ role, text }) => ({ role, parts: [{ text }] })),
    })
    if (data.promptFeedback?.blockReason) throw new Error('Gemini blocked this request')
    return (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('')
  },
}

// OpenAI, Groq and xAI share the same request format
const CHAT_MODELS = {
  openai: { keep: /^(gpt-|o\d|chatgpt)/, skip: /image|audio|realtime|tts|transcribe|search|embed|instruct|codex|-pro|deep-research/, best: /mini(?!.*\d{4})/ },
  groq: { keep: /./, skip: /whisper|tts|guard|orpheus|playai|compound|embed/, best: /versatile|gpt-oss/ },
  xai: { keep: /^grok/, skip: /image|imagine|video|voice|tts/, best: /^(?!.*\d{4})/ },
}

const compatible = (id) => ({
  async models(key) {
    const { name, base } = PROVIDERS[id]
    const rules = CHAT_MODELS[id]
    const data = await call(name, `${base}/models`, { Authorization: `Bearer ${key}` })
    const models = (data.data || [])
      .sort((a, b) => (b.created || 0) - (a.created || 0))
      .map((m) => m.id)
      .filter((model) => rules.keep.test(model) && !rules.skip.test(model))
    return { models, best: models.find((model) => rules.best.test(model)) }
  },
  async generate(system, chat) {
    const { name, base } = PROVIDERS[id]
    const data = await call(name, `${base}/chat/completions`, { Authorization: `Bearer ${session.key}` }, {
      model: session.model,
      messages: [{ role: 'system', content: system }, ...chat.map(({ role, text }) => ({ role: role === 'model' ? 'assistant' : 'user', content: text }))],
    })
    return data.choices?.[0]?.message?.content || ''
  },
})

// Anthropic's official library, downloaded only when someone picks Claude
async function claude(key) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  return new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, timeout: WAIT })
}

// these models can refuse a request, so let Anthropic retry it on another model
const HAS_FALLBACK = /^claude-(fable-5-[12]|opus-5(-[56])?|sonnet-5-[56])$/

const anthropic = {
  async models(key) {
    const page = await (await claude(key)).models.list({ limit: 1000 })
    const models = page.data.map((m) => m.id)
    return { models, best: models.find((id) => id === 'claude-opus-5-6') }
  },
  async generate(system, chat) {
    const client = await claude(session.key)
    const message = await client.beta.messages.stream({
      model: session.model,
      max_tokens: 8000,
      system,
      messages: chat.map(({ role, text }) => ({ role: role === 'model' ? 'assistant' : 'user', content: text })),
      ...(HAS_FALLBACK.test(session.model) && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
    }).finalMessage()
    if (message.stop_reason === 'refusal') throw new Error('Claude declined this request')
    return message.content.filter((b) => b.type === 'text').map((b) => b.text).join('')
  },
}

const CLIENTS = { gemini, openai: compatible('openai'), anthropic, groq: compatible('groq'), xai: compatible('xai') }

// the SDK puts the readable message deeper inside the error
const readable = (error) => new Error(error.error?.error?.message || error.message)

export async function connect(provider, key) {
  const { models, best } = await CLIENTS[provider].models(key).catch((error) => { throw readable(error) })
  if (!models.length) throw new Error('This key has no text model available')
  Object.assign(session, { provider, key, models, model: best || models[0] })
}

export async function generate(system, chat) {
  const text = await CLIENTS[session.provider].generate(system, chat).catch((error) => { throw readable(error) })
  if (!text) throw new Error(`${PROVIDERS[session.provider].name} sent no answer`)
  return text
}
