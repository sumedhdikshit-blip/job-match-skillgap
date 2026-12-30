import { useEffect, useRef } from 'react'

const FACES = ['✓', 'GH', 'AI', 'CV', '{ }', '★']
const IDLE = 0.025 // degrees per millisecond when left alone

// A cube that turns by itself and can be dragged, flicked or turned with arrow keys.
export default function Cube() {
  const box = useRef(null)
  const state = useRef({ x: -22, y: 0, vx: 0, vy: IDLE, held: null })

  const draw = () => {
    const { x, y } = state.current
    if (box.current) box.current.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`
  }

  useEffect(() => {
    // with "reduce motion" on, the cube only moves when the person moves it
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let last = performance.now()
    let frame = requestAnimationFrame(function spin(now) {
      const s = state.current
      const passed = Math.min(50, now - last)
      last = now
      if (!s.held && !calm) {
        s.y += s.vy * passed
        s.x += s.vx * passed
        // a flick slows down and settles back into the gentle spin
        const ease = Math.exp(-passed / 700)
        s.vy = IDLE + (s.vy - IDLE) * ease
        s.vx *= ease
        draw()
      }
      frame = requestAnimationFrame(spin)
    })
    draw()
    return () => cancelAnimationFrame(frame)
  }, [])

  const grab = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    state.current.held = { px: e.clientX, py: e.clientY, at: e.timeStamp }
    state.current.vx = state.current.vy = 0
  }

  const move = (e) => {
    const s = state.current
    if (!s.held) return
    const dy = (e.clientX - s.held.px) * 0.6
    const dx = (s.held.py - e.clientY) * 0.6
    const passed = Math.max(8, e.timeStamp - s.held.at)
    s.y += dy
    s.x += dx
    s.vy = Math.max(-0.5, Math.min(0.5, dy / passed))
    s.vx = Math.max(-0.5, Math.min(0.5, dx / passed))
    s.held = { px: e.clientX, py: e.clientY, at: e.timeStamp }
    draw()
  }

  const drop = (e) => {
    const s = state.current
    if (!s.held) return
    // held still before letting go: no throw
    if (e.timeStamp - s.held.at > 80) s.vx = s.vy = 0
    s.held = null
  }

  const keys = (e) => {
    const turn = { ArrowLeft: [0, -15], ArrowRight: [0, 15], ArrowUp: [15, 0], ArrowDown: [-15, 0] }[e.key]
    if (!turn) return
    e.preventDefault()
    state.current.x += turn[0]
    state.current.y += turn[1]
    state.current.vx = state.current.vy = 0
    draw()
  }

  return (
    <div
      ref={box}
      className="cube"
      tabIndex={0}
      role="img"
      aria-label="3D cube. Drag it or use the arrow keys to turn it."
      title="Drag me"
      onPointerDown={grab}
      onPointerMove={move}
      onPointerUp={drop}
      onPointerCancel={drop}
      onKeyDown={keys}
    >
      {FACES.map((face) => <i key={face}>{face}</i>)}
    </div>
  )
}
