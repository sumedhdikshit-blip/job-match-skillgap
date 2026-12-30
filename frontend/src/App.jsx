import { useEffect, useState } from 'react'
import Recruiter from './Recruiter.jsx'
import Student from './Student.jsx'

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches

export default function App() {
  const [mode, setMode] = useState('student')
  const [dark, setDark] = useState(systemDark)

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  return (
    <main>
      <header>
        <button className="theme noprint" onClick={() => setDark(!dark)} aria-label="Switch light or dark">{dark ? '☀' : '☾'}</button>
        <h1>Job Match <span>&amp; Skill-Gap Analyzer</span></h1>
        <p className="tagline">Don't just claim skills, prove them.</p>
        <nav className="switch noprint">
          <button className={mode === 'student' ? 'on' : ''} onClick={() => setMode('student')}>Student</button>
          <button className={mode === 'recruiter' ? 'on' : ''} onClick={() => setMode('recruiter')}>Recruiter</button>
        </nav>
      </header>

      {/* both stay mounted so switching tabs keeps what was typed */}
      <div hidden={mode !== 'student'}><Student /></div>
      <div hidden={mode !== 'recruiter'}><Recruiter /></div>

      <footer className="noprint">Your resume is read and analyzed in your browser.</footer>
    </main>
  )
}
