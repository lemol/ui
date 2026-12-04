import { afterAll, expect, test } from "bun:test"
import type { Page } from "playwright"
import { closeHarness, withPage } from "./harness.ts"

afterAll(closeHarness)

/**
 * FacetFilter's behaviour is ui-sdk-remix's menu, or its popover round a
 * form. This proves the wiring: one entry drawing trigger and list, link rows
 * keeping their radio role and checked state, and Enter following a link.
 */

const focused = (page: Page) => page.evaluate(() => document.activeElement?.textContent ?? "")

const open = async (page: Page, baseUrl: string, facet: string) => {
  await page.goto(`${baseUrl}/c/facet-filter`)
  await page.waitForSelector(`button[data-facet="${facet}"][aria-haspopup]`)
  await page.locator(`button[data-facet="${facet}"]`).click()
}

test("opens its choices as a menu of radio links, walked by arrow", async () => {
  await withPage(async (page, baseUrl) => {
    const errors: string[] = []

    page.on("pageerror", (error) => errors.push(error.message))
    await open(page, baseUrl, "demo-facet-project")
    await page.waitForSelector('[data-ui-overlay="demo-facet-project"][data-open]')

    const rows = await page.evaluate(() =>
      [...document.querySelectorAll('[data-ui-overlay="demo-facet-project"] a')].map((row) => [
        row.getAttribute("role"),
        row.getAttribute("aria-checked"),
      ]),
    )

    expect(rows).toEqual([
      ["menuitemradio", "true"],
      ["menuitemradio", "false"],
      ["menuitem", null],
    ])

    await page.keyboard.press("ArrowDown")
    expect(await focused(page)).toContain("acme")
    await page.keyboard.press("ArrowDown")
    expect(await focused(page)).toContain("demo")

    await page.keyboard.press("Escape")
    await page.waitForFunction(
      () => document.querySelector('[data-ui-overlay="demo-facet-project"]') === null,
    )
    expect(await focused(page)).toContain("Project")
    expect(errors).toEqual([])
  })
})

test("offers the values as checks once more than one is chosen", async () => {
  await withPage(async (page, baseUrl) => {
    await open(page, baseUrl, "demo-facet-owner")
    await page.waitForSelector('[data-ui-overlay="demo-facet-owner"][data-open]')
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll('[data-ui-overlay="demo-facet-owner"] a')].map((row) => [
          row.getAttribute("role"),
          row.getAttribute("aria-checked"),
        ]),
      ),
    ).toEqual([
      ["menuitemcheckbox", "true"],
      ["menuitemcheckbox", "true"],
      ["menuitemcheckbox", "false"],
      ["menuitem", null],
    ])
  })
})

test("follows the choice Enter picks", async () => {
  await withPage(async (page, baseUrl) => {
    await open(page, baseUrl, "demo-facet-status")
    await page.waitForSelector('[data-ui-overlay="demo-facet-status"][data-open]')
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Enter")
    await page.waitForFunction(() => location.search === "?status=done")
    expect(new URL(page.url()).search).toBe("?status=done")
  })
})

test("holds a form of its own in a dialog named for the facet", async () => {
  await withPage(async (page, baseUrl) => {
    await open(page, baseUrl, "demo-facet-tag")
    await page.waitForSelector('[data-ui-overlay="demo-facet-tag"][data-open]')
    expect(
      await page.evaluate(() => {
        const surface = document.querySelector('[data-ui-overlay="demo-facet-tag"]')

        return [surface?.getAttribute("role"), surface?.getAttribute("aria-label")]
      }),
    ).toEqual(["dialog", "Tag"])
    expect(await page.locator('[data-ui-overlay="demo-facet-tag"] input[name="tag"]').count()).toBe(
      1,
    )
  })
})
