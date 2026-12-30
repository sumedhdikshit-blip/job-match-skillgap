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
  pandas: ['pandas'], numpy: ['numpy'], tensorflow: ['tensorflow', 'machine learning'],
  'scikit-learn': ['machine learning'], torch: ['machine learning'], pymongo: ['mongodb'],
  sqlalchemy: ['sql'], psycopg2: ['sql'], 'psycopg2-binary': ['sql'],
  'mysql-connector-python': ['sql'], boto3: ['aws'], kubernetes: ['kubernetes'],
}
const NODE_PACKAGES = {
  react: ['react'], next: ['react'], express: ['express.js', 'node.js'],
  mongoose: ['mongodb'], mongodb: ['mongodb'], typescript: ['typescript'],
  mysql: ['sql'], mysql2: ['sql'], pg: ['sql'],
}
// GitHub language names that differ from our skill names
const LANGUAGES = { 'jupyter notebook': 'python', dockerfile: 'docker' }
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
  const name = value.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/^\/+|\/+$/g, '')
  if (!/^[A-Za-z0-9-]{1,39}$/.test(name)) throw new Error('Enter a GitHub username or profile link')
  return name
}

async function fetchRepos(username) {
  let response
  try {
    response = await fetch(`https://api.github.com/users/${username}/repos?per_page=100&type=owner&sort=pushed`)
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

// proof: skill -> repositories that show it
// levels: strong (code in 2+ repos), moderate (code in 1), weak (only mentioned)
export function buildProof(repos, dependencies = new Map()) {
  const proof = {}
  const coded = {}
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
    for (const skill of inCode) coded[skill] = (coded[skill] || 0) + 1
  }
  const levels = Object.fromEntries(
    Object.keys(proof).map((skill) => [skill, coded[skill] >= 2 ? 'strong' : coded[skill] === 1 ? 'moderate' : 'weak']),
  )
  return { proof, levels, files }
}

export async function checkGitHub(value) {
  const username = githubUsername(value)
  const repos = await fetchRepos(username)
  return buildProof(repos, await readDependencies(username, repos))
}
