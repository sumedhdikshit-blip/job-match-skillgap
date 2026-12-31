// Checked before the site is built or started, so a wrong setting stops with a clear message

// an old style Supabase key is a token that says which role it gives
function role(key) {
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role
  } catch {
    return ''
  }
}

export function checkSettings(env) {
  const url = env.VITE_SUPABASE_URL || ''
  const key = env.VITE_SUPABASE_ANON_KEY || ''
  if (Boolean(url) !== Boolean(key)) throw new Error('Set both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, or neither.')
  if (key.startsWith('sb_secret_') || role(key) === 'service_role') {
    throw new Error('VITE_SUPABASE_ANON_KEY is the SECRET key. Everyone could read it. Use the anon (publishable) key and reset the secret one.')
  }
  if (url && !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)/.test(url)) throw new Error('VITE_SUPABASE_URL must start with https://')
}
