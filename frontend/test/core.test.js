import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildProof, githubUsername, inCode, resumeGitHub } from '../src/lib/github.js'
import { hideContacts, hideSecrets } from '../src/lib/prompts.js'
import { analyze, findSkills } from '../src/lib/skills.js'

test('finds whole skill words only', () => {
  assert.deepEqual([...findSkills('Python, React and Git')].sort(), ['git', 'python', 'react'])
  assert.equal(findSkills('digital marketing, I excel at teamwork').size, 0)
})

test('scores a resume against a job', () => {
  const result = analyze('Python', 'Need Python and SQL.\nGood to have: Docker')
  assert.equal(result.score, 33)
  assert.equal(result.mustScore, 50)
})

test('reads profile links', () => {
  for (const link of ['name', '@name', 'https://github.com/name?tab=repositories']) assert.equal(githubUsername(link), 'name')
  assert.throws(() => githubUsername('not a name'))
})

test('code without your own commits is weak proof', () => {
  const repos = [{ name: 'a', language: 'Python' }]
  assert.equal(buildProof(repos, new Map(), new Map([['a', { count: 0 }]])).levels.python, 'weak')
  assert.equal(buildProof(repos).levels.python, 'moderate')
})

test('reads the right GitHub name from a resume', () => {
  assert.equal(resumeGitHub('Used github.com/facebook/react. Me: https://github.com/riya.').username, 'riya')
  for (const fake of ['fakegithub.com/x', 'https://evil.example/github.com/x', 'github.com/features/actions']) assert.equal(resumeGitHub(fake).username, null)
  assert.equal(resumeGitHub('github.com/a and github.com/b').username, null)
})

test('a repository name alone is not proof', () => {
  assert.equal(inCode(buildProof([{ name: 'python-docker' }]), 'docker'), false)
})

test('removes contact details and secrets before text goes to an AI', () => {
  assert.equal(hideContacts('a@b.com +91 98765 43210'), '[email] [phone]')
  assert.equal(hideSecrets('API_KEY = "abcd1234efgh"'), 'API_KEY = "[secret]"')
})
