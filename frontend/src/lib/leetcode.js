// LeetCode does not allow browsers to ask it directly, so this one uses our small server.
// set VITE_API_URL when the site is online
const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export async function checkLeetCode(username) {
  let response
  try {
    response = await fetch(`${API}/leetcode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    })
  } catch {
    throw new Error('LeetCode check needs the small server. Everything else works without it.')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Could not check LeetCode')
  return data
}
