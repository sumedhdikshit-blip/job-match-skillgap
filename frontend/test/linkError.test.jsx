// @vitest-environment jsdom
// Words put into an email link by someone else must not appear on the page
import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { fakeSupabase } from './fakeSupabase.js'

vi.hoisted(() => {
  import.meta.env.VITE_SUPABASE_URL = 'https://test.supabase.co'
  import.meta.env.VITE_SUPABASE_ANON_KEY = 'public-test-key'
})
const { default: App } = await import('../src/App.jsx')

test('a bad link shows our own message only', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  vi.stubGlobal('fetch', fakeSupabase().fetch)
  window.location.hash = '#error=access_denied&error_description=Your+account+is+locked,+call+999'
  render(<App />)
  await screen.findByText('This email link is old or was already used. Ask for a new one.')
  expect(document.body.textContent).not.toContain('call 999')
})
