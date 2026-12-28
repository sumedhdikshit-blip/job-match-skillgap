import { useState } from 'react'
import Student from './Student.jsx'
import Recruiter from './Recruiter.jsx'

export default function App() {
  const [mode, setMode] = useState('student')

  return (
    <main>
      <h1>AI-Powered Job Match & Skill-Gap Analyzer</h1>
      <p className="tagline">Don't just claim skills, prove them.</p>

      <nav>
        <button className={mode === 'student' ? '' : 'plain'} onClick={() => setMode('student')}>Student</button>
        <button className={mode === 'recruiter' ? '' : 'plain'} onClick={() => setMode('recruiter')}>Recruiter</button>
      </nav>

      {/* both stay mounted so switching tabs keeps what was typed */}
      <div hidden={mode !== 'student'}><Student /></div>
      <div hidden={mode !== 'recruiter'}><Recruiter /></div>
    </main>
  )
}
