import { useState } from 'react'
import { FileDrop, readFiles } from './components/ui.jsx'
import { rankResumes } from './lib/rank.js'

export default function Recruiter() {
  const [job, setJob] = useState('')
  const [resumes, setResumes] = useState([])
  const [ranking, setRanking] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function upload(files) {
    if (busy) return // the ranking in progress is for the current files
    setRanking(null)
    setResumes([])
    if (files.length > 10) return setMessage('Choose 10 resumes or fewer.')
    setMessage('Reading files…')
    const { read, failed } = await readFiles(files)
    setResumes(read)
    setMessage(failed.length ? `Could not read: ${failed.join(', ')}` : '')
  }

  async function rank() {
    setRanking(null)
    setBusy(true)
    setMessage('Ranking…')
    try {
      setRanking(await rankResumes(job, resumes))
      setMessage('')
    } catch (error) {
      setMessage(error.message)
    }
    setBusy(false)
  }

  const must = ranking?.some((row) => row.must !== null)

  return (
    <>
      <div className="card">
        <label>Job description<textarea value={job} disabled={busy} onChange={(e) => { setJob(e.target.value); setRanking(null) }} /></label>
        <FileDrop multiple onFiles={upload}>Add up to 10 resumes</FileDrop>
        {resumes.length > 0 && <div className="chips">{resumes.map((r, i) => <span key={i} className="chip">{r.name}</span>)}</div>}
        <p className="hint">Resumes are read in your browser and never uploaded. If one contains a GitHub link, that username is looked up on GitHub.</p>
        <button onClick={rank} disabled={!job.trim() || resumes.length === 0 || busy}>{busy ? 'Ranking…' : 'Rank resumes'}</button>
        {message && <p className="note" role="status">{message}</p>}
      </div>

      {ranking && (
        <div className="card scroll">
          <table>
            <thead>
              <tr><th>#</th><th>Resume</th>{must && <th>Must-have</th>}<th>Proven</th><th>Claimed</th><th>Missing</th></tr>
            </thead>
            <tbody>
              {ranking.map((row, index) => (
                <tr key={index}>
                  <td><span className="rank">{index + 1}</span></td>
                  <td>{row.name}{row.note && <div className="hint">{row.note}</div>}</td>
                  {must && <td>{row.must}%</td>}
                  <td>{row.proven === null ? 'Not checked' : `${row.proven}%`}</td>
                  <td>{row.claimed}%</td>
                  <td>{row.missing.join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">This only counts keywords and public projects. It cannot check that a GitHub profile belongs to the candidate, so ask them about their code and read the resume before deciding.</p>
        </div>
      )}
    </>
  )
}
