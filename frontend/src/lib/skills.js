// Finds skills in text and compares a resume with a job. Runs in the browser.
import { SKILLS, STUDY_LINKS } from './skillList.js'

const WORD = '[\\p{L}\\p{N}_]'
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function skillPattern(name) {
  // "c" is one letter, so only count it in a list or before "programming"
  if (name === 'c') return `(?<![\\p{L}\\p{N}_.&\\-])c(?=[ \\t]*(?:[,/|;)]|\\r?$)|[ \\t]+(?:and|programming|language)\\b)`
  // do not count the "js" inside "node.js"
  if (name === 'js') return `(?<!${WORD})(?<!${WORD}\\.)js(?!${WORD})`
  // "excel at" and "excel in" are the verb, not the Microsoft tool
  if (name === 'excel') return `(?<!${WORD})excel(?!${WORD})(?![ \\t]+(?:at|in)\\b)`
  // whole words only, so "git" is not found inside "digital"
  return `(?<!${WORD})${escape(name)}(?!${WORD})`
}

const PATTERNS = Object.entries(SKILLS).map(([skill, names]) => [
  skill,
  names.map((name) => new RegExp(skillPattern(name), 'mu')),
])

export function findSkills(text) {
  const lower = text.toLowerCase()
  return new Set(PATTERNS.filter(([, list]) => list.some((pattern) => pattern.test(lower))).map(([skill]) => skill))
}

export const percent = (count, total) => (total ? Math.round((count / total) * 100) : 0)

const OPTIONAL = /good[ -]to[ -]have|nice[ -]to[ -]have|preferred|bonus|optional|\b(?:a|is) plus\b/i
const HEADING = /^[^\p{L}\p{N}_]*(?:(?:good|nice)[ -]to[ -]have|preferred|bonus|optional|must[ -]have|required|requirements)(?:\s+(?:skills|qualifications))?\s*:?\s*$/iu

// returns [must-have text, good-to-have text]
export function splitJob(job) {
  const must = []
  const optional = []
  let underOptional = false
  for (const line of job.split(/\r\n|\r|\n/)) {
    if (HEADING.test(line)) {
      underOptional = OPTIONAL.test(line)
      continue
    }
    if (!line.trim() || line.trimEnd().endsWith(':')) underOptional = false // a new block starts
    for (const sentence of line.split(/(?<=[.;!?])\s+/)) {
      ;(underOptional || OPTIONAL.test(sentence) ? optional : must).push(sentence)
    }
  }
  return [must.join('\n'), optional.join('\n')]
}

// a heading such as "Good to have:" is not a requirement
export const withoutHeadings = (job) => job.split(/\r\n|\r|\n/).filter((line) => !HEADING.test(line)).join('\n')

export function jobPriority(job) {
  const [mustText, optionalText] = splitJob(job)
  const must = findSkills(mustText)
  return { must, optional: new Set([...findSkills(optionalText)].filter((skill) => !must.has(skill))) }
}

export function analyze(resume, job) {
  const have = findSkills(resume)
  const wanted = [...findSkills(job)]
  const matched = wanted.filter((skill) => have.has(skill)).sort()
  const missing = wanted.filter((skill) => !have.has(skill)).sort()
  const { must, optional } = jobPriority(job)
  const mustScore = must.size && optional.size ? percent([...must].filter((s) => have.has(s)).length, must.size) : null
  return {
    score: percent(matched.length, wanted.length),
    matched,
    missing,
    links: Object.fromEntries(missing.map((skill) => [skill, STUDY_LINKS[skill]])),
    optional: [...optional].sort(),
    mustScore,
  }
}
