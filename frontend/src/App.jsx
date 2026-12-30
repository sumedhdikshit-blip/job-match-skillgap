import { useEffect, useState } from 'react'
import { startTilt } from './lib/tilt.js'
import Recruiter from './Recruiter.jsx'
import Student from './Student.jsx'

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches

export default function App() {
  const [mode, setMode] = useState('student')
  const [dark, setDark] = useState(systemDark)

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  useEffect(startTilt, [])

  // a file dropped outside the box would otherwise open it and lose everything typed
  useEffect(() => {
    const stop = (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() }
    window.addEventListener('dragover', stop)
    window.addEventListener('drop', stop)
    return () => { window.removeEventListener('dragover', stop); window.removeEventListener('drop', stop) }
  }, [])

  return (
    <main>
      <header>
        <button className="theme noprint" onClick={() => setDark(!dark)} aria-label="Switch light or dark">{dark ? '☀' : '☾'}</button>
        <div className="scene noprint" aria-hidden="true">
          <div className="cube">
            {['✓', 'GH', 'AI', 'CV', '{ }', '★'].map((face) => <i key={face}>{face}</i>)}
          </div>
        </div>
        <h1>Job Match <span>&amp; Skill-Gap Analyzer</span></h1>
        <p className="tagline">Don't just claim skills, prove them.</p>
        <ul className="pills noprint">
          <li>🔒 Resume stays on your device</li>
          <li>✅ Proof from real code</li>
          <li>🤖 Use your own AI</li>
        </ul>
        <nav className="switch noprint">
          <button className={mode === 'student' ? 'on' : ''} onClick={() => setMode('student')}>Student</button>
          <button className={mode === 'recruiter' ? 'on' : ''} onClick={() => setMode('recruiter')}>Recruiter</button>
        </nav>
      </header>

      {/* both stay mounted so switching tabs keeps what was typed */}
      <div hidden={mode !== 'student'}><Student /></div>
      <div hidden={mode !== 'recruiter'}><Recruiter /></div>

      <footer className="noprint">
        Your resume is read and analyzed in your browser.
        <details>
          <summary>Privacy and fair use</summary>
          <ul>
            <li>Your resume file is never uploaded to us, and we do not store it.</li>
            <li>A GitHub username is sent to GitHub. A LeetCode username goes through our small server to LeetCode.</li>
            <li>The AI matching model is downloaded once from Hugging Face and jsDelivr, then runs on your device.</li>
            <li>The AI coach is optional. It sends your resume, job text or chosen code file to the AI company you pick, using your key. Emails, phone numbers and links are removed first, but your name may remain. The key is not saved.</li>
            <li>Scores count words and public projects. They can be wrong, so do not decide about anyone from a score alone.</li>
          </ul>
        </details>
      </footer>
    </main>
  )
}
