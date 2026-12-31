import { useState } from 'react'
import SaveResult from './components/SaveResult.jsx'
import { FileDrop, FileNames, readFiles } from './components/ui.jsx'
import { accountsAvailable, titleFrom } from './lib/account.js'
import { rankResumes } from './lib/rank.js'

export default function Recruiter() {
  const [job, setJob] = useState('')
  const [resumes, setResumes] = useState([])
  const [ranking, setRanking] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function upload(files) {
    if (busy) return // the ranking in progress is for the current files
    if (files.length > 10) return setMessage(`Choose 10 resumes or fewer. You chose ${files.length}, so nothing changed.`)
    setRanking(null)
    setResumes([])
    setBusy(true)
    const { read, failed } = await readFiles(files, setMessage)
    setBusy(false)
    setResumes(read)
    setMessage(failed.length ? `Could not read: ${failed.join(', ')}` : '')
  }

  async function rank() {
    setRanking(null)
    setBusy(true)
    setMessage('Ranking…')
    try {
      setRanking(await rankResumes(job, resumes, setMessage))
      setMessage('')
    } catch (error) {
      setMessage(error.message)
    }
    setBusy(false)
  }

  function remove(index) {
    setResumes(resumes.filter((_, i) => i !== index))
    setRanking(null)
    setMessage('')
  }

  const lacking = [!job.trim() && 'a job description', !resumes.length && 'at least one resume'].filter(Boolean)
  const needed = lacking.length ? `Add ${lacking.join(' and ')} to rank.` : ''

  const must = ranking?.some((row) => row.must !== null)

  return (
    <>
      <div className="card">
        <h2>Rank resumes for a job</h2>
        <label>Job description<textarea value={job} maxLength={100000} disabled={busy} onChange={(e) => { setJob(e.target.value); setRanking(null) }} placeholder="Paste the job description here…" /></label>
        <h3>Resumes <span className="hint">{resumes.length} of 10</span></h3>
        <FileDrop multiple onFiles={upload}>{resumes.length ? 'Choose different resumes' : 'Add up to 10 resumes'}</FileDrop>
        <FileNames names={resumes.map((r) => r.name)} onRemove={remove} disabled={busy} />
        <p className="hint">Choosing again replaces the list. Files stay in your browser. GitHub links in them are checked.</p>
        <div className="row between actions">
          {needed ? <p className="why" id="recruiter-needed">{needed}</p> : <span />}
          <button className="primary" onClick={rank} disabled={Boolean(needed) || busy} aria-describedby={needed ? 'recruiter-needed' : undefined}>{busy ? 'Working…' : 'Rank resumes'}</button>
        </div>
        {message && <p className="note" role="status">{message}</p>}
      </div>

      {ranking && (
        <div className="card scroll" tabIndex={0} role="region" aria-label="Ranking table">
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
          {accountsAvailable && <p className="hint noprint">Saving keeps the file names of these resumes, which often contain people’s names. Save only if you are allowed to keep them.</p>}
          <SaveResult row={{ kind: 'recruiter', title: titleFrom(job), summary: { rows: ranking.map(({ name, claimed, proven, must, missing }) => ({ name, claimed, proven, must, missing })) } }} />
          <p className="hint">Keyword counts only. Profile ownership is not checked, so ask about their code.</p>
        </div>
      )}
    </>
  )
}
