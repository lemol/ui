import { describe, expect, it } from "bun:test"
import { css } from "remix/component"
import { renderToHtml } from "../../../test/render.ts"
import { stylesOf } from "../../../test/styles.ts"
import { sheetBreakpoint, sheetLook, sheetMedia, sheetRules } from "./sheet.ts"
import { sheetTokens } from "./tokens.ts"

const rendered = async (open: string) =>
  stylesOf(await renderToHtml(<div mix={css({ [sheetMedia]: sheetRules(open, "var(--sp-4)") })} />))

describe("the sheet", () => {
  it("applies under its breakpoint only", () => {
    expect(sheetMedia).toBe(`@media (width < ${sheetBreakpoint})`)
  })

  it("docks to the bottom edge at the screen's width, clear of the home indicator", async () => {
    const styles = await rendered("&[open]")

    expect(styles).toContain("position: fixed")
    expect(styles).toContain("inset-block: auto 0")
    expect(styles).toContain("inline-size: 100%")
    expect(styles).toContain("padding-block-end: calc(var(--sp-4) + env(safe-area-inset-bottom))")
    expect(styles).toContain(
      "max-block-size: calc(100dvh - var(--ui-sheet-inset) - env(safe-area-inset-top))",
    )
  })

  it("slides its own height in from below, open state and entry both", async () => {
    const styles = await rendered("&:popover-open")

    expect(styles).toContain("translate: 0 100%")
    expect(styles).toMatch(/&:popover-open\s*\{\s*translate: 0;/)
    expect(styles).toMatch(/@starting-style[\s\S]*&:popover-open\s*\{\s*translate: 0 100%;/)
  })

  it("reads every token it declares, and declares every one it reads", async () => {
    const styles = await rendered("&[open]")
    const read = new Set([...styles.matchAll(/var\(--(ui-sheet-[\w-]+)\)/g)].map((m) => m[1]))

    expect([...read].sort()).toEqual(Object.keys(sheetTokens).sort())
  })
})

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

  it("leaves placement and motion to core", async () => {
    const styles = await look()

    for (const property of ["position", "inset", "translate", "transition"]) {
      expect(styles).not.toMatch(new RegExp(`^\\s*${property}[\\w-]*:`, "m"))
    }
  })
})
