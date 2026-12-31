// Checks on a real Supabase project that one account cannot reach another account's results.
// It signs in two test accounts, saves one row, attacks it from the other side and removes it.
// Settings come from environment variables (see README) and are never printed.
import { pathToFileURL } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { checkSettings } from '../settings.js'

export async function check({ url, key, a, b, fetch, log = console.log }) {
  checkSettings({ VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key }) // refuses the secret key
  const make = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, ...(fetch && { global: { fetch } }) })
  const [first, second, visitor] = [make(), make(), make()]
  let failed = 0
  const expect = (ok, what) => {
    if (!ok) failed++
    log(`${ok ? 'PASS' : 'FAIL'}  ${what}`)
  }
  const signIn = async (client, who, label) => {
    const { data, error } = await client.auth.signInWithPassword(who)
    if (error) throw new Error(`Test account ${label} could not sign in: ${error.message}`)
    return data.user.id
  }
  const made = [] // only rows made here are ever deleted
  const firstId = await signIn(first, a, 'A')
  const secondId = await signIn(second, b, 'B')
  if (firstId === secondId) throw new Error('A and B must be two different accounts')
  const row = { kind: 'student', title: 'ISOLATION CHECK (safe to delete)', summary: {} }
  const sees = async (client, id) => (await client.from('analyses').select('id').eq('id', id)).data?.length === 1

  try {
    const saved = await first.from('analyses').insert(row).select('id').single()
    if (saved.error) throw new Error(`A could not save a result: ${saved.error.message}`)
    const id = saved.data.id
    made.push(id)
    expect(await sees(first, id), 'A reads their own result')
    expect(!(await sees(second, id)), 'B cannot read it')
    expect(!(await sees(visitor, id)), 'a visitor who is not signed in cannot read it')
    await second.from('analyses').delete().eq('id', id)
    expect(await sees(first, id), 'B cannot delete it')
    const forged = await second.from('analyses').insert({ ...row, user_id: firstId }).select('id').single()
    if (forged.data) made.push(forged.data.id)
    expect(Boolean(forged.error), 'B cannot save a result in the name of A')
    const edited = await first.from('analyses').update({ title: 'changed' }).eq('id', id).select('id')
    expect(Boolean(edited.error) || !edited.data?.length, 'a saved result cannot be edited')
    await first.from('analyses').delete().eq('id', id)
    expect(!(await sees(first, id)), 'A can delete it')
  } finally {
    for (const id of made) await first.from('analyses').delete().eq('id', id)
    await first.auth.signOut({ scope: 'local' })
    await second.auth.signOut({ scope: 'local' })
  }
  const after = await first.from('analyses').select('id')
  expect(Boolean(after.error) || !after.data?.length, 'after sign-out nothing can be read')
  return failed
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const names = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'TEST_EMAIL_A', 'TEST_PASSWORD_A', 'TEST_EMAIL_B', 'TEST_PASSWORD_B']
  const missing = names.filter((name) => !process.env[name])
  if (missing.length) {
    console.error(`Not run. Set these first: ${missing.join(', ')}`)
    process.exit(2)
  }
  const e = process.env
  try {
    const failed = await check({ url: e.SUPABASE_URL, key: e.SUPABASE_ANON_KEY, a: { email: e.TEST_EMAIL_A, password: e.TEST_PASSWORD_A }, b: { email: e.TEST_EMAIL_B, password: e.TEST_PASSWORD_B } })
    console.log(failed ? `${failed} check(s) FAILED. Do not use this project with real people.` : 'All checks passed.')
    process.exitCode = failed ? 1 : 0
  } catch (error) {
    console.error(`Could not finish: ${error.message}`)
    process.exitCode = 2
  }
}
