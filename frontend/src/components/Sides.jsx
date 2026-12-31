import Icon from './Icon.jsx'

// Short guides beside the form on wide screens. Narrow screens have no room for them.
const LEVELS = [
  ['strong', 'Strong', '2+ projects with 5+ commits, or 20+ LeetCode', 3],
  ['moderate', 'Moderate', '1 project, or 5+ LeetCode', 2],
  ['weak', 'Weak', 'Only mentioned. Not counted', 1],
]

const GETS = [['score', 'Match scores'], ['gap', 'Skill gaps'], ['check', 'Resume check'], ['idea', 'Project idea'], ['coach', 'AI coach']]

export function HowItWorks() {
  return (
    <aside className="side left noprint" aria-label="How it works and proof levels">
      <section>
        <h2>How it works</h2>
        <ol className="timeline">
          <li><b>Add your resume</b></li>
          <li><b>Paste the job</b></li>
          <li><b>Show your code</b></li>
        </ol>
      </section>
      <section>
        <h2>Proof levels</h2>
        <dl>
          {LEVELS.map(([level, name, meaning, bars]) => (
            <div key={level} className={level}>
              <dt>{name}<span className="meter" aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={n <= bars ? 'on' : ''} />)}</span></dt>
              <dd>{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </aside>
  )
}

export function WhatYouGet() {
  return (
    <aside className="side right noprint" aria-label="What you get">
      <section>
        <h2>What you get</h2>
        <ul className="gets">
          {GETS.map(([icon, name]) => <li key={name}><Icon name={icon} /><b>{name}</b></li>)}
        </ul>
      </section>
    </aside>
  )
}
