// Short guides beside the form on wide screens. Narrow screens have no room for them.
const LEVELS = [
  ['strong', 'Strong', '2+ projects with 5+ commits, or 20+ LeetCode'],
  ['moderate', 'Moderate', '1 project, or 5+ LeetCode'],
  ['weak', 'Weak', 'Only mentioned. Not counted'],
]

export function HowItWorks() {
  return (
    <aside className="side left noprint">
      <section>
        <h2>How it works</h2>
        <ol>
          <li><b>Add your resume</b></li>
          <li><b>Paste the job</b></li>
          <li><b>Show your code</b></li>
        </ol>
      </section>
      <section>
        <h2>Proof levels</h2>
        <dl>
          {LEVELS.map(([level, name, meaning]) => (
            <div key={level} className={level}><dt>{name}</dt><dd>{meaning}</dd></div>
          ))}
        </dl>
      </section>
    </aside>
  )
}

export function WhatYouGet() {
  return (
    <aside className="side right noprint">
      <section>
        <h2>What you get</h2>
        <ul>
          {['Match scores', 'Skill gaps', 'Resume check', 'Project idea', 'AI coach'].map((name) => <li key={name}><b>{name}</b></li>)}
        </ul>
      </section>
    </aside>
  )
}
