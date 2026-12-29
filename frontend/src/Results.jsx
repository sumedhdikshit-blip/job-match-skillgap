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

const LEVELS = ['weak', 'moderate', 'strong']
const solvedLevel = (count) => (count >= 20 ? 'strong' : count >= 5 ? 'moderate' : 'weak')

export default function Results({ result, proof, levels, files, leet, ai, notes }) {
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
  // the better of the GitHub level and the LeetCode level
  const level = (skill) => {
    const seen = []
    if (levels && levels[skill]) seen.push(levels[skill])
    if (leet && leet.languages[skill]) seen.push(solvedLevel(leet.languages[skill]))
    return LEVELS[Math.max(...seen.map((name) => LEVELS.indexOf(name)))]
  }
  const proven = matched.filter((skill) => evidence(skill).length > 0)
  const unproven = matched.filter((skill) => evidence(skill).length === 0)
  const hidden = missing.filter((skill) => evidence(skill).length > 0)
  const optional = result.optional || []
  const idea = projectIdea(missing)

  function toggle(skill) {
    setLearned(learned.includes(skill) ? learned.filter((s) => s !== skill) : [...learned, skill])
  }

  const hasAI = Boolean(ai && ai.score !== null)

  if (all.length === 0 && !hasAI) {
    return <p>No skills I know were found in the job description.</p>
  }

  return (
    <section>
      <h2 className="printonly">Skill-gap report, {new Date().toLocaleDateString('en-IN')}</h2>
      <button className="noprint" onClick={() => window.print()}>Download report (PDF)</button>
      <p className="hint noprint">In the window that opens, choose "Save as PDF".</p>
      <div className="scores">
        {all.length > 0 && <Score title="Claimed score" value={result.score} />}
        {result.must_score !== null && <Score title="Must-have score" value={result.must_score} />}
        {all.length > 0 && checked && <Score title="Proven score" value={percent(proven.length)} />}
        {hasAI && <Score title="AI meaning score" value={ai.score} />}
      </div>
      {!checked && <p className="hint">Add a GitHub or LeetCode username to see your proven score.</p>}
      {notes.map((note) => <p key={note} className="hint">{note}</p>)}
      {leet && (
        <p className="hint">
          LeetCode solved: {leet.solved.all} (Easy {leet.solved.easy}, Medium {leet.solved.medium}, Hard {leet.solved.hard})
        </p>
      )}

      {hidden.length > 0 && (
        <div className="tip">
          <b>Add these to your resume:</b> {hidden.join(', ')}. Your GitHub or LeetCode shows them, but your resume does not.
        </div>
      )}

      {hasAI && (
        <>
          <h3>AI meaning match</h3>
          <p className="hint">An AI model compares sentences by meaning, so different words can still match. It can be wrong.</p>
          {ai.matches.map((match, index) => (
            <div key={index} className={`skill ${{ strong: 'proven', partial: 'listed', none: 'missing' }[match.level]}`}>
              <b>{match.requirement}</b> <span className="tag">{{ strong: 'Strong', partial: 'Partial', none: 'Not found' }[match.level]}</span>
              {match.evidence && <div>Closest resume line: {match.evidence}</div>}
              {match.lacking.length > 0 && <div>Not in resume: {match.lacking.join(', ')}</div>}
            </div>
          ))}
        </>
      )}

      {all.length > 0 && <h3>Skills the job asks for</h3>}
      {all.map((skill) => {
        const found = evidence(skill)
        const has = matched.includes(skill)
        const status = !has ? 'Missing' : found.length ? 'Proven' : checked ? 'Only listed' : 'In resume'
        return (
          <div key={skill} className={`skill ${!has ? 'missing' : found.length ? 'proven' : 'listed'}`}>
            <b>{skill}</b> <span className="tag">{status}</span>
            {optional.includes(skill) && <span className="tag">(good to have)</span>}
            {found.length > 0 && <span className={`badge ${level(skill)}`}>{level(skill)} proof</span>}
            {found.length > 0 && <div>{has ? '' : 'Found, but not in your resume. '}{found.join(' | ')}</div>}
            {files && files[skill] && <div className="hint">Seen in: {files[skill].slice(0, 3).join(', ')}</div>}
            {!has && <div><a href={links[skill]} target="_blank" rel="noreferrer">Start learning</a></div>}
          </div>
        )
      })}

      {checked && all.length > 0 && (
        <p className="hint">
          Proof level: strong = in the code of 2 or more projects (or 20+ LeetCode problems), moderate = in 1 project
          (or 5+ problems), weak = only mentioned.
        </p>
      )}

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
