/**
 * A one-shot timer, pure and DOM-free, for the runtime's timed reverts
 * (`--copy`'s confirmation). Returns a cancel function, so a retrigger
 * before the timer fires does not leave two racing each other.
 */
export function scheduleDismiss(ms: number, onFire: () => void): () => void {
  const id = setTimeout(onFire, ms)

  return () => clearTimeout(id)
}
