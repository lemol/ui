import { afterAll, expect, test } from "bun:test"
import type { Page } from "playwright"
import { closeHarness, withPage } from "./harness.ts"

afterAll(closeHarness)

/**
 * CommandPalette's behaviour is ui-sdk-remix's `command`. This proves the
 * wiring inside a dialog rendered from client code: typing filters, keywords
 * match, and Enter follows the highlighted item's link.
 */
const visibleItems = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-slot="command-item"]')]
      .filter((item) => (item as HTMLElement).offsetParent !== null)
      .map((item) => item.textContent),
  )

const openPalette = async (page: Page, baseUrl: string) => {
  await page.goto(`${baseUrl}/c/commandPalette`)
  await page.waitForSelector('button[aria-haspopup="dialog"]')
  await page.getByRole("button", { name: "Open command palette" }).click()
  await page.waitForSelector('[data-slot="command-input"]')
}

test("typing filters the list, by label and by keyword", async () => {
  await withPage(async (page, baseUrl) => {
    const errors: string[] = []

    page.on("pageerror", (error) => errors.push(error.message))
    await openPalette(page, baseUrl)
    expect(await visibleItems(page)).toEqual(["New task", "New project", "Settings", "Sign out"])

    await page.locator('[data-slot="command-input"]').fill("new")
    await page.waitForFunction(
      () => document.querySelectorAll('[data-slot="command-item"]:not([hidden])').length === 2,
    )
    expect(await visibleItems(page)).toEqual(["New task", "New project"])

    await page.locator('[data-slot="command-input"]').fill("preferences")
    await page.waitForFunction(
      () => document.querySelectorAll('[data-slot="command-item"]:not([hidden])').length === 1,
    )
    expect(await visibleItems(page)).toEqual(["Settings"])
    expect(errors).toEqual([])
  })
})

test("Enter follows the highlighted item's link", async () => {
  await withPage(async (page, baseUrl) => {
    await openPalette(page, baseUrl)
    await page.locator('[data-slot="command-input"]').fill("sign")
    await page.keyboard.press("Enter")
    await page.waitForFunction(() => location.hash === "#sign-out")
    expect(new URL(page.url()).hash).toBe("#sign-out")
  })
})
