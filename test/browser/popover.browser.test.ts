import { afterAll, expect, test } from "bun:test"
import { chromium } from "playwright"
import { createPlaygroundRouter } from "../../apps/playground/app/router.ts"
import { closeHarness, withPage } from "./harness.ts"

afterAll(closeHarness)

/**
 * Popover's behaviour is ui-sdk-remix's. This proves the wiring: the
 * trigger's client entry and the surface meet through the controller kept
 * for the popover's name, and the surface leaves the page when it closes.
 */
test("opens from its trigger and closes on Escape, giving focus back", async () => {
  await withPage(async (page, baseUrl) => {
    const errors: string[] = []

    page.on("pageerror", (error) => errors.push(error.message))
    await page.goto(`${baseUrl}/c/popover`)
    await page.waitForSelector('button[aria-haspopup="dialog"]')

    await page.getByRole("button", { name: "Account" }).click()
    await page.waitForSelector('[data-slot="popover-content"][data-open]')
    expect(
      await page.locator('[data-slot="popover-content"]').getAttribute("data-ui-overlay"),
    ).toBe("account-menu")

    await page.keyboard.press("Escape")
    await page.waitForFunction(
      () => document.querySelector('[data-slot="popover-content"]') === null,
    )
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("Account")
    expect(errors).toEqual([])
  })
})

/**
 * Core presents a `{ sheet: true }` overlay as a sheet on a small touch
 * screen, inside a viewport part its content component adds. The content
 * must not be moved under that viewport after core binds it: done by hand,
 * that left a sheet open but `hidden`.
 */
test("becomes a sheet on a small touch screen", async () => {
  const router = createPlaygroundRouter()
  const server = Bun.serve({ port: 0, fetch: (request) => router.fetch(request) })
  const browser = await chromium.launch()

  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 760 },
      hasTouch: true,
      isMobile: true,
    })

    await page.goto(`http://localhost:${server.port}/c/menu`)
    await page.waitForSelector('button[aria-haspopup="menu"]')
    await page.getByRole("button", { name: "View" }).tap()
    await page.waitForSelector('[data-slot="menu-content"][data-presentation="sheet"][data-open]')

    expect(await page.locator('[data-slot="menu-viewport"]').count()).toBe(1)
    expect(await page.locator('[data-slot="menu-content"]').isVisible()).toBe(true)
  } finally {
    await browser.close()
    server.stop(true)
  }
})

/**
 * Behind a menu or popover sheet the page is dimmed by the `::backdrop` of
 * core's viewport, in the sheet's scrim token rather than core's own default.
 * A tap there closes the sheet and does not reach the page beneath.
 */
test("dims the page behind a sheet with the theme's scrim, and a tap there closes it", async () => {
  const router = createPlaygroundRouter()
  const server = Bun.serve({ port: 0, fetch: (request) => router.fetch(request) })
  const browser = await chromium.launch()

  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 760 },
      hasTouch: true,
      isMobile: true,
    })

    const url = `http://localhost:${server.port}/c/menu`

    await page.goto(url)
    await page.waitForSelector('button[aria-haspopup="menu"]')
    await page.getByRole("button", { name: "View" }).tap()
    await page.waitForSelector('[data-slot="menu-content"][data-presentation="sheet"][data-open]')

    const { backdrop, scrim } = await page.evaluate(() => {
      const probe = document.createElement("div")

      probe.style.color = "var(--scrim)"
      document.body.append(probe)

      const viewport = document.querySelector('[data-slot="menu-viewport"]') as Element
      const colours = {
        backdrop: getComputedStyle(viewport, "::backdrop").backgroundColor,
        scrim: getComputedStyle(probe).color,
      }

      probe.remove()

      return colours
    })

    expect(backdrop).toBe(scrim)

    await page.touchscreen.tap(200, 200)
    await page.waitForSelector('[data-slot="menu-content"][data-open]', { state: "detached" })
    expect(page.url()).toBe(url)
  } finally {
    await browser.close()
    server.stop(true)
  }
})
