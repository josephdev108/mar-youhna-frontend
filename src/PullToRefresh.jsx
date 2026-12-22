import { useEffect, useState } from 'react'

// Installed web apps have no browser reload button, and iOS gives them no pull to
// refresh, so the gesture is provided here. In a normal tab the browser has its own.
const installed = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches

const TRIGGER = 80

// Only a pull that starts with everything scrolled to the top, outside any overlay.
function canPull(target) {
  for (let el = target; el && el !== document.body; el = el.parentElement) {
    if (el.scrollTop > 0 || getComputedStyle(el).position === 'fixed') return false
  }
  return window.scrollY <= 0
}

export default function PullToRefresh() {
  const [distance, setDistance] = useState(0)
  const [reloading, setReloading] = useState(false)

  useEffect(() => {
    if (!installed()) return undefined
    document.documentElement.classList.add('installed-app')
    let start = null
    let pulled = 0

    const reset = () => { start = null; pulled = 0; setDistance(0) }
    const onStart = (e) => {
      start = e.touches.length === 1 && canPull(e.target) ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
    }
    const onMove = (e) => {
      if (!start) return
      const dx = e.touches[0].clientX - start.x
      const dy = e.touches[0].clientY - start.y
      // Sideways swipes (tables) and upward scrolls are not a pull.
      if (e.touches.length > 1 || dy <= 0 || Math.abs(dx) > dy) return reset()
      pulled = Math.min(dy * 0.5, TRIGGER * 1.4)
      setDistance(pulled)
    }
    const onEnd = () => {
      if (pulled >= TRIGGER) {
        setReloading(true)
        window.location.reload()
        return
      }
      reset()
    }

    const options = { passive: true }
    document.addEventListener('touchstart', onStart, options)
    document.addEventListener('touchmove', onMove, options)
    document.addEventListener('touchend', onEnd, options)
    document.addEventListener('touchcancel', reset, options)
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', reset)
    }
  }, [])

  if (!distance && !reloading) return null

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center" style={{ transform: `translateY(${(reloading ? TRIGGER : distance) - 20}px)` }}>
      <div className={`flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-lg ${reloading || distance >= TRIGGER ? 'text-church-800' : 'text-slate-400'}`}>
        <div
          className={`h-5 w-5 rounded-full border-2 border-current border-t-transparent ${reloading ? 'animate-spin' : ''}`}
          style={reloading ? undefined : { transform: `rotate(${distance * 4}deg)` }}
        />
      </div>
    </div>
  )
}
