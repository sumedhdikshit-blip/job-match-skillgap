// Looks for evidence of skills on GitHub. The browser asks GitHub directly,
// so every user has their own hourly limit and our server does no work.
import { SKILLS } from './skillList.js'
import { findSkills } from './skills.js'

const MAX_REPOS = 10
const PATHS = [
  'requirements.txt', 'package.json', 'pom.xml', 'Dockerfile',
  'backend/requirements.txt', 'backend/package.json', 'backend/Dockerfile',
  'frontend/package.json', 'client/package.json', 'server/package.json',
]
const PYTHON_PACKAGES = {
  fastapi: ['fastapi'], django: ['django'], flask: ['flask'],
  pandas: ['pandas'], numpy: ['numpy'], tensorflow: ['tensorflow', 'machine learning', 'deep learning'],
  'scikit-learn': ['scikit-learn', 'machine learning'], torch: ['pytorch', 'deep learning', 'machine learning'],
  'opencv-python': ['computer vision'], redis: ['redis'], selenium: ['selenium'], pytest: ['unit testing'],
  openai: ['generative ai'], anthropic: ['generative ai'], 'google-genai': ['generative ai'], langchain: ['generative ai'], pymongo: ['mongodb'],
  sqlalchemy: ['sql'], psycopg2: ['sql'], 'psycopg2-binary': ['sql'],
  'mysql-connector-python': ['sql'], boto3: ['aws'], kubernetes: ['kubernetes'],
}
const NODE_PACKAGES = {
  react: ['react'], next: ['react', 'next.js'], vue: ['vue'], '@angular/core': ['angular'],
  tailwindcss: ['tailwind'], bootstrap: ['bootstrap'], graphql: ['graphql'], redis: ['redis'],
  firebase: ['firebase'], '@supabase/supabase-js': ['supabase'], jest: ['unit testing'], vitest: ['unit testing'], express: ['express.js', 'node.js'],
  mongoose: ['mongodb'], mongodb: ['mongodb'], typescript: ['typescript'],
  mysql: ['sql'], mysql2: ['sql'], pg: ['sql'],
}
// GitHub language names that differ from our skill names
const LANGUAGES = { 'jupyter notebook': 'python', dockerfile: 'docker', go: 'golang' }
const lookup = (table, key) => (Object.hasOwn(table, key) ? table[key] : [])

export function skillsInFile(path, text) {
  const filename = path.split('/').pop()
  if (filename === 'Dockerfile') return ['docker']
  if (filename === 'pom.xml') return text.includes('spring-boot') ? ['java', 'spring boot'] : ['java']
  if (filename === 'requirements.txt') {
    const skills = new Set(['python'])
    for (const line of text.toLowerCase().split('\n')) {
      const found = line.match(/^\s*([a-z0-9_.-]+)/)
      if (found) lookup(PYTHON_PACKAGES, found[1]).forEach((skill) => skills.add(skill))
    }
    return [...skills]
  }
  try {
    const data = JSON.parse(text)
    if (!data || typeof data !== 'object' || Array.isArray(data)) return []
    const skills = new Set(['javascript'])
    for (const name of Object.keys({ ...data.dependencies, ...data.devDependencies })) {
      lookup(NODE_PACKAGES, name).forEach((skill) => skills.add(skill))
    }
    return [...skills]
  } catch {
    return []
  }
}

// accepts "name" or "https://github.com/name"
export function githubUsername(value) {
  const name = value.trim().replace(/[?#].*$/, '').replace(/^@/, '').replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/^\/+|\/+$/g, '')
  if (!/^[A-Za-z0-9-]{1,39}$/.test(name)) throw new Error('Enter a GitHub username or profile link')
  return name
}

// words that are GitHub pages, not people
const NOT_USERS = new Set(['features', 'orgs', 'topics', 'apps', 'marketplace', 'sponsors', 'about', 'pricing'])
// the look-behind rejects look-alikes such as "fakegithub.com" or "other.site/github.com/name"
const LINK = /(?<![\w./=?&#@-])(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]{1,39})(\/[\w-][\w.-]*)?/gi

// whose GitHub a resume points to. A profile link beats a project link, because
// a resume often links to other people's projects.
export function resumeGitHub(text) {
  const links = [...text.matchAll(LINK)].filter((link) => !NOT_USERS.has(link[1].toLowerCase()))
  const profiles = links.filter((link) => !link[2])
  const names = [...new Set((profiles.length ? profiles : links).map((link) => link[1].toLowerCase()))]
  if (!names.length) return { username: null, note: 'No GitHub link in resume' }
  if (names.length > 1) return { username: null, note: `Several GitHub names in resume (${names.join(', ')}). Check by hand.` }
  const from = profiles.length ? '' : ', taken from a project link'
  return { username: names[0], note: `GitHub: ${names[0]}${from}` }
}

// a name, topic or description is only a claim; proof needs code
export const inCode = (github, skill) => Boolean(github?.levels[skill]) && github.levels[skill] !== 'weak'

async function fetchRepos(username) {
  let response
  try {
    response = await fetch(`https://api.github.com/users/${username}/repos?per_page=100&type=owner&sort=pushed`, { signal: AbortSignal.timeout(15000) })
  } catch {
    throw new Error('Could not reach GitHub')
  }
  if (response.status === 404) throw new Error('GitHub user not found')
  if (response.status === 403 || response.status === 429) throw new Error('GitHub limit reached. Try again in an hour.')
  if (!response.ok) throw new Error('GitHub did not answer properly')
  return response.json()
}

// repository name -> {skill: [files that show it]}
async function readDependencies(username, repos) {
  const names = repos.filter((repo) => !repo.fork).slice(0, MAX_REPOS).map((repo) => repo.name)
  const found = new Map()
  await Promise.all(names.map(async (name) => {
    // raw files do not use up the GitHub API limit; most repositories lack most of these
    const texts = await Promise.all(PATHS.map(async (path) => {
      try {
        const url = `https://raw.githubusercontent.com/${username}/${encodeURIComponent(name)}/HEAD/${path}`
        const response = await fetch(url, { signal: AbortSignal.timeout(6000) })
        return response.ok ? (await response.text()).slice(0, 200000) : null
      } catch {
        return null
      }
    }))
    const skills = {}
    texts.forEach((text, index) => {
      if (text === null) return
      for (const skill of skillsInFile(PATHS[index], text)) (skills[skill] ||= []).push(PATHS[index])
    })
    found.set(name, skills)
  }))
  return found
}

// repository name -> {count, last} of the commits this user wrote there.
// One API call per repository; a repository we could not check is left out.
async function readCommits(username, repos) {
  const found = new Map()
  const names = repos.filter((repo) => !repo.fork).slice(0, MAX_REPOS).map((repo) => repo.name)
  await Promise.all(names.map(async (name) => {
    try {
      const url = `https://api.github.com/repos/${username}/${encodeURIComponent(name)}/commits?author=${username}&per_page=100`
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
      if (response.status === 409) return found.set(name, { count: 0, last: '' }) // empty repository
      if (!response.ok) return
      const list = await response.json()
      found.set(name, { count: list.length, last: list[0]?.commit?.author?.date || '' })
    } catch {
      // not checked
    }
  }))
  return found
}

// proof: skill -> repositories that show it
// levels: strong (code in 2+ repos and 5+ own commits), moderate (code in 1+), weak (only mentioned,
// or no commit in that code is linked to this user)
export function buildProof(repos, dependencies = new Map(), commits = new Map()) {
  const proof = {}
  const coded = {}
  const written = {} // skill -> own commits, only where we could count them
  const files = {}
  for (const repo of repos) {
    if (repo.fork) continue // a copied project does not prove a skill
    const words = [repo.name.replace(/[-_]/g, ' '), repo.description || '', ...(repo.topics || [])]
    const mentioned = findSkills(words.join('\n'))
    const inCode = new Set(['git']) // pushing a repository is itself use of git
    let language = (repo.language || '').toLowerCase()
    language = Object.hasOwn(LANGUAGES, language) ? LANGUAGES[language] : language
    if (Object.hasOwn(SKILLS, language)) inCode.add(language)
    for (const [skill, paths] of Object.entries(dependencies.get(repo.name) || {})) {
      inCode.add(skill)
      ;(files[skill] ||= []).push(...paths.map((path) => `${repo.name}/${path}`))
    }
    for (const skill of new Set([...mentioned, ...inCode])) (proof[skill] ||= []).push(repo.name)
    const own = commits.get(repo.name)
    if (own && own.count === 0) continue // nothing shows this user wrote it
    for (const skill of inCode) {
      coded[skill] = (coded[skill] || 0) + 1
      if (own) written[skill] = (written[skill] || 0) + own.count
    }
  }
  const levels = Object.fromEntries(
    Object.keys(proof).map((skill) => {
      const enough = written[skill] === undefined || written[skill] >= 5
      return [skill, coded[skill] >= 2 && enough ? 'strong' : coded[skill] ? 'moderate' : 'weak']
    }),
  )
  return { proof, levels, files }
}

// GitHub allows only 60 requests an hour, often shared by a whole college network,
// so a profile that was just checked is not asked for again
const recent = new Map()
const KEEP = 10 * 60 * 1000

// commits is off for recruiters: ten resumes would use up GitHub's hourly limit
export async function checkGitHub(value, { commits = false } = {}) {
  const username = githubUsername(value)
  const id = `${username.toLowerCase()} ${commits}`
  const saved = recent.get(id)
  if (saved && Date.now() - saved.time < KEEP) return saved.result
  const repos = await fetchRepos(username)
  const [dependencies, own] = await Promise.all([
    readDependencies(username, repos),
    commits ? readCommits(username, repos) : new Map(),
  ])
  const owned = repos.filter((repo) => !repo.fork)
  const result = {
    ...buildProof(repos, dependencies, own),
    username,
    repos: owned.map((repo) => repo.name),
    commits: Object.fromEntries(own),
    unchecked: commits ? Math.min(owned.length, MAX_REPOS) - own.size : 0,
  }
  if (!result.unchecked) recent.set(id, { time: Date.now(), result })
  return result
}

const CODE = /\.(py|jsx?|tsx?|java|cpp|c|cs|go|rs|kt|php|rb|swift|sql|dart)$/i
const NOT_OWN = /(^|\/)(node_modules|vendor|dist|build|venv|\.venv|migrations|__pycache__)\/|\.min\.|\.config\./i

async function reach(url) {
  try {
    return await fetch(url, { signal: AbortSignal.timeout(15000) })
  } catch {
    throw new Error('Could not reach GitHub')
  }
}

// source files of a repository, the biggest readable one first
export async function listCodeFiles(username, repo) {
  const response = await reach(`https://api.github.com/repos/${username}/${encodeURIComponent(repo)}/git/trees/HEAD?recursive=1`)
  if (response.status === 403 || response.status === 429) throw new Error('GitHub limit reached. Try again in an hour.')
  if (!response.ok) throw new Error('Could not list the files of this repository')
  const { tree } = await response.json()
  return tree
    .filter((f) => f.type === 'blob' && CODE.test(f.path) && !NOT_OWN.test(f.path) && f.size > 200 && f.size < 60000)
    .sort((a, b) => b.size - a.size)
    .map((f) => f.path)
    .slice(0, 30)
}

export async function readCode(username, repo, path) {
  const file = path.split('/').map(encodeURIComponent).join('/')
  const response = await reach(`https://raw.githubusercontent.com/${username}/${encodeURIComponent(repo)}/HEAD/${file}`)
  if (!response.ok) throw new Error('Could not read this file')
  return (await response.text()).slice(0, 8000)
}
