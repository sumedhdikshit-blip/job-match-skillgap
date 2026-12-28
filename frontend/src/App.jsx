import { useState } from 'react'

export default function App() {
  const [resume, setResume] = useState('')
  const [job, setJob] = useState('')
  const [result, setResult] = useState(null)
  const [message, setMessage] = useState('')

  async function uploadResume(e) {
    const file = e.target.files[0]
    if (!file) return
    setResult(null)
    setMessage('Reading file...')
    try {
      const body = new FormData()
      body.append('file', file)
      const response = await fetch('http://localhost:8000/extract', { method: 'POST', body })
      if (!response.ok) throw new Error()
      const data = await response.json()
      setResume(data.text)
      setMessage(data.text.trim() ? '' : 'No text found. Scanned files will not work yet.')
    } catch {
      setMessage('Could not read the file. Is the backend running?')
    }
  }

  async function analyze() {
    setResult(null)
    setMessage('Analyzing...')
    try {
      const response = await fetch('http://localhost:8000/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume, job }),
      })
      if (!response.ok) throw new Error()
      setResult(await response.json())
      setMessage('')
    } catch {
      setMessage('Could not reach the backend. Is FastAPI running?')
    }
  }

  return (
    <main>
      <h1>AI-Powered Job Match & Skill-Gap Analyzer</h1>

      <label>Your resume</label>
      <input type="file" accept=".pdf,.docx" onChange={uploadResume} />
      <textarea value={resume} onChange={(e) => setResume(e.target.value)} />

      <label>Job description</label>
      <textarea value={job} onChange={(e) => setJob(e.target.value)} />

      <button onClick={analyze} disabled={!resume || !job}>Analyze</button>

      <p>{message}</p>

      {result && (
        <section>
          <h2>Match score: {result.score}%</h2>
          <progress value={result.score} max="100" aria-label="Match score" />
          <p><b>Matched:</b> {result.matched.join(', ') || 'None'}</p>
          <p><b>Missing:</b> {result.missing.join(', ') || 'None'}</p>

          {result.missing.length > 0 && (
            <>
              <h3>What to learn</h3>
              <ul>
                {result.missing.map((skill) => (
                  <li key={skill}>
                    {skill}: <a href={result.links[skill]} target="_blank" rel="noreferrer">Start learning</a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </main>
  )
}