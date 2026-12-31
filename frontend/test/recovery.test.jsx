// @vitest-environment jsdom
// Opening the link from a password reset email
import { fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { expect, test, vi } from 'vitest'
import { TOKEN, fakeSupabase } from './fakeSupabase.js'

vi.hoisted(() => {
  import.meta.env.VITE_SUPABASE_URL = 'https://test.supabase.co'
  import.meta.env.VITE_SUPABASE_ANON_KEY = 'public-test-key'
})
const { default: App } = await import('../src/App.jsx')

test('the reset link lets the person set a new password', async () => {
  const server = fakeSupabase()
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  vi.stubGlobal('fetch', server.fetch)
  window.location.hash = `#access_token=${TOKEN}&refresh_token=r&expires_in=3600&expires_at=4102444800&token_type=bearer&type=recovery`
  render(<App />)
  await screen.findByText('Choose a new password')
  const found = await axe.run(document.querySelector('.account-card'), { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
  expect(found.violations.map((v) => v.id)).toEqual([])
  fireEvent.change(document.querySelector('.account-card input[type=password]'), { target: { value: 'a-new-long-password' } })
  fireEvent.submit(document.querySelector('.account-card form'))
  await screen.findByText(/Nothing saved yet/)
  expect(server.calls).toContain('PUT /auth/v1/user')
})
