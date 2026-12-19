import { useMemo } from 'react'

const FLAKE_COUNT = 150

interface FlakeSpec {
  id: number
  size: number
  topPx: number
  leftPct: number
  opacity: number
  blurPx: number
  durationSec: number
  delaySec: number
  rotX: number
  rotY: number
}

// Deterministic PRNG so flake positions stay stable across re-renders
function seededRandom(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export function SnowOverlay({ enabled }: { enabled: boolean }) {
  const flakes = useMemo<FlakeSpec[]>(() => {
    const rand = seededRandom(20261220)
    return Array.from({ length: FLAKE_COUNT }, (_, i) => {
      const size = 5 + Math.floor(rand() * 15) // 5..19px
      const durationSec = 15 + Math.floor(rand() * 45) // 15..59s
      return {
        id: i,
        size,
        topPx: -200 - Math.floor(rand() * 500),
        leftPct: Math.floor(rand() * 100),
        opacity: Number((0.5 + rand() * 0.5).toFixed(2)),
        blurPx: 1 + Math.floor(rand() * 3), // 1..3px soft blur
        durationSec,
        delaySec: -Math.floor(rand() * durationSec), // pre-fill viewport immediately
        rotX: 10 + Math.floor(rand() * 40),
        rotY: 10 + Math.floor(rand() * 40),
      }
    })
  }, [])

  if (!enabled) return null

  return (
    <div className="ash-snow" aria-hidden="true">
      {flakes.map((f) => (
        <span
          key={f.id}
          className="ash-flake"
          style={
            {
              width: `${f.size}px`,
              height: `${f.size}px`,
              top: `${f.topPx}px`,
              left: `${f.leftPct}%`,
              opacity: f.opacity,
              filter: `blur(${f.blurPx}px)`,
              animationDuration: `${f.durationSec}s`,
              animationDelay: `${f.delaySec}s`,
              '--flake-rx': `${f.rotX}deg`,
              '--flake-ry': `${f.rotY}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}
