import { afterAll, expect, test } from "bun:test"
import { closeHarness, withPage } from "./harness.ts"

afterAll(closeHarness)

/**
 * Toaster's behaviour is ui-sdk-remix's `toast`. This proves the wiring: a
 * trigger entry and the region entry meet through one module's queue, the
 * toast takes its tone as core's `data-type`, and it dismisses itself.
 */
test("a trigger shows its toast in the page's region, toned, and it can be dismissed", async () => {
  await withPage(async (page, baseUrl) => {
    const errors: string[] = []

    page.on("pageerror", (error) => errors.push(error.message))
    await page.goto(`${baseUrl}/c/toaster`)
    // The region is hidden while it holds nothing, so wait for it in the page.
    await page.waitForSelector('[data-slot="toast-region"]', { state: "attached" })
    await page.getByRole("button", { name: "Save" }).click()
    await page.waitForSelector('[data-slot="toast"][data-type="success"]')
    expect(await page.locator('[data-slot="toast"]').textContent()).toContain("Saved.")

    await page.getByRole("button", { name: "Dismiss" }).click()
    await page.waitForFunction(() => document.querySelector('[data-slot="toast"]') === null)
    expect(errors).toEqual([])
  })
})
