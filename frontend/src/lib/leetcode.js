// LeetCode does not allow browsers to ask it directly, so this one uses our small server.
// Set VITE_API_URL when the site is online; without it the LeetCode box is hidden.
const API = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8000' : '')).replace(/\/+$/, '')

export const leetcodeAvailable = Boolean(API)

// a free server sleeps when unused, so wake it while the user is still filling the form
export const wakeServer = () => { if (API) fetch(`${API}/health`).catch(() => {}) }

export async function checkLeetCode(username) {
  let response
  try {
    response = await fetch(`${API}/api/v1/leetcode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
      signal: AbortSignal.timeout(70000),
    })
  } catch {
    throw new Error('LeetCode could not be checked right now. The other results still work.')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Could not check LeetCode')
  return data
}
