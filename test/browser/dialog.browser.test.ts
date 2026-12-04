import { afterAll, expect, test } from "bun:test"
import type { Page } from "playwright"
import { closeHarness, withPage } from "./harness.ts"

afterAll(closeHarness)

/**
 * Dialog's behaviour is ui-sdk-remix's. This proves the wiring: the trigger
 * and the panel meet through the controller kept for the dialog's name, and
 * `Close` and `opener` reach it through the delegated listener, from markup
 * that crossed into a client entry's props on a server page.
 */
const panel = '[data-slot="dialog-content"]'

const closed = (page: Page) =>
  page.waitForFunction((selector) => document.querySelector(selector) === null, panel)

const focused = (page: Page) => page.evaluate(() => document.activeElement?.textContent ?? "")

test("opens from its trigger, and closes from Close and Escape, giving focus back", async () => {
  await withPage(async (page, baseUrl) => {
    const errors: string[] = []

    page.on("pageerror", (error) => errors.push(error.message))
    await page.goto(`${baseUrl}/c/dialog`)
    await page.waitForSelector('button[aria-haspopup="dialog"][data-slot="dialog-trigger"]')

    await page.getByRole("button", { name: "New task", exact: true }).click()
    await page.waitForSelector(`${panel}[data-open]`)
    expect(await page.getByRole("dialog", { name: "New task" }).count()).toBe(1)

    await page.getByRole("button", { name: "Cancel" }).click()
    await closed(page)
    expect(await focused(page)).toBe("New task")

    await page.getByRole("button", { name: "New task", exact: true }).click()
    await page.waitForSelector(`${panel}[data-open]`)
    await page.keyboard.press("Escape")
    await closed(page)
    expect(await focused(page)).toBe("New task")
    expect(errors).toEqual([])
  })
})

/**
 * A plain `inline-size` in `mix` loses to the panel's centring rule, so a
 * dialog's width is a token. The demo's form dialog sets it to 32rem through
 * `mix`, and the panel is that wide.
 */
test("takes its width from the inline-size token set through mix", async () => {
  await withPage(async (page, baseUrl) => {
    await page.goto(`${baseUrl}/c/dialog`)
    await page.waitForSelector('button[aria-haspopup="dialog"][data-slot="dialog-trigger"]')
    await page.getByRole("button", { name: "New task", exact: true }).click()
    await page.waitForSelector(`${panel}[data-open]`)

    const width = await page.evaluate(
      (selector) => (document.querySelector(selector) as HTMLElement).offsetWidth,
      panel,
    )

    const rem = await page.evaluate(() =>
      Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
    )

    expect(width).toBe(32 * rem)
  })
})

/**
 * Remix redraws a page by diffing the server's HTML into it, and pairs a
 * client entry's repeated boundaries in source order: `key` does not reach
 * that diff, only an element's `data-rmx-key` does. So when a redraw drops a
 * dialog before an open one, the open one must not take its neighbour's
 * props. The knob drops the first of three siblings while the second is open.
 */
test("keeps an open dialog its own when a redraw drops a sibling before it", async () => {
  await withPage(async (page, baseUrl) => {
    const errors: string[] = []

    page.on("pageerror", (error) => errors.push(error.message))
    await page.goto(`${baseUrl}/c/dialog`)
    await page.waitForSelector('[data-ui-opens], button[aria-haspopup="dialog"]')
    await page.waitForFunction(
      () => document.querySelectorAll('button[aria-haspopup="dialog"]').length >= 4,
    )
    await page.getByRole("button", { name: "Merge", exact: true }).click()
    await page.waitForSelector(`${panel}[data-open]`)
    expect(await page.getByRole("dialog", { name: "Merge" }).count()).toBe(1)

    // A link's navigation, as a page's own would be: Remix intercepts link
    // and form navigations, and redraws the page from the server's HTML.
    await page.evaluate(() => {
      const link = document.createElement("a")

      link.href = "/c/dialog?first=hidden"
      document.body.append(link)
      link.click()
    })
    await page.waitForFunction(() => document.body.textContent?.includes("first={hidden}"))

    expect(await page.getByRole("dialog", { name: "Abandon" }).count()).toBe(0)
    expect(await page.getByRole("dialog", { name: "Merge" }).count()).toBe(1)
    expect(errors).toEqual([])
  })
})

test("opens from an opener inside a popover's content", async () => {
  await withPage(async (page, baseUrl) => {
    const errors: string[] = []

    page.on("pageerror", (error) => errors.push(error.message))
    await page.goto(`${baseUrl}/c/dialog`)
    await page.waitForSelector('button[aria-haspopup="dialog"][data-slot="popover-trigger"]')

    await page.getByRole("button", { name: "More" }).click()
    await page.getByRole("button", { name: "New task…" }).click()
    await page.waitForSelector(`${panel}[data-open]`)
    expect(await page.getByRole("dialog", { name: "New task" }).count()).toBe(1)
    // The popover the opener sat in closes, rather than staying under the dialog.
    await page.waitForFunction(
      () => document.querySelector('[data-ui-overlay="dialog-demo-more"]') === null,
    )
    expect(errors).toEqual([])
  })
})

test("a trigger that is a GET form's submit opens the dialog, not the page", async () => {
  await withPage(async (page, baseUrl) => {
    await page.goto(`${baseUrl}/c/dialog`)
    await page.waitForSelector('button[aria-haspopup="dialog"][data-slot="dialog-trigger"]')

    const before = page.url()

    await page.getByRole("button", { name: "New task", exact: true }).click()
    await page.waitForSelector(`${panel}[data-open]`)
    expect(page.url()).toBe(before)
  })
})
