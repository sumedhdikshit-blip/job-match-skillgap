// Answers like Supabase does, so the real client library can be tested without a project
export const USER = { id: '00000000-0000-0000-0000-00000000000a', email: 'riya@example.com', aud: 'authenticated', role: 'authenticated' }
const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
export const TOKEN = `${part({ alg: 'HS256' })}.${part({ sub: USER.id, exp: 4102444800 })}.sig`
export const session = { access_token: TOKEN, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'r', user: USER }

export function fakeSupabase() {
  const calls = []
  let rows = []
  const reply = (body, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  async function fetch(input, options = {}) {
    const url = new URL(input.url || input)
    const method = options.method || 'GET'
    const body = options.body ? JSON.parse(options.body) : null
    calls.push(`${method} ${url.pathname}`)
    if (url.pathname === '/auth/v1/signup') return reply(USER) // email confirmation is on
    if (url.pathname === '/auth/v1/token') {
      return body.password === 'right-password-long' ? reply(session) : reply({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)
    }
    if (url.pathname === '/auth/v1/recover') return reply({})
    if (url.pathname === '/auth/v1/user') return reply(USER)
    if (url.pathname === '/auth/v1/logout') return reply(null, 204)
    if (url.pathname === '/rest/v1/analyses' && method === 'GET') return reply(rows)
    if (url.pathname === '/rest/v1/analyses' && method === 'POST') {
      rows = [{ id: String(rows.length + 1), created_at: new Date().toISOString(), ...body }, ...rows]
      return reply(null, 201)
    }
    if (url.pathname === '/rest/v1/analyses' && method === 'DELETE') {
      const id = url.searchParams.get('id')?.slice(3)
      rows = id ? rows.filter((row) => row.id !== id) : []
      return reply(null, 204)
    }
    return reply({})
  }
  return { fetch, calls }
}
