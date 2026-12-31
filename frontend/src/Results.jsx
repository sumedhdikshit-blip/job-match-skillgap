import { useState } from 'react'
import Coach from './components/Coach.jsx'
import SaveResult from './components/SaveResult.jsx'
import { Ring } from './components/ui.jsx'
import { titleFrom } from './lib/account.js'
import { inCode } from './lib/github.js'
import { checkResume } from './lib/resumeCheck.js'
import { percent } from './lib/skills.js'
import { QUESTIONS, projectIdea } from './skillData.js'

const LEVELS = ['weak', 'moderate', 'strong']
const solvedLevel = (count) => (count >= 20 ? 'strong' : count >= 5 ? 'moderate' : 'weak')
const TABS = [['overview', 'Overview'], ['skills', 'Skills'], ['ai', 'AI match'], ['resume', 'Resume check'], ['coach', 'AI coach']]
const FILTERS = ['All', 'Proven', 'Not proven', 'Missing']

export default function Results({ data, result, github, leet, ai, notes, pending, aiProgress }) {
  const [tab, setTab] = useState('overview')
  const [filter, setFilter] = useState('All')
  const [learned, setLearned] = useState([])
  const { matched, missing, links, optional, mustScore } = result
  const all = [...matched, ...missing]

  const checked = Boolean(github || leet)
  const checking = pending.github || pending.leet
  const evidence = (skill) => {
    const found = []
    if (inCode(github, skill)) found.push(`GitHub: ${github.proof[skill].slice(0, 3).join(', ')}`)
    if (leet?.languages[skill]) found.push(`LeetCode: ${leet.languages[skill]} solved`)
    return found
  }
  // the better of the GitHub level and the LeetCode level
  const level = (skill) => {
    const seen = []
    if (inCode(github, skill)) seen.push(github.levels[skill])
    if (leet?.languages[skill]) seen.push(solvedLevel(leet.languages[skill]))
    return LEVELS[Math.max(...seen.map((name) => LEVELS.indexOf(name)))]
  }
  // how much of that code this user committed, and when
  const written = (skill) =>
    (github?.proof[skill] || [])
      .filter((repo) => github.commits[repo])
      .slice(0, 3)
      .map((repo) => {
        const { count, last } = github.commits[repo]
        if (!count) return `${repo}: no commits linked to you`
        const when = new Date(last).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
        return `${repo}: ${count === 100 ? '100+' : count} of your commits, last ${when}`
      })
      .join(' · ')
  const proven = matched.filter((skill) => evidence(skill).length > 0)
  const unproven = matched.filter((skill) => evidence(skill).length === 0)
  const hidden = missing.filter((skill) => evidence(skill).length > 0)
  const idea = projectIdea(missing)
  const checks = checkResume(data.resume)
  const hasAI = Boolean(ai && ai.score !== null)

  const inFilter = (skill) => {
    if (filter === 'Missing') return missing.includes(skill)
    if (filter === 'Proven') return matched.includes(skill) && evidence(skill).length > 0
    if (filter === 'Not proven') return unproven.includes(skill)
    return true
  }
  const toggle = (skill) => setLearned(learned.includes(skill) ? learned.filter((s) => s !== skill) : [...learned, skill])
  const panel = (name) => (tab === name ? 'panel' : 'panel away')

  return (
    <section className="card results">
      <h2 className="printonly">Skill-gap report, {new Date().toLocaleDateString('en-IN')}</h2>
      <p className="sr" role="status">{checking || pending.ai ? 'Checking your resume…' : 'Your results are ready.'}</p>
      <div className="rings">
        {all.length > 0 && <Ring title="Claimed" value={result.score} hint="Job skills written in the resume" />}
        {mustScore !== null && <Ring title="Must-have" value={mustScore} hint="Only the required skills" />}
        {all.length > 0 && (checked || checking) && <Ring title="Proven" value={percent(proven.length, all.length)} pending={checking} hint="Backed by GitHub or LeetCode" />}
        {(hasAI || pending.ai) && <Ring title="AI meaning" value={ai?.score} pending={pending.ai} hint="Compared by meaning" />}
      </div>
      {pending.ai && aiProgress > 0 && aiProgress < 100 && <p className="hint">Downloading the AI model once: {aiProgress}%</p>}
      {all.length === 0 && <p className="note">No skills I know were found in the job description.</p>}
      {notes.map((note) => <p key={note} className="note">{note}</p>)}
      {all.length > 0 && (
        <SaveResult
          waiting={checking}
          row={{ kind: 'student', title: titleFrom(data.job), summary: { score: result.score, mustScore, proven: checked ? percent(proven.length, all.length) : null, matched, missing } }}
        />
      )}

      <div className="tabs noprint">
        {TABS.map(([id, label]) => <button key={id} aria-pressed={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
        <button className="print" onClick={() => window.print()} disabled={checking || pending.ai}>Download PDF</button>
      </div>

      <div className={panel('overview')}>
        {all.length > 0 && <p>You match <b>{matched.length}</b> of <b>{all.length}</b> job skills{checked && <>, and <b>{proven.length}</b> {proven.length === 1 ? 'is' : 'are'} proven</>}.</p>}
        {!checked && !checking && <p className="hint">Add GitHub or LeetCode for a proven score.</p>}
        {leet && <p className="hint">LeetCode solved: {leet.solved.all} (Easy {leet.solved.easy}, Medium {leet.solved.medium}, Hard {leet.solved.hard})</p>}
        {hidden.length > 0 && (
          <div className="tip">
            <b>Add these to your resume:</b> {hidden.join(', ')}. Your code shows them.
          </div>
        )}
        {missing.length > 0 && (
          <div className="noprint">
            <h3>What if you learn…</h3>
            <div className="chips">
              {missing.map((skill) => (
                <button key={skill} className={learned.includes(skill) ? 'chip on' : 'chip'} aria-pressed={learned.includes(skill)} onClick={() => toggle(skill)}>{skill}</button>
              ))}
            </div>
            <p>Claimed score would be <b>{percent(matched.length + learned.length, all.length)}%</b> (now {result.score}%)</p>
          </div>
        )}
        {idea && (
          <>
            <h3>Build this to get hired</h3>
            <p><b>{idea.title}</b> covering {idea.skills.join(', ')}</p>
            <ol>
              {idea.steps.map((step) => <li key={step}>{step}</li>)}
              <li>Push it to GitHub, then analyze again</li>
            </ol>
          </>
        )}
        {unproven.length > 0 && (
          <div className="noprint">
            <h3>Can you defend your resume?</h3>
            {unproven.map((skill) => (
              <details key={skill}>
                <summary>{skill}</summary>
                <ul>{(QUESTIONS[skill] || []).map((question) => <li key={question}>{question}</li>)}</ul>
              </details>
            ))}
          </div>
        )}
      </div>

      <div className={panel('skills')}>
        <h3>Skills the job asks for</h3>
        <div className="chips noprint">
          {FILTERS.map((name) => <button key={name} aria-pressed={filter === name} className={filter === name ? 'chip on' : 'chip'} onClick={() => setFilter(name)}>{name}</button>)}
        </div>
        {!all.some(inFilter) && <p className="hint">Nothing here.</p>}
        {all.map((skill) => {
          const found = evidence(skill)
          const has = matched.includes(skill)
          const status = !has ? 'Missing' : found.length ? 'Proven' : checked ? 'Only listed' : 'In resume'
          const claimedOnly = github?.proof[skill] && !inCode(github, skill)
          return (
            // filtered-out skills stay in the page so the PDF report always has all of them
            <div key={skill} className={`skill ${!has ? 'missing' : found.length ? 'proven' : 'listed'}${inFilter(skill) ? '' : ' filtered'}`}>
              {found.length > 0 && <span className={`badge ${level(skill)}`}>{level(skill)} proof</span>}
              <b>{skill}</b> <span className="tag">{status}</span>
              {optional.includes(skill) && <span className="tag">(good to have)</span>}
              {found.length > 0 && <div>{has ? '' : 'Found, but not in your resume. '}{found.join(' | ')}</div>}
              {claimedOnly && <div className="hint">Only mentioned on GitHub ({github.proof[skill].slice(0, 3).join(', ')}), with no code of yours, so it is not proof.</div>}
              {github && written(skill) && <div className="hint">{written(skill)}</div>}
              {github?.files[skill] && <div className="hint">Seen in: {github.files[skill].slice(0, 3).join(', ')}</div>}
              {!has && <div><a href={links[skill]} target="_blank" rel="noreferrer">Start learning →</a></div>}
            </div>
          )
        })}
        {checked && <p className="hint">A mention alone is not proof. The app cannot check who owns a profile.</p>}
        {github?.unchecked > 0 && <p className="hint">Commits could not be checked for {github.unchecked} repositories (GitHub's hourly limit or a slow reply).</p>}
      </div>

      <div className={panel('ai')}>
        <h3>AI meaning match</h3>
        <p className="hint">Matches by meaning, not just words. It can be wrong.</p>
        {pending.ai && <p className="typing" role="status">The AI is reading your resume…</p>}
        {!pending.ai && !hasAI && <p className="hint">No AI result for this text.</p>}
        {ai?.matches.map((match, index) => (
          <div key={index} className={`skill ${{ strong: 'proven', partial: 'listed', none: 'missing' }[match.level]}`}>
            <b>{match.requirement}</b> <span className="tag">{{ strong: 'Strong', partial: 'Partial', none: 'Not found' }[match.level]}</span>
            {match.evidence && <div>Closest resume line: {match.evidence}</div>}
            {match.lacking.length > 0 && <div>Not in resume: {match.lacking.join(', ')}</div>}
          </div>
        ))}
      </div>

      <div className={panel('resume')}>
        <h3>Resume check</h3>
        <p><b>{checks.filter((c) => c.ok).length}</b> of <b>{checks.length}</b> checks passed.</p>
        <p className="hint">Advice, not a verdict.</p>
        {checks.map((item) => (
          <div key={item.title} className={`skill ${item.ok ? 'proven' : 'listed'}`}>
            <b>{item.title}</b>
            {item.tip && <div>{item.tip}</div>}
            {item.lines.map((line, i) => <div key={i} className="hint">“{line}”</div>)}
          </div>
        ))}
        <p className="noprint">For line-by-line help, use <b>AI coach</b>.</p>
      </div>

      <div className={`${panel('coach')} noprint`}>
        <Coach data={{ ...data, matched, missing, github }} />
      </div>
    </section>
  )
}
