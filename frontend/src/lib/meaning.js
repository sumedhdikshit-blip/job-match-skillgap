// Compares job requirements with resume lines by meaning
import { findSkills, percent, withoutHeadings } from './skills.js'

// how similar two sentences must be (0 to 1), chosen from a few samples
const STRONG = 0.4
const PARTIAL = 0.28
const POINTS = { strong: 1, partial: 0.5, none: 0 }

export function splitSentences(text, limit) {
  return text
    .split(/[\n;•●▪]+|(?<=[.!?])\s+/)
    .map((part) => part.replace(/^[ \t\r\-*.:,]+|[ \t\r\-*.:,]+$/g, ''))
    .filter((part) => part.split(/\s+/).length >= 2) // very short pieces are headings
    .slice(0, limit)
}

// the first run downloads about 30 MB, so allow for a slow connection
const WAIT = 180000
let worker = null
let nextId = 0
const waiting = new Map()
let onProgress = () => {}

function embed(sentences) {
  if (!worker) {
    worker = new Worker(new URL('./ai.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      if (data.progress !== undefined) return onProgress(data.progress)
      const request = waiting.get(data.id)
      waiting.delete(data.id)
      if (data.error) request.reject(new Error(data.error))
      else request.resolve(data.vectors)
    }
    worker.onerror = () => {
      waiting.forEach((request) => request.reject(new Error('AI worker stopped')))
      waiting.clear()
      worker = null
    }
  }
  return new Promise((resolve, reject) => {
    const id = ++nextId
    // a stalled model download must not leave the page waiting (and the PDF button off)
    const timer = setTimeout(() => {
      waiting.forEach((request) => request.reject(new Error('AI model took too long')))
      waiting.clear()
      worker?.terminate()
      worker = null
    }, WAIT)
    waiting.set(id, {
      resolve: (vectors) => { clearTimeout(timer); resolve(vectors) },
      reject: (error) => { clearTimeout(timer); reject(error) },
    })
    worker.postMessage({ id, sentences })
  })
}

const score = (matches) => Math.round((matches.reduce((sum, m) => sum + POINTS[m.level], 0) / matches.length) * 100)

// similar sentences are not enough when a named skill is absent
export function checkNamedSkills(matches, resumeSkills) {
  for (const match of matches) {
    const named = [...findSkills(match.requirement)]
    const lacking = named.filter((skill) => !resumeSkills.has(skill)).sort()
    match.lacking = lacking
    if (lacking.length && lacking.length === named.length) Object.assign(match, { level: 'none', evidence: '' })
    else if (lacking.length && match.level === 'strong') match.level = 'partial'
  }
  return matches
}

export async function meaningMatch(resume, job, progress = () => {}) {
  const needs = splitSentences(withoutHeadings(job), 30)
  const lines = splitSentences(resume, 150)
  if (!needs.length || !lines.length) return { score: null, matches: [] }
  onProgress = progress
  const vectors = await embed([...needs, ...lines])
  const matches = needs.map((requirement, i) => {
    let best = 0
    let value = -1
    lines.forEach((_, j) => {
      const similarity = vectors[i].reduce((sum, x, k) => sum + x * vectors[needs.length + j][k], 0)
      if (similarity > value) [best, value] = [j, similarity]
    })
    const level = value >= STRONG ? 'strong' : value >= PARTIAL ? 'partial' : 'none'
    return { requirement, level, similarity: percent(value, 1) / 100, evidence: level === 'none' ? '' : lines[best] }
  })
  checkNamedSkills(matches, findSkills(resume))
  return { score: score(matches), matches }
}
