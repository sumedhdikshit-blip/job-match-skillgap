// Runs the real migration in a small in-memory Postgres and tries to break the access rules.
// The parts Supabase normally provides (auth.users, auth.uid and the two roles) are stood in for.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { before, test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { checkSettings } from '../settings.js'

const A = '00000000-0000-0000-0000-00000000000a'
const B = '00000000-0000-0000-0000-00000000000b'
let db

before(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    -- Supabase hands new tables and functions to both roles, so the migration has to take them back
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    insert into auth.users values ('${A}'), ('${B}');
  `)
  await db.exec(readFileSync(new URL('../../supabase/migrations/0001_saved_analyses.sql', import.meta.url), 'utf8'))
})

async function as(user, sql) {
  await db.exec(`reset role; set test.uid = '${user || ''}'; set role ${user ? 'authenticated' : 'anon'}`)
  return db.query(sql)
}
const add = (title) => `insert into analyses (kind, title, summary) values ('student', '${title}', '{}')`

test('a person sees and deletes only their own results', async () => {
  await as(A, add('mine'))
  assert.equal((await as(A, 'select * from analyses')).rows.length, 1)
  assert.equal((await as(B, 'select * from analyses')).rows.length, 0)
  assert.equal((await as(B, 'delete from analyses')).affectedRows, 0)
  assert.equal((await as(A, 'select * from analyses')).rows.length, 1)
})

test('a visitor who is not signed in gets nothing', async () => {
  for (const sql of ['select * from analyses', add('x'), 'delete from analyses', 'select delete_my_account()']) {
    await assert.rejects(as(null, sql), /permission denied/, sql)
  }
})

test('the browser cannot choose the owner or edit a result', async () => {
  await assert.rejects(as(B, `insert into analyses (user_id, kind, title, summary) values ('${A}', 'student', 'x', '{}')`), /permission denied/)
  await assert.rejects(as(A, "update analyses set title = 'changed'"), /permission denied/)
})

test('wrong or huge values are refused', async () => {
  await assert.rejects(as(A, "insert into analyses (kind, title, summary) values ('admin', 'x', '{}')"), /check constraint/)
  await assert.rejects(as(A, `insert into analyses (kind, title, summary) values ('student', 'x', '{"a":"${'x'.repeat(21000)}"}')`), /check constraint/)
})

test('history stops at 100 results', async () => {
  for (let i = 0; i < 100; i++) await as(B, add(`n${i}`))
  await assert.rejects(as(B, add('one more')), /History is full/)
})

test('deleting an account removes only that person and their results', async () => {
  await as(B, 'select delete_my_account()')
  await db.exec('reset role')
  assert.deepEqual((await db.query('select id from auth.users')).rows, [{ id: A }])
  assert.equal((await db.query('select * from analyses')).rows.length, 1)
})

test('wrong account settings stop the build', () => {
  const url = 'https://x.supabase.co'
  const jwt = (role) => `a.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.b`
  checkSettings({})
  checkSettings({ VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: jwt('anon') })
  for (const env of [
    { VITE_SUPABASE_URL: url },
    { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: 'sb_secret_abc' },
    { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: jwt('service_role') },
    { VITE_SUPABASE_URL: 'http://x.supabase.co', VITE_SUPABASE_ANON_KEY: jwt('anon') },
  ]) assert.throws(() => checkSettings(env))
})
