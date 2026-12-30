import { useState } from 'react'
import { PROVIDERS, connect, disconnect, generate, session } from '../lib/ai.js'
import { SYSTEM, TASKS } from '../lib/prompts.js'
import Defend from './Defend.jsx'
import { Markdown } from './ui.jsx'

export default function Coach({ data }) {
  const [key, setKey] = useState('')
  const [provider, setProvider] = useState(session.provider || 'gemini')
  const [model, setModel] = useState(session.model)
  const [task, setTask] = useState(null)
  const [chat, setChat] = useState([]) // {role, text}; the first one is our question and is not shown
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function join() {
    setBusy(true)
    setMessage('')
    try {
      await connect(provider, key.trim())
      setModel(session.model)
      setKey('')
    } catch (error) {
      setMessage(error.message)
    }
    setBusy(false)
  }

  async function send(history, previous) {
    setChat(history)
    setBusy(true)
    setMessage('')
    try {
      const answer = await generate(SYSTEM, history)
      setChat([...history, { role: 'model', text: answer }])
    } catch (error) {
      setMessage(error.message)
      setChat(previous)
      return false
    } finally {
      setBusy(false)
    }
    return true
  }

  function start(next) {
    setTask(next)
    send([{ role: 'user', text: next.ask(data) }], [])
  }

  async function answer(e) {
    e.preventDefault()
    const text = reply.trim()
    if (!text) return
    setReply('')
    if (!(await send([...chat, { role: 'user', text }], chat))) setReply(text) // keep the answer if it failed
  }

  async function copy(label, prompt) {
    try {
      await navigator.clipboard.writeText(`${SYSTEM}\n\n${prompt}`)
      setMessage(`Copied "${label}". Paste it into ChatGPT, Gemini, Claude or any AI you like.`)
    } catch {
      setMessage('Could not copy. Your browser blocked the clipboard.')
    }
  }

  const chosen = PROVIDERS[provider]

  return (
    <div>
      <h3>Your own AI coach</h3>
      {!model ? (
        <div className="box">
          <p>Connect your own AI key. It goes straight from your browser to {chosen.company}, so any cost or limit is on your account, and our server never sees it.</p>
          <div className="row">
            <select aria-label="AI provider" value={provider} disabled={busy} onChange={(e) => { setProvider(e.target.value); setKey(''); setMessage('') }}>
              {Object.entries(PROVIDERS).map(([id, p]) => <option key={id} value={id}>{p.name}</option>)}
            </select>
            <input type="password" autoComplete="off" placeholder={`Paste your ${chosen.name} API key`} value={key} onChange={(e) => setKey(e.target.value)} />
            <button onClick={join} disabled={!key.trim() || busy}>{busy ? 'Connecting…' : 'Connect'}</button>
          </div>
          <p className="hint">
            <a href={chosen.keys} target="_blank" rel="noreferrer">Get a {chosen.name} key</a>. {chosen.note} Emails, phone numbers and links are removed first, but your name may remain.
          </p>
        </div>
      ) : (
        <>
          <div className="row">
            <span className="hint">Connected to {PROVIDERS[session.provider]?.name}. Model:</span>
            <select value={model} onChange={(e) => { session.model = e.target.value; setModel(e.target.value) }}>
              {session.models.map((name) => <option key={name}>{name}</option>)}
            </select>
            <button className="plain" disabled={busy} onClick={() => { disconnect(); setModel(''); setChat([]); setTask(null) }}>Remove key</button>
          </div>
          <div className="chips">
            {TASKS.map((item) => (
              <button key={item.id} className={task?.id === item.id ? 'chip on' : 'chip'} disabled={busy} onClick={() => start(item)}>{item.label}</button>
            ))}
          </div>
        </>
      )}

      <Defend github={data.github} connected={Boolean(model)} busy={busy} onStart={start} onCopy={copy} />

      {chat.slice(1).map((turn, i) => (
        <div key={i} className={`bubble ${turn.role}`}>
          {turn.role === 'model' ? <Markdown text={turn.text} /> : turn.text}
        </div>
      ))}
      {busy && chat.length > 0 && <p className="typing">Thinking…</p>}
      {model && task?.chat && chat.length > 1 && !busy && (
        <form className="row" onSubmit={answer}>
          <input type="text" placeholder="Type your answer" value={reply} onChange={(e) => setReply(e.target.value)} />
          <button disabled={!reply.trim()}>Send</button>
        </form>
      )}
      {message && <p className="note">{message}</p>}

      <h4>No key? Use any AI</h4>
      <div className="chips">
        {TASKS.map((item) => <button key={item.id} className="chip" onClick={() => copy(item.label, item.ask(data))}>Copy: {item.label}</button>)}
      </div>
    </div>
  )
}
