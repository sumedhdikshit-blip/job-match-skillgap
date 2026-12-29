import { useState } from 'react'
import { extractText, post } from './api.js'

export default function Recruiter() {
  const [job, setJob] = useState('')
  const [resumes, setResumes] = useState([])
  const [ranking, setRanking] = useState(null)
  const [message, setMessage] = useState('')

  async function uploadResumes(e) {
    const files = [...e.target.files]
    setRanking(null)
    setResumes([])
    if (files.length > 10) return setMessage('Choose 10 resumes or fewer.')
    setMessage('Reading files...')
    const read = []
    const failed = []
    for (const file of files) {
      try {
        read.push({ name: file.name, text: await extractText(file) })
      } catch {
        failed.push(file.name)
      }
    }
    setResumes(read)
    setMessage(failed.length ? `Could not read: ${failed.join(', ')}` : '')
  }

  async function rank() {
    setRanking(null)
    setMessage('Ranking...')
    try {
      const data = await post('/rank', { job, resumes })
      setRanking(data.ranking)
      setMessage('')
    } catch (error) {
      setMessage(error.message)
    }
  }

  return (
    <>
      <label>Job description</label>
      <textarea value={job} onChange={(e) => setJob(e.target.value)} />

      <label>Resumes (up to 10, PDF or Word)</label>
      <input type="file" accept=".pdf,.docx" multiple onChange={uploadResumes} />
      <p className="hint">
        Resumes are not saved. If a resume contains a GitHub link, that username is looked up on GitHub.
      </p>

      <button onClick={rank} disabled={!job || resumes.length === 0}>Rank resumes</button>

      <p>{message}</p>

      {ranking && (
        <>
          <table>
            <thead>
              <tr><th>#</th><th>Resume</th>{ranking.some((row) => row.must !== null) && <th>Must-have</th>}<th>Proven</th><th>Claimed</th><th>Missing</th></tr>
            </thead>
            <tbody>
              {ranking.map((row, index) => (
                <tr key={index}>
                  <td>{index + 1}</td>
                  <td>{row.name}{row.note && <div className="hint">{row.note}</div>}</td>
                  {row.must !== null && <td>{row.must}%</td>}
                  <td>{row.proven === null ? 'Not checked' : `${row.proven}%`}</td>
                  <td>{row.claimed}%</td>
                  <td>{row.missing.join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">
            This only counts keywords and public projects. Read the resumes before deciding about anyone.
          </p>
        </>
      )}
    </>
  )
}
