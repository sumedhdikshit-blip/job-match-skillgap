import { useEffect, useId, useState } from 'react'
import { extractText } from '../lib/extract.js'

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
  const id = useId()
  const count = useCount(pending ? 0 : value || 0)
  const length = 2 * Math.PI * 42
  return (
    <div className="ring tilt" title={hint}>
      <svg viewBox="0 0 100 100" role="img" aria-label={`${title}: ${pending ? 'loading' : `${value}%`}`}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--brand)' }} />
            <stop offset="1" style={{ stopColor: 'var(--brand3)' }} />
          </linearGradient>
        </defs>
        <circle className="track" cx="50" cy="50" r="42" />
        <circle
          className={pending ? 'bar spin' : 'bar'} cx="50" cy="50" r="42"
          style={{ stroke: `url(#${id})` }} strokeDasharray={length} strokeDashoffset={length * (1 - (pending ? 25 : value) / 100)}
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
      <b>{children}</b>
      <span>Drag and drop here, or click to choose. PDF or Word, up to 5 MB.</span>
    </label>
  )
}

export async function readFiles(files) {
  const read = []
  const failed = []
  for (const file of files) {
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
