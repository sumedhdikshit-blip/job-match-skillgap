// Leans a card towards the pointer, for a 3D feel. Mouse only, and off when the
// system asks for less motion.
const MAX = 14 // degrees

export function startTilt() {
  if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return () => {}
  let card = null
  const rest = () => {
    card?.style.removeProperty('--rx')
    card?.style.removeProperty('--ry')
    card = null
  }
  const move = (e) => {
    const next = e.target.closest?.('.tilt')
    if (next !== card) rest()
    if (!next) return
    card = next
    const box = card.getBoundingClientRect()
    card.style.setProperty('--ry', `${((e.clientX - box.left) / box.width - 0.5) * MAX}deg`)
    card.style.setProperty('--rx', `${(0.5 - (e.clientY - box.top) / box.height) * MAX}deg`)
  }
  document.addEventListener('pointermove', move)
  document.documentElement.addEventListener('pointerleave', rest)
  return () => {
    document.removeEventListener('pointermove', move)
    document.documentElement.removeEventListener('pointerleave', rest)
  }
}
