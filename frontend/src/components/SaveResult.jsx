import { useState } from 'react'
import { accountsAvailable, saveResult, useAccount } from '../lib/account.js'

// Nothing is saved unless the person presses this
export default function SaveResult({ row, waiting }) {
  const { user } = useAccount()
  const [saved, setSaved] = useState('') // what was last saved, so it is not saved twice
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!accountsAvailable) return null
  if (!user) return <p className="hint noprint">Sign in (top left) to save this result. Nothing is saved without it.</p>

  const now = JSON.stringify(row)
  async function save() {
    setBusy(true)
    setError('')
    try {
      await saveResult(row)
      setSaved(now)
    } catch (problem) {
      setError(problem.message)
    }
    setBusy(false)
  }

  return (
    <div className="noprint">
      <button className="plain" onClick={save} disabled={waiting || busy || saved === now}>
        {waiting ? 'Checks still running…' : busy ? 'Saving…' : saved === now ? 'Saved ✓' : 'Save to my history'}
      </button>
      {error && <p className="note error" role="alert">{error}</p>}
    </div>
  )
}
