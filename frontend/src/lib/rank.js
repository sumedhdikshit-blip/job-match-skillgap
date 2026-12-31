// Ranks resumes for a recruiter: must-have skills first, then proven, then claimed
import { checkGitHub, inCode, resumeGitHub } from './github.js'
import { findSkills, jobPriority, percent } from './skills.js'

export async function rankResumes(job, resumes, progress = () => {}) {
  const wanted = [...findSkills(job)]
  if (!wanted.length) throw new Error('No skills I know were found in the job description')
  const priority = jobPriority(job)
  const must = priority.optional.size ? [...priority.must] : []
  const rows = []
  for (const [i, resume] of resumes.entries()) {
    progress(`Checking resume ${i + 1} of ${resumes.length}…`)
    const have = findSkills(resume.text)
    const matched = wanted.filter((skill) => have.has(skill))
    const row = {
      name: resume.name,
      claimed: percent(matched.length, wanted.length),
      proven: null,
      must: must.length ? percent(must.filter((s) => have.has(s)).length, must.length) : null,
      missing: wanted.filter((skill) => !have.has(skill)).sort(),
      note: '',
    }
    const { username, note } = resumeGitHub(resume.text)
    row.note = note
    if (username) {
      try {
        const github = await checkGitHub(username)
        row.proven = percent(matched.filter((skill) => inCode(github, skill)).length, wanted.length)
      } catch (error) {
        row.note = error.message
      }
    }
    rows.push(row)
  }
  const key = (row) => [row.must ?? 0, row.proven ?? -1, row.claimed]
  return rows.sort((a, b) => {
    const [x, y] = [key(a), key(b)]
    return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]
  })
}
