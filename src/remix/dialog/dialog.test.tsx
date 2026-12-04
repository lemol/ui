import { describe, expect, it } from "bun:test"
import { renderToHtml } from "../../../test/render.ts"
import { blocksOn, markupOf, sharedProperties } from "../../../test/styles.ts"
import { dialogLooks } from "./dialog.tsx"
import { overlay } from "./overlay.tsx"
import { dialogTokens } from "./tokens.ts"

/**
 * Values a declaration may carry instead of a token. Structural only: no
 * colour, no space step, no duration, no weight.
 */
const keywords = new Set([
  "grid",
  "flex",
  "start",
  "space-between",
  "center",
  "solid",
  "none",
  "auto",
  "pointer",
  "100%",
  // The panel's text starts where the body's does: no wrapping rule, no
  // tracking, no case. Resets, not looks; the look is the type tokens.
  "normal",
  // The two ends of a fade. A token for "invisible" would be a token whose
  // only sane value is the one it has.
  "0",
  "1",
  // transitionProperty's value is a bare keyword list naming CSS properties,
  // not a themeable quantity — there is no token for "which properties
  // transition", only for how long and with what easing, which the close
  // button already reads from --ui-dialog-transition-duration/-easing.
  "background, color",
  // The sheet's geometry (`sheet.ts`): docked to the bottom edge, the
  // screen's width, sliding its own height. Placement, not a look.
  "fixed",
  "auto 0",
  "contain",
  "0 100%",
  // Centred where core presents a dialog, as the user agent centred a
  // native one.
  "fit-content",
])

/** The overlays' shared sheet tokens are as much the panel's as its own. */
const owned = (name: string): boolean =>
  name.startsWith("ui-dialog-") || name.startsWith("ui-sheet-")

/** Every var() a value names, so a calc() of two tokens reads as two. */
const referencesOf = (value: string): string[] =>
  [...value.matchAll(/var\(--([\w-]+)\)/g)].map((match) => match[1] ?? "")

/**
 * Offenders, with `transition` held out and asserted separately below. The
 * shorthand names properties and the `allow-discrete` keyword beside its
 * tokens, so a generic value check reads it as a literal — and the point of
 * checking it is the pair of declarations, not the vocabulary inside one.
 *
 * A calc() is decomposed rather than waved through, so
 * `calc(var(--ui-dialog-inset) + 4px)` is still an offender. What may be
 * left of one is `min`, `calc`, its operators, parentheses and commas, a
 * `100%` span, a `100dvh` viewport span, a `* 2` doubling, a `* -1`
 * negation, a bare zero, and the `env(safe-area-inset-top/bottom)` insets
 * the sheet adds at its head and foot. Any other digit or percent sign
 * survives the sieve and makes the value an offender.
 */
const offendersIn = (styles: string): string[] =>
  [...styles.matchAll(/([\w-]+)\s*:\s*([^;{}]+)[;}]/g)]
    .filter(([, property]) => property !== "transition" && property !== "transition-property")
    .map(([, , value]) => (value ?? "").trim())
    .filter((value) => {
      if (keywords.has(value)) return false

      const references = referencesOf(value)

      if (references.length === 0) return true

      if (!references.every(owned)) return true

      const rest = value
        .replace(/var\(--[\w-]+\)/g, "")
        .replace(
          /env\(safe-area-inset-(?:top|bottom)\)|\* -1\b|\* 2\b|(?<![\d.])100%|100dvh|\b0\b/g,
          "",
        )
        .replace(/min|calc|[()+\-*/\s,]/g, "")

      return rest !== ""
    })

/**
 * The panel's elements with their looks, as an open dialog renders them. A
 * closed dialog renders no panel, so a server render carries none of this.
 */
const open = () => (
  <>
    <div mix={dialogLooks.backdrop} />
    <section mix={dialogLooks.panel}>
      <header mix={dialogLooks.header}>
        <button mix={dialogLooks.close} type="button">
          <svg mix={dialogLooks.glyph} />
        </button>
      </header>
    </section>
  </>
)

const ownStyles = (html: string): string =>
  ["div", "section", "header", "button", "svg"].flatMap((tag) => blocksOn(html, tag)).join("\n")

const panelBlockOf = (html: string): string => blocksOn(html, "section")[0] ?? ""

describe("Dialog", () => {
  it("renders its trigger and its panel as client entries keyed by its name", async () => {
    const NewTask = overlay("new-task")
    const html = await renderToHtml(
      <>
        <NewTask.Trigger>New task</NewTask.Trigger>
        <NewTask.Dialog title="New task">Body</NewTask.Dialog>
      </>,
    )

    expect(html).toContain('"exportName":"DialogTriggerEntry"')
    expect(html).toContain('"exportName":"DialogEntry"')
    expect(html.match(/"name":"new-task"/g)).toHaveLength(2)
    expect(markupOf(html)).not.toContain('data-slot="dialog-content"')
  })

  it("reads only its own tokens and structural keywords", async () => {
    expect(offendersIn(ownStyles(await renderToHtml(open())))).toEqual([])
  })

  it("flags a stray literal inside a calc() and clears the panel's own values", () => {
    const declared = (value: string): string => `.x{width: ${value};}`

    expect(offendersIn(declared("calc(var(--ui-dialog-x) * 3)"))).toHaveLength(1)
    expect(offendersIn(declared("calc(var(--ui-dialog-x) + 4px)"))).toHaveLength(1)
    expect(
      offendersIn(
        declared("min(var(--ui-dialog-max-inline-size), calc(100% - var(--ui-dialog-inset) * 2))"),
      ),
    ).toEqual([])
    expect(offendersIn(declared("0 calc(var(--ui-dialog-enter-offset) * -1)"))).toEqual([])
  })

  it("reads every token it declares, and declares every one it reads", async () => {
    const read = new Set(
      [...ownStyles(await renderToHtml(open())).matchAll(/var\(--(ui-dialog-[\w-]+)\)/g)].map(
        (match) => match[1] ?? "",
      ),
    )

    expect([...read].sort()).toEqual(Object.keys(dialogTokens).sort())
  })

  it("enters and leaves on core's starting and ending styles, over tokens", async () => {
    const html = await renderToHtml(open())

    for (const block of [panelBlockOf(html), blocksOn(html, "div")[0] ?? ""]) {
      expect(block).toContain("&[data-starting-style], &[data-ending-style]")
      expect(block).not.toMatch(/\d+m?s\b|cubic-bezier/)
    }
  })

  it("centres itself as a dialog, and takes a sheet's look as a sheet", async () => {
    const block = panelBlockOf(await renderToHtml(open()))

    expect(block).toMatch(/&\[data-presentation="dialog"\]\s*\{[^}]*margin: auto/)
    expect(block).toContain('&[data-presentation="sheet"]')
  })

  it("tints the backdrop from its own token", async () => {
    const block = blocksOn(await renderToHtml(open()), "div")[0] ?? ""

    expect(block).toContain("background: var(--ui-dialog-backdrop-bg)")
  })

  it("gives the panel and the close button their own arms of the contract", async () => {
    // Set equality above proves every token is read somewhere, not that the
    // right element reads it.
    const html = await renderToHtml(open())
    const panelBlock = panelBlockOf(html)
    const closeBlock = blocksOn(html, "button")[0] ?? ""

    expect(panelBlock).toContain("background: var(--ui-dialog-bg)")
    expect(panelBlock).toContain("color: var(--ui-dialog-ink)")
    expect(panelBlock).not.toContain("--ui-dialog-close-")
    expect(closeBlock).toContain("background: var(--ui-dialog-close-bg)")
    expect(closeBlock).toContain("color: var(--ui-dialog-close-ink)")
    expect(closeBlock).not.toContain("--ui-dialog-bg")
  })

  it("sets its own text, whatever it is mounted in", async () => {
    // The top layer lifts the panel out of the page's boxes, not out of its
    // inheritance. Mounted in a menu item, a panel took the item's nowrap,
    // pointer and type, and no line of its form could wrap.
    const panelBlock = panelBlockOf(await renderToHtml(open()))

    for (const declaration of [
      "white-space: normal",
      "cursor: auto",
      "text-align: start",
      "font-family: var(--ui-dialog-font-family)",
      "font-size: var(--ui-dialog-font-size)",
      "font-weight: var(--ui-dialog-font-weight)",
      "font-style: normal",
      "line-height: var(--ui-dialog-line-height)",
      "letter-spacing: normal",
      "text-transform: none",
    ]) {
      expect(panelBlock).toContain(declaration)
    }
  })

  it("keeps each element's blocks disjoint by property", async () => {
    const html = await renderToHtml(open())

    for (const tag of ["div", "section", "header", "button", "svg"]) {
      const blocks = blocksOn(html, tag)

      expect({ tag, blocks: blocks.length }).toEqual({ tag, blocks: 1 })
      expect(sharedProperties(blocks)).toEqual([])
    }
  })
})
