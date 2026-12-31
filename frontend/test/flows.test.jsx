// @vitest-environment jsdom
// The main things a person does, clicked through in a pretend browser.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../src/App.jsx'

vi.mock('../src/lib/extract.js', () => ({
  extractText: async (file) => {
    if (file.name.startsWith('bad')) throw new Error('Could not read this file')
    return 'Python developer'
  },
}))
vi.mock('../src/lib/meaning.js', () => ({ meaningMatch: async () => ({ score: 50, matches: [] }) }))

beforeEach(() => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  window.HTMLElement.prototype.scrollIntoView = () => {}
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({}) }))
  localStorage.clear()
})
afterEach(cleanup)

const button = (name) => screen.getByRole('button', { name })
const type = (element, value) => fireEvent.change(element, { target: { value } })
// both forms are on the page: the first file box is the student's, the last the recruiter's
const choose = (which, ...names) => fireEvent.change(
  [...document.querySelectorAll('input[type=file]')].at(which),
  { target: { files: names.map((name) => new File(['x'], name)) } },
)

test('a student is told what is missing, then gets results', async () => {
  render(<App />)
  expect(button('Next').disabled).toBe(true)
  screen.getByText('Add a resume file or paste its text to continue.')
  type(screen.getByPlaceholderText('Paste your resume text here…'), 'Python developer')
  fireEvent.click(button('Next'))
  screen.getByText('Paste the job description to continue.')
  type(screen.getAllByPlaceholderText('Paste the job description here…')[0], 'Need Python and SQL')
  fireEvent.click(button('Next'))
  fireEvent.click(button('Analyze'))
  await screen.findByRole('button', { name: 'Resume check' })
})

test('old results are marked when the text changes', async () => {
  render(<App />)
  type(screen.getByPlaceholderText('Paste your resume text here…'), 'Python developer')
  fireEvent.click(button('Next'))
  type(screen.getAllByPlaceholderText('Paste the job description here…')[0], 'Need Python')
  fireEvent.click(button('Next'))
  fireEvent.click(button('Analyze'))
  await screen.findByText('Your results are ready.')
  expect(screen.queryByText(/results below are for the old text/)).toBeNull()
  fireEvent.click(button('Back'))
  type(screen.getAllByPlaceholderText('Paste the job description here…')[0], 'Need Java')
  screen.getByText(/results below are for the old text/)
})

test('choosing too many resumes keeps the ones already there', async () => {
  render(<App />)
  fireEvent.click(button('Recruiter'))
  choose(-1, 'a.pdf')
  await screen.findByRole('button', { name: 'Remove a.pdf' })
  choose(-1, ...Array.from({ length: 11 }, (_, i) => `r${i}.pdf`))
  screen.getByText(/nothing changed/)
  button('Remove a.pdf')
})

test('a student sees the file name and can remove it', async () => {
  render(<App />)
  choose(0, 'riya.pdf')
  await screen.findByRole('button', { name: 'Remove riya.pdf' })
  screen.getByText('Replace your resume')
  fireEvent.click(button('Remove riya.pdf'))
  expect(screen.getByPlaceholderText('Paste your resume text here…').value).toBe('')
  expect(button('Next').disabled).toBe(true)
})

test('a file that cannot be read says what to do', async () => {
  render(<App />)
  choose(0, 'bad.pdf')
  await screen.findByText(/Try another file, or paste the text/)
})

test('a recruiter adds resumes, removes one and ranks', async () => {
  render(<App />)
  fireEvent.click(button('Recruiter'))
  screen.getByText('Add a job description and at least one resume to rank.')
  choose(-1, 'a.pdf', 'b.pdf')
  await screen.findByRole('button', { name: 'Remove a.pdf' })
  fireEvent.click(button('Remove b.pdf'))
  expect(screen.queryByRole('button', { name: 'Remove b.pdf' })).toBeNull()
  type(screen.getAllByPlaceholderText('Paste the job description here…').at(-1), 'Need Python')
  expect(button('Rank resumes').disabled).toBe(false)
  fireEvent.click(button('Rank resumes'))
  await screen.findByRole('table')
})

test('clear everything removes what the browser saved', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {}) // the pretend browser cannot reload
  render(<App />)
  fireEvent.click(button('Switch light or dark'))
  expect(localStorage.getItem('theme')).toBe('light')
  fireEvent.click(screen.getByText('Clear everything'))
  expect(localStorage.getItem('theme')).toBeNull()
})
