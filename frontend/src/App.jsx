import { useEffect, useLayoutEffect, useState } from 'react'
import Account from './components/Account.jsx'
import Cube from './components/Cube.jsx'
import { HowItWorks, WhatYouGet } from './components/Sides.jsx'
import { accountsAvailable, signOut, useAccount } from './lib/account.js'
import { startTilt } from './lib/tilt.js'
import Recruiter from './Recruiter.jsx'
import Student from './Student.jsx'

// dark unless the person chose light
function startDark() {
  try {
    return localStorage.getItem('theme') !== 'light'
  } catch {
    return true // storage can be blocked; the page still works
  }
}

export default function App() {
  const [mode, setMode] = useState('student')
  const [dark, setDark] = useState(startDark)
  const { user } = useAccount()

  // clears what this browser holds, which also signs out here; saved results are deleted from the account panel
  async function clearAll() {
    if (user) await signOut().catch(() => {}) // offline: the local copy is still removed below
    try {
      localStorage.clear()
      sessionStorage.clear()
    } catch {
      // nothing was saved
    }
    window.location.reload()
  }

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
          <button className={mode === 'student' ? 'on' : ''} aria-pressed={mode === 'student'} onClick={() => setMode('student')}>Student</button>
          <button className={mode === 'recruiter' ? 'on' : ''} aria-pressed={mode === 'recruiter'} onClick={() => setMode('recruiter')}>Recruiter</button>
        </nav>
        <Account />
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
          <summary>Privacy and your data</summary>
          <ul>
            <li>Your resume file is read in your browser and never uploaded or given a web address.</li>
            {accountsAvailable ? (
              <>
              <li>An account is optional. It stores your email in Supabase, which also handles your password. Of your results, only the ones you press Save on are stored: the first line of the job, scores, skill names, and for recruiters the resume file names. Never the resume itself.</li>
              <li>Other users cannot read your saved results. The people who run this site can see the database. You can delete results, or your account, under My account.</li>
              </>
            ) : (
              <li>Accounts are not switched on for this site, so nothing about you is stored in a database.</li>
            )}
            <li>Resume text, job text and unsaved results stay in this page. Refreshing or closing it removes them.</li>
            <li>This browser keeps your light or dark choice{accountsAvailable && ', your sign-in until you sign out,'} and a copy of the downloaded matching model. “Clear everything” removes {accountsAvailable ? 'the first two' : 'the first'}.</li>
            <li>Usernames go to GitHub, and to LeetCode through our small server, which reuses the answer for 10 minutes and counts requests per address in memory.</li>
            <li>The matching model downloads from Hugging Face and jsDelivr, then runs on your device.</li>
            <li>The optional AI coach sends your text or code file to the AI you pick, under its own privacy rules. Emails, phone numbers and links are removed from the resume and code file, not from the job text or your typed answers. Your name may remain. Your key is not saved.</li>
            <li>The companies hosting this site may keep their own visit logs.</li>
            <li>Scores can be wrong. Do not judge anyone by a score alone.</li>
          </ul>
          <button className="plain" onClick={clearAll}>Clear everything</button>
        </details>
      </footer>
    </main>
  )
}
