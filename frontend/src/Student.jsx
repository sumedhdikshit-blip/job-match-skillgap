import { useEffect, useRef, useState } from 'react'
import { FileDrop, readFiles } from './components/ui.jsx'
import { checkGitHub } from './lib/github.js'
import { checkLeetCode, leetcodeAvailable, wakeServer } from './lib/leetcode.js'
import { meaningMatch } from './lib/meaning.js'
import { analyze } from './lib/skills.js'
import { SAMPLE } from './sample.js'
import Results from './Results.jsx'

const STEPS = ['Resume', 'Job', 'Proof']

export default function Student() {
  const [step, setStep] = useState(0)
  const [resume, setResume] = useState('')
  const [job, setJob] = useState('')
  const [username, setUsername] = useState('')
  const [leetName, setLeetName] = useState('')
  const [report, setReport] = useState(null)
  const [message, setMessage] = useState('')
  const latest = useRef(0)
  const ready = [resume.trim(), job.trim(), true]

  useEffect(wakeServer, [])

  async function upload(files) {
    setMessage('Reading file…')
    const { read, failed } = await readFiles(files)
    if (read.length) setResume(read[0].text)
    setMessage(failed.join(', '))
  }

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
              <button className={i === step ? 'on' : i < 2 && ready[i] ? 'done' : ''} onClick={() => setStep(i)}>
                <span>{i < 2 && ready[i] && i !== step ? '✓' : i + 1}</span>{name}
              </button>
            </li>
          ))}
        </ol>

        {step === 0 && (
          <>
            <FileDrop onFiles={upload}>Add your resume</FileDrop>
            <label>Or paste the text<textarea value={resume} onChange={(e) => setResume(e.target.value)} /></label>
          </>
        )}
        {step === 1 && (
          <label>Job description
            <textarea value={job} onChange={(e) => setJob(e.target.value)} placeholder="Paste the job post" />
          </label>
        )}
        {step === 2 && (
          <>
            <label>GitHub username (optional)<input type="text" value={username} onChange={(e) => setUsername(e.target.value)} onKeyDown={enter} /></label>
            {leetcodeAvailable && <label>LeetCode username (optional)<input type="text" value={leetName} onChange={(e) => setLeetName(e.target.value)} onKeyDown={enter} /></label>}
          </>
        )}

        <div className="row between">
          <button className="plain" onClick={sample}>Try a sample</button>
          <div className="row">
            {step > 0 && <button className="plain" onClick={() => setStep(step - 1)}>Back</button>}
            {step < 2
              ? <button onClick={() => setStep(step + 1)} disabled={!ready[step]}>Next</button>
              : <button onClick={run} disabled={!ready[0] || !ready[1]}>Analyze</button>}
          </div>
        </div>
        {message && <p className="note" role="status">{message}</p>}
      </div>

      {report && <Results key={report.id} {...report} />}
    </>
  )
}
