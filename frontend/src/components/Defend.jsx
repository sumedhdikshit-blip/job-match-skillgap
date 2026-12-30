import { useState } from 'react'
import { listCodeFiles, readCode } from '../lib/github.js'
import { defendPrompt } from '../lib/prompts.js'

const TASK = { id: 'defend', label: 'Defend your code', chat: true }

// The AI asks about a file from the user's own repository
export default function Defend({ github, connected, busy, onStart, onCopy }) {
  const [repo, setRepo] = useState('')
  const [files, setFiles] = useState([])
  const [path, setPath] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function choose(name) {
    setRepo(name)
    setFiles([])
    setPath('')
    setError('')
    if (!name) return
    setLoading(true)
    try {
      const found = await listCodeFiles(github.username, name)
      if (!found.length) throw new Error('No code file found in this repository')
      setFiles(found)
      setPath(found[0])
    } catch (problem) {
      setError(problem.message)
    }
    setLoading(false)
  }

  async function use(action) {
    setError('')
    setLoading(true)
    try {
      action(defendPrompt(repo, path, await readCode(github.username, repo, path)))
    } catch (problem) {
      setError(problem.message)
    }
    setLoading(false)
  }

  return (
    <div className="box">
      <h4>Defend your code</h4>
      <p className="hint">The AI reads one file from your own GitHub and asks you why you wrote it that way. The file is sent to the AI you choose, so pick only your own code.</p>
      {!github ? (
        <p className="hint">Add your GitHub username in step 3 and analyze again to use this.</p>
      ) : (
        <>
          <div className="row">
            <select aria-label="Repository" value={repo} disabled={loading || busy} onChange={(e) => choose(e.target.value)}>
              <option value="">Choose a repository</option>
              {github.repos.map((name) => <option key={name}>{name}</option>)}
            </select>
            {files.length > 0 && (
              <select aria-label="File" value={path} disabled={loading || busy} onChange={(e) => setPath(e.target.value)}>
                {files.map((name) => <option key={name}>{name}</option>)}
              </select>
            )}
          </div>
          {path && (
            <div className="chips">
              {connected && <button disabled={loading || busy} onClick={() => use((prompt) => onStart({ ...TASK, ask: () => prompt }))}>Start questions</button>}
              <button className="chip" disabled={loading} onClick={() => use((prompt) => onCopy(TASK.label, prompt))}>Copy: Defend your code</button>
            </div>
          )}
          {path && !connected && <p className="hint">Connect a key above to practise here, or copy the prompt into any AI.</p>}
        </>
      )}
      {loading && <p className="typing">Reading from GitHub…</p>}
      {error && <p className="note">{error}</p>}
    </div>
  )
}
