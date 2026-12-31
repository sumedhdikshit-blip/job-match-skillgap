import { useEffect, useState } from 'react'
import * as account from '../lib/account.js'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// NIST SP 800-63B-4 asks for 15 when the password is the only proof of who you are
const MIN_PASSWORD = 15
const TITLES = { in: 'Sign in', up: 'Create an account', reset: 'Reset your password', new: 'Choose a new password' }

function SignForm({ mode, setMode }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  async function submit(e) {
    e.preventDefault()
    setError('')
    setDone('')
    if (mode !== 'new' && !EMAIL.test(email.trim())) return setError('Enter a valid email address.')
    if (mode === 'in' && !password) return setError('Enter your password.')
    if ((mode === 'up' || mode === 'new') && password.length < MIN_PASSWORD) return setError(`Use a password of at least ${MIN_PASSWORD} characters. A few words together work well.`)
    setBusy(true)
    try {
      if (mode === 'in') await account.signIn(email.trim(), password)
      if (mode === 'up') setDone((await account.signUp(email.trim(), password)) || 'Account created.')
      if (mode === 'reset') {
        await account.sendReset(email.trim())
        setDone('If that email has an account, a reset link is on its way.')
      }
      if (mode === 'new') await account.setPassword(password)
    } catch (problem) {
      setError(problem.message)
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit} noValidate>
      {mode !== 'new' && <label>Email<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>}
      {mode !== 'reset' && (
        <label>{mode === 'new' ? 'New password' : 'Password'}
          <input type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
      )}
      {(mode === 'up' || mode === 'new') && <p className="hint">At least {MIN_PASSWORD} characters. A few words together are easy to remember.</p>}
      {mode === 'up' && <p className="hint">We store your email, and only the results you choose to save. The people who run this site can see them. You can delete them or the account at any time. More under “Privacy and your data” below.</p>}
      <button className="primary" disabled={busy}>{busy ? 'Please wait…' : { in: 'Sign in', up: 'Sign up', reset: 'Send reset link', new: 'Save password' }[mode]}</button>
      {error && <p className="note error" role="alert">{error}</p>}
      {done && <p className="note" role="status">{done}</p>}
      {mode !== 'new' && (
        <p className="row">
          {mode !== 'in' && <button type="button" className="plain" onClick={() => setMode('in')}>I have an account</button>}
          {mode !== 'up' && <button type="button" className="plain" onClick={() => setMode('up')}>Create an account</button>}
          {mode === 'in' && <button type="button" className="plain" onClick={() => setMode('reset')}>Forgot password?</button>}
        </p>
      )}
    </form>
  )
}

function Saved({ item }) {
  const { summary } = item
  if (item.kind === 'student') {
    return (
      <>
        <p>Claimed {summary.score}%{summary.mustScore != null && `, must-have ${summary.mustScore}%`}{summary.proven != null && `, proven ${summary.proven}%`}</p>
        <p>Matched: {summary.matched?.join(', ') || 'none'}</p>
        <p>Missing: {summary.missing?.join(', ') || 'none'}</p>
      </>
    )
  }
  return (
    <ol>
      {summary.rows?.map((row, i) => (
        <li key={i}>{row.name}: claimed {row.claimed}%{row.proven != null && `, proven ${row.proven}%`}</li>
      ))}
    </ol>
  )
}

function History({ changes }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState('') // 'history' or 'account', before something is deleted for good

  useEffect(() => {
    let old = false
    account.listSaved().then(
      (rows) => !old && setItems(rows),
      (problem) => !old && (setError(problem.message), setItems([])),
    )
    return () => { old = true }
  }, [changes])

  async function act(action, after) {
    setError('')
    setAsking('')
    try {
      await action()
      after()
    } catch (problem) {
      setError(problem.message)
    }
  }

  // reloading also clears the forms, which matters on a shared computer
  const leave = () => window.location.reload()

  return (
    <>
      <h2>My history</h2>
      {items === null && <p className="typing">Loading…</p>}
      {items?.length === 0 && !error && <p className="hint">Nothing saved yet. Run an analysis, then press “Save to my history”.</p>}
      {items?.map((item) => (
        <details key={item.id} className="saved">
          <summary>{item.title} <span className="tag">{item.kind}, {new Date(item.created_at).toLocaleDateString('en-IN')}</span></summary>
          <Saved item={item} />
          <button className="plain" onClick={() => act(() => account.removeSaved(item.id), () => setItems(items.filter((i) => i.id !== item.id)))}>Delete this result</button>
        </details>
      ))}
      {error && <p className="note error" role="alert">{error}</p>}
      <div className="row">
        <button className="plain" onClick={() => act(account.signOut, leave)}>Sign out</button>
        {items?.length > 0 && <button className="plain" onClick={() => setAsking('history')}>Delete all history</button>}
        <button className="plain" onClick={() => setAsking('account')}>Delete my account</button>
      </div>
      {asking && (
        <p className="note" role="alert">
          {asking === 'history' ? 'Delete every saved result? ' : 'Delete your account and every saved result? '}This cannot be undone.{' '}
          <button onClick={() => (asking === 'history' ? act(account.removeAllSaved, () => setItems([])) : act(account.deleteAccount, leave))}>Yes, delete</button>{' '}
          <button className="plain" onClick={() => setAsking('')}>Keep</button>
        </p>
      )}
    </>
  )
}

export default function Account() {
  const { user, recovery, linkError, changes } = account.useAccount()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState('in')

  useEffect(() => { account.startAccounts() }, [])

  // an email link opens the panel by itself, and it stays open until the person closes it
  useEffect(() => { if (recovery || linkError) setOpen(true) }, [recovery, linkError])

  const shown = open || recovery
  const view = recovery ? 'new' : mode

  return (
    <>
      <button className="account noprint" aria-expanded={shown} onClick={() => setOpen(!shown)}>{user ? 'My account' : 'Sign in'}</button>
      {shown && (
        <section className="card account-card noprint" aria-label="Account">
          {!account.accountsAvailable ? (
            <p>Accounts are not switched on for this site, so results cannot be saved. Everything else works without one.</p>
          ) : user && !recovery ? (
            <>
              <p>Signed in as <b>{user.email}</b>. Saved results belong to this account. Other users cannot read them.</p>
              <History changes={changes} />
            </>
          ) : (
            <>
              <h2>{TITLES[view]}</h2>
              <p className="hint">An account is only for saving results. Analysis and ranking work without it.</p>
              {linkError && <p className="note error" role="alert">{linkError}</p>}
              <SignForm key={view} mode={view} setMode={setMode} />
            </>
          )}
        </section>
      )}
    </>
  )
}
