import { describe, expect, it } from "bun:test"
import { renderToHtml } from "../../../test/render.ts"
import { blocksOn, markupOf, stylesOf } from "../../../test/styles.ts"
import { CommandPalette } from "./command-palette.tsx"
import { commandPaletteTokens } from "./tokens.ts"

const items = [
  { value: "new-task", label: "New task", href: "#new-task" },
  { value: "settings", label: "Settings", href: "#settings", keywords: ["preferences"] },
]

const palette = () => <CommandPalette items={items} label="Commands" />

describe("CommandPalette", () => {
  it("renders as a client entry carrying its items as data", async () => {
    const html = await renderToHtml(palette())

    expect(html).toContain('"exportName":"CommandPalette"')
    expect(html).toContain('"keywords":["preferences"]')
  })

  it("renders a labelled field and every item as a link", async () => {
    const markup = markupOf(await renderToHtml(palette()))

    expect(markup).toContain('aria-label="Commands"')
    expect(markup).toMatch(/<input[^>]*placeholder="Type a command…"/)
    expect(markup).toMatch(/<a[^>]*href="#new-task"[^>]*>New task<\/a>/)
    expect(markup).toMatch(/<a[^>]*href="#settings"[^>]*>Settings<\/a>/)
  })

  it("lights the highlighted row from core's data-highlighted", async () => {
    const block = blocksOn(await renderToHtml(palette()), "a")[0] ?? ""

    expect(block).toContain("&[data-highlighted]")
    expect(block).toContain("var(--ui-palette-item-bg-hover)")
  })

  it("reads every token it declares, and declares every one it reads", async () => {
    const read = new Set(
      [...stylesOf(await renderToHtml(palette())).matchAll(/var\(--(ui-palette-[\w-]+)\)/g)].map(
        (match) => match[1] ?? "",
      ),
    )

    expect([...read].sort()).toEqual(Object.keys(commandPaletteTokens).sort())
  })
})
