import confetti from 'canvas-confetti'

const gold = ['#f5dc8a', '#e9c45a', '#d4a937', '#ffffff', '#b08a24']

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Lluvia de confeti dorado desde los dos lados durante ~2 segundos. */
export function celebrate(): void {
  if (reducedMotion()) return
  const end = Date.now() + 2000
  const frame = () => {
    void confetti({
      particleCount: 6,
      angle: 60,
      spread: 70,
      origin: { x: 0, y: 0.7 },
      colors: gold,
    })
    void confetti({
      particleCount: 6,
      angle: 120,
      spread: 70,
      origin: { x: 1, y: 0.7 },
      colors: gold,
    })
    if (Date.now() < end) requestAnimationFrame(frame)
  }
  void confetti({ particleCount: 140, spread: 100, origin: { y: 0.55 }, colors: gold })
  frame()
}

export function smallBurst(): void {
  if (reducedMotion()) return
  void confetti({ particleCount: 60, spread: 60, origin: { y: 0.6 }, colors: gold })
}
