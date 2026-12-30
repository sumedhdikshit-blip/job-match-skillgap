// Ranks resumes for a recruiter: must-have skills first, then proven, then claimed
import { checkGitHub } from './github.js'
import { findSkills, jobPriority, percent } from './skills.js'

export async function rankResumes(job, resumes) {
  const wanted = [...findSkills(job)]
  if (!wanted.length) throw new Error('No skills I know were found in the job description')
  const priority = jobPriority(job)
  const must = priority.optional.size ? [...priority.must] : []
  const rows = []
  for (const resume of resumes) {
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
    const link = resume.text.match(/github\.com\/([A-Za-z0-9-]{1,39})/i)
    if (!link) row.note = 'No GitHub link in resume'
    else {
      try {
        const { proof } = await checkGitHub(link[1])
        row.proven = percent(matched.filter((skill) => proof[skill]).length, wanted.length)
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
