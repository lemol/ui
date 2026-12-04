import { describe, expect, it } from "bun:test"
import { css } from "remix/component"
import { renderToHtml } from "../../../test/render.ts"
import { stylesOf } from "../../../test/styles.ts"
import { sheetLook } from "./sheet.ts"
import { sheetTokens } from "./tokens.ts"

/**
 * The look of an overlay ui-sdk-remix presents as a sheet. Core places it,
 * slides it and lets a swipe dismiss it, so the look positions and moves
 * nothing.
 */
describe("a sheet's look", () => {
  const look = async () => stylesOf(await renderToHtml(<div mix={css(sheetLook("var(--sp-4)"))} />))

  it("applies only where core presents the overlay as a sheet", async () => {
    expect(await look()).toMatch(/&\[data-presentation="sheet"\]\s*\{/)
  })

  it("spans the screen, clear of the home indicator, its top corners rounded", async () => {
    const styles = await look()

    expect(styles).toContain("inline-size: 100%")
    expect(styles).toContain("padding-block-end: calc(var(--sp-4) + env(safe-area-inset-bottom))")
    expect(styles).toContain("border-start-start-radius: var(--ui-sheet-radius)")
    expect(styles).toContain("border-end-end-radius: 0")
  })

  it("dims the page behind it with the sheet's scrim, through core's property", async () => {
    expect(await look()).toContain("--sheet-backdrop: var(--ui-sheet-backdrop-bg)")
  })

  it("reads every token it declares, and declares every one it reads", async () => {
    const read = new Set(
      [...(await look()).matchAll(/var\(--(ui-sheet-[\w-]+)\)/g)].map((m) => m[1]),
    )

    expect([...read].sort()).toEqual(Object.keys(sheetTokens).sort())
  })

  it("leaves placement and motion to core", async () => {
    const styles = await look()

    for (const property of ["position", "inset", "translate", "transition"]) {
      expect(styles).not.toMatch(new RegExp(`^\\s*${property}[\\w-]*:`, "m"))
    }
  })
})
