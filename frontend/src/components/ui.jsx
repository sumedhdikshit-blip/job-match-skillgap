import { useEffect, useState } from 'react'
import { extractText } from '../lib/extract.js'
import Icon from './Icon.jsx'

// counts up from 0 to the score
function useCount(target) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    let frame
    const start = performance.now()
    const step = (now) => {
      const part = Math.min(1, Math.max(0, (now - start) / 900))
      setShown(Math.round(target * (1 - (1 - part) ** 3)))
      if (part < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    // a hidden tab pauses animations, so the real number is also set directly
    const last = setTimeout(() => setShown(target), 1000)
    return () => { cancelAnimationFrame(frame); clearTimeout(last) }
  }, [target])
  return shown
}

export function Ring({ title, value, pending, hint }) {
  const count = useCount(pending ? 0 : value || 0)
  const length = 2 * Math.PI * 42
  return (
    <div className="ring tilt" title={hint}>
      <svg viewBox="0 0 100 100" role="img" aria-label={`${title}: ${pending ? 'loading' : `${value}%`}`}>
        <circle className="track" cx="50" cy="50" r="42" />
        <circle
          className={pending ? 'bar spin' : 'bar'} cx="50" cy="50" r="42"
          strokeDasharray={length} strokeDashoffset={length * (1 - (pending ? 25 : value) / 100)}
        />
        <text x="50" y="57">{pending ? '…' : `${count}%`}</text>
      </svg>
      <span>{title}</span>
    </div>
  )
}

export function FileDrop({ multiple, onFiles, children }) {
  const [over, setOver] = useState(false)
  function drop(e) {
    e.preventDefault()
    setOver(false)
    const files = [...e.dataTransfer.files]
    if (files.length) onFiles(multiple ? files : files.slice(0, 1))
  }
  return (
    <label
      className={over ? 'drop over' : 'drop'}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <input
        type="file" accept=".pdf,.docx" multiple={multiple} className="sr"
        onChange={(e) => { if (e.target.files.length) onFiles([...e.target.files]); e.target.value = '' }}
      />
      <Icon name="upload" />
      <b>{children}</b>
      <span>Drop or click. PDF or Word, 5 MB.</span>
    </label>
  )
}

// the chosen files, each with its own remove button
export function FileNames({ names, onRemove, disabled }) {
  if (!names.length) return null
  return (
    <ul className="chips files" aria-label="Chosen files">
      {names.map((name, i) => (
        <li key={`${name} ${i}`} className="chip file">
          {name}
          <button type="button" className="x" aria-label={`Remove ${name}`} disabled={disabled} onClick={() => onRemove(i)} />
        </li>
      ))}
    </ul>
  )
}

export async function readFiles(files, progress = () => {}) {
  const read = []
  const failed = []
  for (const [i, file] of files.entries()) {
    progress(files.length > 1 ? `Reading ${i + 1} of ${files.length}: ${file.name}…` : `Reading ${file.name}…`)
    try {
      const text = await extractText(file)
      if (!text.trim()) throw new Error('No text found. Scanned files will not work yet.')
      read.push({ name: file.name, text })
    } catch (error) {
      failed.push(`${file.name}: ${error.message}`)
    }
  }
  return { read, failed }
}

// **bold** and `code` inside a line
const inline = (text) =>
  text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) => {
    if (i % 2 === 0) return part
    return part[0] === '`' ? <code key={i}>{part.slice(1, -1)}</code> : <b key={i}>{part.slice(2, -2)}</b>
  })

function Lines({ text }) {
  return text.split('\n').map((line, i) => {
    const heading = line.match(/^#{1,6}\s+(.*)/)
    if (heading) return <h4 key={i}>{inline(heading[1])}</h4>
    const item = line.match(/^(\s*)(?:[-*•]|(\d+\.))\s+(.*)/)
    if (item) {
      return (
        <div key={i} className="item" style={{ marginLeft: item[1].length * 6 }}>
          <span>{item[2] || '•'}</span><div>{inline(item[3])}</div>
        </div>
      )
    }
    return line.trim() ? <p key={i}>{inline(line)}</p> : null
  })
}

// shows the simple markdown that AI answers use; text is never treated as HTML
export function Markdown({ text }) {
  // every odd piece sits between ``` marks, so it is code and is shown as written
  const pieces = text.split(/^[ \t]*```.*$\n?/m)
  return (
    <div className="markdown">
      {pieces.map((piece, i) => (i % 2 ? <pre key={i}><code>{piece.replace(/\n$/, '')}</code></pre> : <Lines key={i} text={piece} />))}
    </div>
  )
}
