// Accounts and saved results, using Supabase. Passwords go straight to Supabase and the
// database rules in supabase/migrations decide who may read what. Optional: without
// the two settings below, everything else in the app works as before.
import { useSyncExternalStore } from 'react'

const URL = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY // public by design, never the secret key

export const accountsAvailable = Boolean(URL && KEY)

let loading = null
function client() {
  // downloaded only when accounts are switched on
  loading ||= import('@supabase/supabase-js')
    .then(({ createClient }) => createClient(URL, KEY))
    .catch((error) => {
      loading = null
      throw error
    })
  return loading
}

let state = { user: null, recovery: false, linkError: '', changes: 0 }
const listeners = new Set()
function set(change) {
  state = { ...state, ...change }
  listeners.forEach((listener) => listener())
}
const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useAccount = () => useSyncExternalStore(subscribe, () => state)

let started = false
export async function startAccounts() {
  if (!accountsAvailable || started) return
  started = true
  // an old or used email link comes back with the reason in the address
  if (new URLSearchParams(window.location.hash.slice(1)).has('error_description')) {
    set({ linkError: 'This email link is old or was already used. Ask for a new one.' })
  }
  try {
    const supabase = await client()
    supabase.auth.onAuthStateChange((event, session) => {
      set({ user: session?.user ?? null, recovery: Boolean(session) && (state.recovery || event === 'PASSWORD_RECOVERY') })
    })
  } catch {
    started = false
  }
}

function readable(error) {
  if (error.status === 429) return 'Too many tries. Wait a few minutes.'
  if (error.code === 'PGRST205' || error.code === '42P01') return 'History is not set up yet. The database migration has not been run.'
  if (/fetch|network/i.test(error.message)) return 'Could not reach the account service. Check your internet.'
  return error.message
}

async function run(action) {
  let result
  try {
    result = await action(await client())
  } catch (error) {
    throw new Error(readable(error))
  }
  if (result.error) throw new Error(readable(result.error))
  return result.data
}

const back = () => window.location.origin

export async function signUp(email, password) {
  const data = await run((s) => s.auth.signUp({ email, password, options: { emailRedirectTo: back() } }))
  return data.session ? '' : 'Check your email to confirm the account, then sign in.'
}
export const signIn = (email, password) => run((s) => s.auth.signInWithPassword({ email, password }))
export const sendReset = (email) => run((s) => s.auth.resetPasswordForEmail(email, { redirectTo: back() }))
export async function setPassword(password) {
  await run((s) => s.auth.updateUser({ password }))
  set({ recovery: false })
}
export const signOut = () => run((s) => s.auth.signOut())

export const listSaved = () =>
  run((s) => s.from('analyses').select('id,kind,title,summary,created_at').order('created_at', { ascending: false }).limit(100))
export async function saveResult(row) {
  await run((s) => s.from('analyses').insert(row))
  set({ changes: state.changes + 1 })
}
export const removeSaved = (id) => run((s) => s.from('analyses').delete().eq('id', id))
export const removeAllSaved = () => run((s) => s.from('analyses').delete().eq('user_id', state.user.id))
export async function deleteAccount() {
  await run((s) => s.rpc('delete_my_account'))
  // the account is gone, so only this browser's copy of the sign-in is left to remove
  await run((s) => s.auth.signOut({ scope: 'local' }))
}

export const titleFrom = (job) => Array.from(job.split('\n').map((line) => line.trim()).find(Boolean) || 'Untitled job').slice(0, 120).join('')
