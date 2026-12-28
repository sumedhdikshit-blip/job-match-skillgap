import { useState } from 'react'
import { QUESTIONS, projectIdea } from './skillData.js'

function Score({ title, value }) {
  return (
    <div className="score">
      <span>{title}</span>
      <b>{value}%</b>
      <progress value={value} max="100" aria-label={title} />
    </div>
  )
}

export default function Results({ result, proof, leet, notes }) {
  const [learned, setLearned] = useState([])
  const { matched, missing, links } = result
  const all = [...matched, ...missing]
  const percent = (count) => (all.length ? Math.round((count / all.length) * 100) : 0)

  const checked = Boolean(proof || leet)
  const evidence = (skill) => {
    const found = []
    if (proof && proof[skill]) found.push(`GitHub: ${proof[skill].slice(0, 3).join(', ')}`)
    if (leet && leet.languages[skill]) found.push(`LeetCode: ${leet.languages[skill]} solved`)
    return found
  }
  const proven = matched.filter((skill) => evidence(skill).length > 0)
  const unproven = matched.filter((skill) => evidence(skill).length === 0)
  const idea = projectIdea(missing)

  function toggle(skill) {
    setLearned(learned.includes(skill) ? learned.filter((s) => s !== skill) : [...learned, skill])
  }

  if (all.length === 0) {
    return <p>No skills I know were found in the job description.</p>
  }

  return (
    <section>
      <h2 className="printonly">Skill-gap report, {new Date().toLocaleDateString('en-IN')}</h2>
      <button className="noprint" onClick={() => window.print()}>Download report (PDF)</button>
      <p className="hint noprint">In the window that opens, choose "Save as PDF".</p>
      <div className="scores">
        <Score title="Claimed score" value={result.score} />
        {checked && <Score title="Proven score" value={percent(proven.length)} />}
      </div>
      {!checked && <p className="hint">Add a GitHub or LeetCode username to see your proven score.</p>}
      {notes.map((note) => <p key={note} className="hint">{note}</p>)}
      {leet && (
        <p className="hint">
          LeetCode solved: {leet.solved.all} (Easy {leet.solved.easy}, Medium {leet.solved.medium}, Hard {leet.solved.hard})
        </p>
      )}

      <h3>Skills the job asks for</h3>
      {all.map((skill) => {
        const found = evidence(skill)
        const has = matched.includes(skill)
        const status = !has ? 'Missing' : found.length ? 'Proven' : checked ? 'Only listed' : 'In resume'
        return (
          <div key={skill} className={`skill ${!has ? 'missing' : found.length ? 'proven' : 'listed'}`}>
            <b>{skill}</b> <span className="tag">{status}</span>
            {found.length > 0 && <div>{has ? '' : 'Found, but not in your resume. '}{found.join(' | ')}</div>}
            {!has && <div><a href={links[skill]} target="_blank" rel="noreferrer">Start learning</a></div>}
          </div>
        )
      })}

      {missing.length > 0 && (
        <div className="noprint">
          <h3>What if you learn...</h3>
          {missing.map((skill) => (
            <label key={skill} className="choice">
              <input type="checkbox" checked={learned.includes(skill)} onChange={() => toggle(skill)} /> {skill}
            </label>
          ))}
          <p>Claimed score would be <b>{percent(matched.length + learned.length)}%</b> (now {result.score}%)</p>
        </div>
      )}

      {idea && (
        <>
          <h3>Build this to get hired</h3>
          <p><b>{idea.title}</b> covering {idea.skills.join(', ')}</p>
          <ol>
            {idea.steps.map((step) => <li key={step}>{step}</li>)}
            <li>Push it to GitHub, add these skills as repository topics, then analyze again</li>
          </ol>
        </>
      )}

      {unproven.length > 0 && (
        <div className="noprint">
          <h3>Can you defend your resume?</h3>
          <p className="hint">Practice these for skills that nothing has proven yet.</p>
          {unproven.map((skill) => (
            <details key={skill}>
              <summary>{skill}</summary>
              <ul>{(QUESTIONS[skill] || []).map((question) => <li key={question}>{question}</li>)}</ul>
            </details>
          ))}
        </div>
      )}
    </section>
  )
}
