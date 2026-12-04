import { afterAll, expect, test } from "bun:test"
import type { Page } from "playwright"
import { closeHarness, withPage } from "./harness.ts"

afterAll(closeHarness)

/**
 * Menu's behaviour is ui-sdk-remix's, and ui-sdk-remix tests it. What this
 * proves is the wiring only this package has: two client entries that meet
 * through a controller, rows enhanced in the browser, and the whole chain —
 * the asset server, the import map, `run()` — on a real page.
 */

const focused = (page: Page) => page.evaluate(() => document.activeElement?.textContent ?? "")

/** Closed: ui-sdk-remix's content component takes the list out of the page. */
const listClosed = (page: Page) =>
  page.evaluate(() => document.querySelector('[data-slot="menu-content"]') === null)

/** Waits for the trigger's entry to hydrate: core writes `aria-haspopup`. */
const hydrated = (page: Page) => page.waitForSelector('button[aria-haspopup="menu"]')

test("opens from its trigger, walks its rows by arrow and letter, and closes on Escape", async () => {
  await withPage(async (page, baseUrl) => {
    const errors: string[] = []

    page.on("pageerror", (error) => errors.push(error.message))
    await page.goto(`${baseUrl}/c/menu`)
    await hydrated(page)
    expect(await listClosed(page)).toBe(true)

    await page.getByRole("button", { name: "View" }).click()
    await page.waitForSelector('[data-slot="menu-content"][data-open]')
    await page.keyboard.press("ArrowDown")
    expect(await focused(page)).toBe("Word wrap")

    // A disabled row is reachable, as a menu's are: it is aria-disabled.
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("ArrowDown")
    expect(await focused(page)).toBe("Zoom in")

    await page.keyboard.type("m")
    expect(await focused(page)).toBe("Minimap")

    await page.keyboard.press("Escape")
    await page.waitForFunction(() => document.querySelector('[data-slot="menu-content"]') === null)
    expect(await focused(page)).toBe("View")
    expect(errors).toEqual([])
  })
})

test("follows a link row chosen from the keyboard", async () => {
  await withPage(async (page, baseUrl) => {
    await page.goto(`${baseUrl}/c/menu`)
    await hydrated(page)

    await page.getByRole("button", { name: "View" }).focus()
    await page.keyboard.press("Enter")
    await page.waitForSelector('[data-slot="menu-content"][data-open]')
    await page.keyboard.type("m")
    await page.keyboard.press("Enter")

    await page.waitForURL(/#minimap$/)
    expect(await listClosed(page)).toBe(true)
  })
})
