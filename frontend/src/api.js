// set VITE_API_URL when the site is online
const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'

async function request(path, options) {
  let response
  try {
    response = await fetch(API + path, options)
  } catch {
    throw new Error('Could not reach the backend. Is FastAPI running?')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(typeof data.detail === 'string' ? data.detail : 'Something went wrong')
  }
  return data
}

export function post(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export async function extractText(file) {
  const body = new FormData()
  body.append('file', file)
  const data = await request('/extract', { method: 'POST', body })
  return data.text
}
