import { describe, expect, it } from "bun:test"
import { scheduleDismiss } from "./timer.ts"

describe("scheduleDismiss", () => {
  it("calls onFire after the given delay", async () => {
    let fired = false
    scheduleDismiss(5, () => {
      fired = true
    })
    expect(fired).toBe(false)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fired).toBe(true)
  })

  it("never fires once cancelled", async () => {
    let fired = false
    const cancel = scheduleDismiss(5, () => {
      fired = true
    })

    cancel()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fired).toBe(false)
  })
})
