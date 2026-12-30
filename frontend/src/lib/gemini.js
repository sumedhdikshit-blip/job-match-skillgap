// Generative AI with the user's own Gemini key. The browser talks to Google
// directly: the key never reaches our server and any cost is on the user's account.
const BASE = 'https://generativelanguage.googleapis.com/v1beta'

// kept in memory only, so it disappears when the page is closed or refreshed
export const session = { key: '', model: '', models: [] }

async function call(path, key, body) {
  let response
  try {
    response = await fetch(`${BASE}/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-goog-api-key': key, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    })
  } catch {
    throw new Error('Could not reach Gemini. Check your internet and your key.')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error?.message || `Gemini error ${response.status}`)
  return data
}

export async function connect(key) {
  const data = await call('models?pageSize=1000', key)
  const models = (data.models || [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace('models/', ''))
    .filter((name) => name.startsWith('gemini') && !/image|tts|audio|live|embed|robotics|computer/.test(name))
  if (!models.length) throw new Error('This key has no text model available')
  const model = models.includes('gemini-flash-latest')
    ? 'gemini-flash-latest'
    : models.find((name) => name.includes('flash') && !name.includes('lite')) || models[0]
  Object.assign(session, { key, model, models })
}

export async function generate(system, contents) {
  const data = await call(`models/${session.model}:generateContent`, session.key, {
    systemInstruction: { parts: [{ text: system }] },
    contents: contents.map(({ role, text }) => ({ role, parts: [{ text }] })),
  })
  const text = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('')
  if (!text) throw new Error(data.promptFeedback?.blockReason ? 'Gemini blocked this request' : 'Gemini sent no answer')
  return text
}
