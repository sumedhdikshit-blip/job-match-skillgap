import { useState } from 'react'
import { extractText, post } from './api.js'
import Results from './Results.jsx'

export default function Student() {
  const [resume, setResume] = useState('')
  const [job, setJob] = useState('')
  const [username, setUsername] = useState('')
  const [leetName, setLeetName] = useState('')
  const [report, setReport] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function uploadResume(e) {
    const file = e.target.files[0]
    if (!file) return
    setReport(null)
    setMessage('Reading file...')
    try {
      const text = await extractText(file)
      setResume(text)
      setMessage(text.trim() ? '' : 'No text found. Scanned files will not work yet.')
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function analyze() {
    setReport(null)
    setBusy(true)
    setMessage('Analyzing... (the first AI run can take a few minutes)')
    try {
      const result = await post('/analyze', { resume, job })
      const notes = []
      // a failed profile check should not hide the rest of the result
      const check = async (path, name) => {
        if (!name.trim()) return null
        try {
          return await post(path, { username: name })
        } catch (error) {
          notes.push(error.message)
          return null
        }
      }
      const askAI = async () => {
        try {
          return await post('/meaning', { resume, job })
        } catch (error) {
          notes.push(error.message)
          return null
        }
      }
      const [github, leet, ai] = await Promise.all([check('/github', username), check('/leetcode', leetName), askAI()])
      setReport({ result, proof: github && github.proof, leet, ai, notes, id: Date.now() })
      setMessage('')
    } catch (error) {
      setMessage(error.message)
    }
    setBusy(false)
  }

  return (
    <>
      <div className="noprint">
      <label>Your resume (PDF or Word, or paste the text)</label>
      <input type="file" accept=".pdf,.docx" onChange={uploadResume} />
      <textarea value={resume} onChange={(e) => setResume(e.target.value)} />

      <label>Job description</label>
      <textarea value={job} onChange={(e) => setJob(e.target.value)} />

      <label>GitHub username or profile link (optional)</label>
      <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} />

      <label>LeetCode username or profile link (optional)</label>
      <input type="text" value={leetName} onChange={(e) => setLeetName(e.target.value)} />

      <button onClick={analyze} disabled={!resume || !job || busy}>Analyze</button>

      <p>{message}</p>
      </div>

      {report && <Results key={report.id} {...report} />}
    </>
  )
}
