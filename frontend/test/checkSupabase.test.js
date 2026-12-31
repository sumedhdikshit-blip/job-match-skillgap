// Proves the real-project check works: it passes with the migration's rules and fails without them
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { check } from '../scripts/check-supabase.mjs'

const IDS = { 'a@x.test': '00000000-0000-0000-0000-00000000000a', 'b@x.test': '00000000-0000-0000-0000-00000000000b' }
const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

// answers like Supabase for the few requests the check makes, with a real database behind it
async function project(extraSql = '') {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    insert into auth.users values ('${IDS['a@x.test']}'), ('${IDS['b@x.test']}');
  `)
  await db.exec(readFileSync(new URL('../../supabase/migrations/0001_saved_analyses.sql', import.meta.url), 'utf8'))
  await db.exec(extraSql)
  const reply = (body, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

  return async function fetch(input, options = {}) {
    const url = new URL(input.url || input)
    const method = options.method || 'GET'
    const body = options.body ? JSON.parse(options.body) : null
    const headers = new Headers(options.headers)
    if (url.pathname === '/auth/v1/token') {
      const user = { id: IDS[body.email], email: body.email }
      return reply({ access_token: `${part({ alg: 'HS256' })}.${part({ sub: user.id, exp: 4102444800 })}.s`, token_type: 'bearer', expires_in: 3600, refresh_token: 'r', user })
    }
    if (url.pathname === '/auth/v1/logout') return reply(null, 204)

    const token = (headers.get('authorization') || '').split('.')[1]
    const uid = token ? JSON.parse(Buffer.from(token, 'base64url')).sub : ''
    const id = url.searchParams.get('id')?.slice(3)
    const where = id ? `where id = '${id}'` : ''
    const columns = Object.keys(body || {})
    const value = (v) => `'${typeof v === 'object' ? JSON.stringify(v) : v}'`
    const sql = {
      GET: `select id from analyses ${where}`,
      POST: `insert into analyses (${columns}) values (${columns.map((c) => value(body[c]))}) returning id`,
      PATCH: `update analyses set ${columns.map((c) => `${c} = ${value(body[c])}`)} ${where} returning id`,
      DELETE: `delete from analyses ${where} returning id`,
    }[method]
    try {
      await db.exec(`reset role; set test.uid = '${uid}'; set role ${uid ? 'authenticated' : 'anon'}`)
      const { rows } = await db.query(sql)
      return reply(headers.get('accept')?.includes('pgrst.object') ? rows[0] : rows, method === 'POST' ? 201 : 200)
    } catch (error) {
      return reply({ code: error.code, message: error.message }, 403)
    }
  }
}

const settings = { url: 'https://x.supabase.co', key: 'public-test-key', a: { email: 'a@x.test', password: 'p' }, b: { email: 'b@x.test', password: 'p' } }
const run = async (extraSql) => {
  const lines = []
  const failed = await check({ ...settings, fetch: await project(extraSql), log: (line) => lines.push(line) })
  return { failed, lines }
}

test('the isolation check passes with the rules of the migration', async () => {
  const { failed, lines } = await run('')
  assert.equal(failed, 0, lines.join('\n'))
  assert.equal(lines.length, 8)
})

test('the isolation check notices when row level security is off', async () => {
  const { failed, lines } = await run('alter table public.analyses disable row level security')
  assert.ok(failed >= 2, lines.join('\n'))
  assert.ok(lines.includes('FAIL  B cannot read it'), lines.join('\n'))
})
