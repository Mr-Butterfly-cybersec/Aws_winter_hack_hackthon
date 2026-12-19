export function FloatingBubbles() {
  return (
    <div
      className="ambient-bubbles pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      <span className="bubble bubble-1" />
      <span className="bubble bubble-2" />
      <span className="bubble bubble-3" />
      <span className="bubble bubble-4" />
      <span className="bubble bubble-5" />
    </div>
  )
}
