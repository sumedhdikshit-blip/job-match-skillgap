// @vitest-environment jsdom
// Sign up, sign in, save, read, delete and password reset request, with the real Supabase library
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { fakeSupabase } from './fakeSupabase.js'

vi.hoisted(() => {
  import.meta.env.VITE_SUPABASE_URL = 'https://test.supabase.co'
  import.meta.env.VITE_SUPABASE_ANON_KEY = 'public-test-key'
})
vi.mock('../src/lib/meaning.js', () => ({ meaningMatch: async () => ({ score: 50, matches: [] }) }))
const { default: App } = await import('../src/App.jsx')
const server = fakeSupabase()

beforeAll(() => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  window.HTMLElement.prototype.scrollIntoView = () => {}
  vi.stubGlobal('fetch', server.fetch)
  render(<App />)
})
afterAll(cleanup)

const button = (name) => screen.getByRole('button', { name })
const click = (name) => fireEvent.click(button(name))
const type = (element, value) => fireEvent.change(element, { target: { value } })
const account = () => document.querySelector('.account-card')
const email = () => account().querySelector('input[type=email]')
const password = () => account().querySelector('input[type=password]')
const submit = () => fireEvent.submit(account().querySelector('form'))

test('the form checks what is typed before sending it', () => {
  fireEvent.click(document.querySelector('.account'))
  submit()
  screen.getByText('Enter a valid email address.')
  click('Create an account')
  type(email(), 'riya@example.com')
  type(password(), 'short')
  submit()
  screen.getByText(/Use a password of at least 15 characters/)
  expect(server.calls.filter((call) => call.includes('/auth/'))).toEqual([])
})

test('sign up asks to confirm the email', async () => {
  type(password(), 'right-password-long')
  submit()
  await screen.findByText('Check your email to confirm the account, then sign in.')
})

test('forgot password sends a link without saying who has an account', async () => {
  click('I have an account')
  click('Forgot password?')
  type(email(), 'riya@example.com')
  submit()
  await screen.findByText('If that email has an account, a reset link is on its way.')
  expect(server.calls).toContain('POST /auth/v1/recover')
})

test('a wrong password shows the reason, the right one signs in', async () => {
  click('I have an account')
  type(email(), 'riya@example.com')
  type(password(), 'wrong-password')
  submit()
  await screen.findByText('Invalid login credentials')
  type(password(), 'right-password-long')
  submit()
  await screen.findByText(/Nothing saved yet/)
})

test('a result is saved only when asked, then listed and deleted', async () => {
  type(screen.getByPlaceholderText('Paste your resume text here…'), 'Python developer')
  click('Next')
  type(screen.getAllByPlaceholderText('Paste the job description here…')[0], 'Backend intern\nNeed Python and SQL')
  click('Next')
  click('Analyze')
  const save = await screen.findByRole('button', { name: 'Save to my history' })
  expect(server.calls).not.toContain('POST /rest/v1/analyses')
  fireEvent.click(save)
  await screen.findByRole('button', { name: 'Saved ✓' })
  await screen.findByText('Backend intern')
  click('Delete this result')
  await screen.findByText(/Nothing saved yet/)
})

test('deleting the account asks first', () => {
  click('Delete my account')
  screen.getByText(/This cannot be undone/)
  click('Keep')
  expect(server.calls).not.toContain('POST /rest/v1/rpc/delete_my_account')
})

test('sign out reaches the server', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {}) // the pretend browser cannot reload
  click('Sign out')
  await vi.waitFor(() => expect(server.calls).toContain('POST /auth/v1/logout'))
})

test('a title is never cut through the middle of a character', async () => {
  const { titleFrom } = await import('../src/lib/account.js')
  const title = titleFrom(`${'a'.repeat(119)}🙂 and more`)
  expect(Array.from(title)).toHaveLength(120)
  expect(title.isWellFormed()).toBe(true)
})

test('the privacy text says what is really kept and who can see it', () => {
  render(<App />)
  const text = document.querySelector('footer').textContent
  expect(text).toContain('stores your email')
  expect(text).toContain('The people who run this site can see the database')
  expect(text).toContain('your sign-in until you sign out')
  expect(text).not.toContain('Only you can read')
})
