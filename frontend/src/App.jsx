import { useState } from 'react'

export default function App() {
  const [resume, setResume] = useState('')
  const [job, setJob] = useState('')
  const [result, setResult] = useState(null)
  const [username, setUsername] = useState('')
  const [proof, setProof] = useState(null)
  const [proofMessage, setProofMessage] = useState('')
  const [leetName, setLeetName] = useState('')
  const [leet, setLeet] = useState(null)
  const [leetMessage, setLeetMessage] = useState('')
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

  async function checkGitHub() {
    if (!username.trim()) return
    setProofMessage('Checking GitHub...')
    try {
      const response = await fetch('http://localhost:8000/github', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      })
      const data = await response.json()
      if (!response.ok) return setProofMessage(data.detail)
      setProof(data.proof)
      setProofMessage('')
    } catch {
      setProofMessage('Could not reach the backend. Is FastAPI running?')
    }
  }

  async function checkLeetCode() {
    if (!leetName.trim()) return
    setLeetMessage('Checking LeetCode...')
    try {
      const response = await fetch('http://localhost:8000/leetcode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: leetName }),
      })
      const data = await response.json()
      if (!response.ok) return setLeetMessage(data.detail)
      setLeet(data)
      setLeetMessage('')
    } catch {
      setLeetMessage('Could not reach the backend. Is FastAPI running?')
    }
  }

  async function analyze() {
    setResult(null)
    setProof(null)
    setProofMessage('')
    checkGitHub()
    setLeet(null)
    setLeetMessage('')
    checkLeetCode()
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

      <label>GitHub username or profile link (optional)</label>
      <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} />

      <label>LeetCode username or profile link (optional)</label>
      <input type="text" value={leetName} onChange={(e) => setLeetName(e.target.value)} />

      <button onClick={analyze} disabled={!resume || !job}>Analyze</button>

      <p>{message}</p>

      {result && (
        <section>
          <h2>Match score: {result.score}%</h2>
          <progress value={result.score} max="100" aria-label="Match score" />
          <p><b>Matched:</b> {result.matched.join(', ') || 'None'}</p>
          <p><b>Missing:</b> {result.missing.join(', ') || 'None'}</p>

          {proofMessage && <p>{proofMessage}</p>}
          {proof && (
            <>
              <h3>GitHub proof</h3>
              <ul>
                {[...result.matched, ...result.missing].map((skill) => (
                  <li key={skill}>
                    {skill}:{' '}
                    {proof[skill]
                      ? `${result.matched.includes(skill) ? 'Proven' : 'On GitHub but not in your resume'} (${proof[skill].slice(0, 3).join(', ')})`
                      : result.matched.includes(skill) ? 'Only listed in resume' : 'Missing'}
                  </li>
                ))}
              </ul>
            </>
          )}

          {leetMessage && <p>{leetMessage}</p>}
          {leet && (
            <>
              <h3>LeetCode practice</h3>
              <p>
                Solved: {leet.solved.all} (Easy {leet.solved.easy}, Medium {leet.solved.medium}, Hard {leet.solved.hard})
              </p>
              <ul>
                {[...result.matched, ...result.missing]
                  .filter((skill) => leet.languages[skill])
                  .map((skill) => (
                    <li key={skill}>{skill}: {leet.languages[skill]} problems solved</li>
                  ))}
              </ul>
            </>
          )}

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