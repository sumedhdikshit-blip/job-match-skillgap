import { useEffect, useLayoutEffect, useState } from 'react'
import Cube from './components/Cube.jsx'
import { HowItWorks, WhatYouGet } from './components/Sides.jsx'
import { startTilt } from './lib/tilt.js'
import Recruiter from './Recruiter.jsx'
import Student from './Student.jsx'

// the person's own choice if they made one, otherwise the system setting
function startDark() {
  try {
    const saved = localStorage.getItem('theme')
    if (saved) return saved === 'dark'
  } catch {
    // storage can be blocked; the page still works
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export default function App() {
  const [mode, setMode] = useState('student')
  const [dark, setDark] = useState(startDark)

  // before the first paint, so a dark page never flashes white
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  function switchTheme() {
    setDark(!dark)
    try {
      localStorage.setItem('theme', dark ? 'light' : 'dark')
    } catch {
      // not remembered, nothing else changes
    }
  }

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
        <button className="theme noprint" onClick={switchTheme} aria-label="Switch light or dark">{dark ? '☀' : '☾'}</button>
        <div className="scene noprint">
          <Cube />
        </div>
        <h1>Job Match <span>&amp; Skill-Gap Analyzer</span></h1>
        <p className="tagline">Don't just claim skills, prove them.</p>
        <nav className="switch noprint">
          <button className={mode === 'student' ? 'on' : ''} onClick={() => setMode('student')}>Student</button>
          <button className={mode === 'recruiter' ? 'on' : ''} onClick={() => setMode('recruiter')}>Recruiter</button>
        </nav>
      </header>

      <div className="columns">
        {mode === 'student' && <HowItWorks />}
        <div className="middle">
          {/* both stay mounted so switching tabs keeps what was typed */}
          <div hidden={mode !== 'student'}><Student /></div>
          <div hidden={mode !== 'recruiter'}><Recruiter /></div>
        </div>
        {mode === 'student' && <WhatYouGet />}
      </div>

      <footer className="noprint">
        <details>
          <summary>Privacy and fair use</summary>
          <ul>
            <li>We never upload or store your resume file.</li>
            <li>Usernames go to GitHub, and to LeetCode through our server.</li>
            <li>The matching model downloads once from Hugging Face and jsDelivr, then runs on your device.</li>
            <li>The optional AI coach sends your text or code file to the AI you pick. Emails, phones and links are removed, your name may remain. Your key is not saved.</li>
            <li>Scores can be wrong. Do not judge anyone by a score alone.</li>
          </ul>
        </details>
      </footer>
    </main>
  )
}
