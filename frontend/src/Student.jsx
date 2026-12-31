import { useEffect, useRef, useState } from 'react'
import { FileDrop, FileNames, readFiles } from './components/ui.jsx'
import { checkGitHub } from './lib/github.js'
import { checkLeetCode, leetcodeAvailable, wakeServer } from './lib/leetcode.js'
import { meaningMatch } from './lib/meaning.js'
import { analyze } from './lib/skills.js'
import { SAMPLE } from './sample.js'
import Results from './Results.jsx'

const STEPS = ['Resume', 'Job', 'Proof']
const LIMIT = 100000 // the same limit as for text read from a file
const nearLimit = (text) => text.length >= LIMIT && <p className="note" role="status">The limit of 100,000 characters is reached. Anything longer was cut off.</p>

export default function Student() {
  const [step, setStep] = useState(0)
  const [resume, setResume] = useState('')
  const [job, setJob] = useState('')
  const [username, setUsername] = useState('')
  const [leetName, setLeetName] = useState('')
  const [report, setReport] = useState(null)
  const [message, setMessage] = useState('')
  const [fileName, setFileName] = useState('')
  const latest = useRef(0)
  const reading = useRef(0) // a removed or newer file must not come back
  const ready = [resume.trim(), job.trim(), true]

  useEffect(wakeServer, [])

  async function upload(files) {
    const id = ++reading.current
    const { read, failed } = await readFiles(files, setMessage)
    if (id !== reading.current) return
    if (read.length) {
      setResume(read[0].text)
      setFileName(read[0].name)
    }
    setMessage(failed.length ? `${failed.join(', ')} Try another file, or paste the text.` : '')
  }

  function removeFile() {
    reading.current++
    latest.current++
    setFileName('')
    setResume('')
    setReport(null)
    setMessage('')
  }

  const needed = step === 0 && !ready[0] ? 'Add a resume file or paste its text to continue.'
    : step === 1 && !ready[1] ? 'Paste the job description to continue.'
    : step === 2 && !(ready[0] && ready[1]) ? `Add your ${[!ready[0] && 'resume', !ready[1] && 'job description'].filter(Boolean).join(' and ')} to analyze.`
    : ''

  function run() {
    const id = ++latest.current
    const useGitHub = Boolean(username.trim())
    const useLeet = Boolean(leetName.trim())
    setReport({
      id, data: { resume, job }, result: analyze(resume, job), notes: [], aiProgress: 0,
      github: null, leet: null, ai: null, pending: { github: useGitHub, leet: useLeet, ai: true },
    })
    // each check fills in its part when it is ready; a failed one does not hide the rest
    const update = (change) => setReport((old) => (old && old.id === id ? { ...old, ...change(old) } : old))
    const follow = (name, task) =>
      task.then(
        (value) => update((old) => ({ [name]: value, pending: { ...old.pending, [name]: false } })),
        (error) => update((old) => ({
          notes: [...old.notes, name === 'ai' ? 'AI matching is not available. The other results still work.' : error.message],
          pending: { ...old.pending, [name]: false },
        })),
      )
    if (useGitHub) follow('github', checkGitHub(username, { commits: true }))
    if (useLeet) follow('leet', checkLeetCode(leetName))
    follow('ai', meaningMatch(resume, job, (aiProgress) => update(() => ({ aiProgress }))))
    setTimeout(() => document.querySelector('.results')?.scrollIntoView({ behavior: 'smooth' }), 50)
  }

  const enter = (e) => {
    if (e.key === 'Enter' && ready[0] && ready[1]) run()
  }

  function sample() {
    latest.current++
    reading.current++
    setFileName('')
    setResume(SAMPLE.resume)
    setJob(SAMPLE.job)
    setReport(null)
    setMessage('Sample ready. Press Analyze.')
    setStep(2)
  }

  return (
    <>
      <div className="card noprint">
        <ol className="steps">
          {STEPS.map((name, i) => (
            <li key={name}>
              <button aria-current={i === step ? 'step' : undefined} className={i === step ? 'on' : i < 2 && ready[i] ? 'done' : ''} onClick={() => setStep(i)}>
                <span>{i < 2 && ready[i] && i !== step ? '✓' : i + 1}</span>{name}
              </button>
            </li>
          ))}
        </ol>

        {step === 0 && (
          <>
            <FileDrop onFiles={upload}>{fileName ? 'Replace your resume' : 'Add your resume'}</FileDrop>
            <FileNames names={fileName ? [fileName] : []} onRemove={removeFile} />
            <label>Or paste the text<textarea value={resume} onChange={(e) => setResume(e.target.value)} placeholder="Paste your resume text here…" maxLength={LIMIT} /></label>
            {nearLimit(resume)}
          </>
        )}
        {step === 1 && (
          <>
            <label>Job description
              <textarea value={job} onChange={(e) => setJob(e.target.value)} placeholder="Paste the job description here…" maxLength={LIMIT} />
            </label>
            {nearLimit(job)}
          </>
        )}
        {step === 2 && (
          <>
            <label>GitHub username (optional)<input type="text" value={username} maxLength={200} onChange={(e) => setUsername(e.target.value)} onKeyDown={enter} /></label>
            {leetcodeAvailable && <label>LeetCode username (optional)<input type="text" value={leetName} maxLength={200} onChange={(e) => setLeetName(e.target.value)} onKeyDown={enter} /></label>}
          </>
        )}

        <div className="row between actions">
          <button className="plain" onClick={sample}>Try a sample</button>
          <div className="row">
            {step > 0 && <button className="plain" onClick={() => setStep(step - 1)}>Back</button>}
            {step < 2
              ? <button className="primary" onClick={() => setStep(step + 1)} disabled={!ready[step]} aria-describedby={needed ? 'student-needed' : undefined}>Next</button>
              : <button className="primary" onClick={run} disabled={!ready[0] || !ready[1]} aria-describedby={needed ? 'student-needed' : undefined}>Analyze</button>}
          </div>
          {needed && <p className="why" id="student-needed">{needed}</p>}
        </div>
        {message && <p className="note" role="status">{message}</p>}
      </div>

      {report && (report.data.resume !== resume || report.data.job !== job) && (
        <p className="note stale noprint" role="status">You changed the text. The results below are for the old text. Press Analyze again.</p>
      )}
      {report && <Results key={report.id} {...report} />}
    </>
  )
}
