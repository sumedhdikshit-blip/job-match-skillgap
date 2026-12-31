import { useEffect, useRef } from 'react'

const FACES = [0, 1, 2, 3, 4, 5] // one tick on every side, so it reads at a glance
const IDLE = 0.025 // degrees per millisecond of the opening turn
const INTRO = 4000 // it turns by itself only this long, then waits to be moved

// which way each face points, in the same order as FACES, and where the light comes from
const NORMALS = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, -1, 0], [0, 1, 0]]
const LIGHT = [-0.5, -0.7, 0.5]

// how brightly a face is lit (0.65 to 1.35) when the cube is turned by x and y degrees
function lit([nx, ny, nz], x, y) {
  const a = (y * Math.PI) / 180
  const b = (x * Math.PI) / 180
  const side = nx * Math.cos(a) + nz * Math.sin(a)
  const depth = nz * Math.cos(a) - nx * Math.sin(a)
  const up = ny * Math.cos(b) - depth * Math.sin(b)
  const front = ny * Math.sin(b) + depth * Math.cos(b)
  return 0.65 + 0.7 * Math.max(0, side * LIGHT[0] + up * LIGHT[1] + front * LIGHT[2])
}

// A cube that turns briefly when the page opens and can be dragged, flicked or turned with arrow keys.
export default function Cube() {
  const box = useRef(null)
  const state = useRef({ x: -22, y: 0, vx: 0, vy: IDLE, held: null })

  const draw = () => {
    const { x, y } = state.current
    if (!box.current) return
    box.current.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`
    Array.from(box.current.children).forEach((face, i) => { face.style.filter = `brightness(${lit(NORMALS[i], x, y)})` })
  }

  useEffect(() => {
    // with "reduce motion" on, the cube only moves when the person moves it
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let last = performance.now()
    const born = last
    let frame = requestAnimationFrame(function spin(now) {
      const s = state.current
      const passed = Math.min(50, now - last)
      last = now
      if (!s.held && !calm) {
        s.y += s.vy * passed
        s.x += s.vx * passed
        // a flick slows down; after the opening turn it comes to rest
        const ease = Math.exp(-passed / 700)
        const rest = now - born < INTRO ? IDLE : 0
        s.vy = rest + (s.vy - rest) * ease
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
      role="group"
      aria-label="3D cube. Drag it or use the arrow keys to turn it."
      title="Drag me"
      onPointerDown={grab}
      onPointerMove={move}
      onPointerUp={drop}
      onPointerCancel={drop}
      onKeyDown={keys}
    >
      {FACES.map((face) => <i key={face}>✓</i>)}
    </div>
  )
}
