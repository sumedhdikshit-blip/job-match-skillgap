// @vitest-environment jsdom
// Automatic accessibility rules on each screen. Colour and layout need a real browser, so they are not covered here.
import { fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { expect, test, vi } from 'vitest'
import App from '../src/App.jsx'

const button = (name) => screen.getAllByRole('button', { name })[0]
async function problems() {
  const out = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
  return out.violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')}`)
}

test('no rule is broken on the student, recruiter and account screens', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  vi.stubGlobal('fetch', async () => new Response('{}'))
  Element.prototype.scrollIntoView = () => {} // jsdom has no scrolling
  render(<App />)
  expect(await problems()).toEqual([])
  fireEvent.click(button('Try a sample'))
  fireEvent.click(button('Analyze'))
  await screen.findByText('Your results are ready.', {}, { timeout: 10000 })
  expect(await problems()).toEqual([])
  fireEvent.click(button('Recruiter'))
  expect(await problems()).toEqual([])
  fireEvent.click(document.querySelector('.account'))
  expect(await problems()).toEqual([])
}, 40000)
