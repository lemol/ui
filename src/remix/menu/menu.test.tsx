import { describe, expect, it } from "bun:test"
import { renderToHtml } from "../../../test/render.ts"
import { blocksOn, markupOf, sharedProperties, stylesOf, valuesOf } from "../../../test/styles.ts"
import { MenuItem, MenuSeparator, menu, menuSurfaceStyle } from "./menu.tsx"
import { menuTokens } from "./tokens.ts"

/** Structural keywords Menu's own blocks may carry instead of a token. */
const keywords = new Set([
  "grid",
  "flex",
  "center",
  "100%",
  "none",
  "transparent",
  "start",
  "inherit",
  "pointer",
  "not-allowed",
  "solid",
  "1px",
  "0",
])

const viewMenu = () => {
  const View = menu("view-menu")

  return (
    <>
      <View.Trigger>View</View.Trigger>
      <View.List>
        <MenuItem href="#a">A</MenuItem>
        <MenuSeparator />
        <MenuItem disabled>B</MenuItem>
      </View.List>
    </>
  )
}

/** The list's surface and rows as they render once open. */
const openList = () => (
  <div mix={menuSurfaceStyle}>
    <MenuItem href="#a">A</MenuItem>
    <MenuSeparator />
    <MenuItem disabled>B</MenuItem>
  </div>
)

/** The props each client entry on the page crosses to the browser with. */
const entryProps = (html: string): unknown[] => {
  const data = /<script type="application\/json" id="rmx-data">(.*?)<\/script>/s.exec(html)?.[1]
  const entries = (JSON.parse(data ?? "{}") as { h?: Record<string, { props: unknown }> }).h ?? {}

  return Object.values(entries).map((entry) => entry.props)
}

describe("menu", () => {
  it("renders its trigger and its list as two client entries", async () => {
    const html = await renderToHtml(viewMenu())

    expect([...html.matchAll(/<!-- rmx:h:/g)]).toHaveLength(2)
    expect(html).toContain('"exportName":"MenuTriggerEntry"')
    expect(html).toContain('"exportName":"MenuListEntry"')
  })

  // Both entries are keyed by the factory's name, which is how the two
  // halves find one controller in the browser.
  it("gives both entries the menu's name", async () => {
    const props = entryProps(await renderToHtml(viewMenu())) as { name?: string }[]

    expect(props.map((entry) => entry.name)).toEqual(["view-menu", "view-menu"])
  })

  // The browser throws on a serialised mixin that is not css(), so a row
  // that attached ui-sdk-remix's own mixin on the server would break the page.
  it("crosses to the browser with css() mixins only", async () => {
    const serialised = JSON.stringify(entryProps(await renderToHtml(viewMenu())))

    expect(serialised).toContain('"$rmxMixin":"css"')
    expect(serialised).not.toContain('"$rmxMixin":null')
  })

  // ui-sdk-remix's content component renders the list only while it is open,
  // which is what lets it move the list into a sheet's viewport. The rows
  // still reach the browser, in the list entry's props.
  it("renders no list while closed, and sends its rows with the list's entry", async () => {
    const html = await renderToHtml(viewMenu())

    expect(markupOf(html)).not.toContain('data-slot="menu-content"')
    expect(JSON.stringify(entryProps(html))).toContain('"data-ui-menu-item"')
  })

  it("renders a link item as an anchor and a bare item as a button, both role=menuitem", async () => {
    const markup = markupOf(
      await renderToHtml(
        <>
          <MenuItem href="#a">Link item</MenuItem>
          <MenuItem>Button item</MenuItem>
        </>,
      ),
    )

    expect(markup).toMatch(/<a [^>]*href="#a"/)
    expect(markup).toContain("<button")
    expect([...markup.matchAll(/role="menuitem"/g)]).toHaveLength(2)
    expect([...markup.matchAll(/data-ui-menu-item/g)]).toHaveLength(2)
  })

  // A menu's disabled rows stay focusable; a native `disabled` would also
  // survive hydration and keep core from focusing the row.
  it("disables an item with aria-disabled, never the native attribute", async () => {
    const markup = markupOf(await renderToHtml(<MenuItem disabled>Zoom in</MenuItem>))

    expect(markup).toContain('aria-disabled="true"')
    expect(markup).not.toMatch(/\sdisabled[\s>=]/)
  })

  it("renders a separator", async () => {
    // <hr>'s role is separator implicitly; an explicit one is redundant.
    const markup = markupOf(await renderToHtml(<MenuSeparator />))

    expect(markup).toContain("<hr")
  })

  // The trigger is a Button and reads --ui-btn-*, which Button's own test
  // covers, so this renders the list alone.
  it("reads only its own, the popover's and the sheet's tokens, and structural keywords", async () => {
    const html = await renderToHtml(openList())

    // What is left of a value once its tokens are taken out must be keywords,
    // the transitioned properties' names, or the arithmetic around a token.
    const literal = (value: string) =>
      value
        .replaceAll(/var\(--ui-(menu|popover|sheet)-[\w-]+\)/g, "")
        .replaceAll(/env\(safe-area-inset-\w+\)/g, "")
        .split(/[\s,()*]+/)
        .filter((word) => word !== "" && !keywords.has(word))
        .filter(
          (word) =>
            ![
              "calc",
              "-1",
              "+",
              "-",
              "1",
              "opacity",
              "translate",
              "auto",
              "contain",
              "100dvh",
            ].includes(word),
        )

    const offenders = valuesOf(stylesOf(html)).filter((value) => literal(value).length > 0)

    expect(offenders).toEqual([])
  })

  it("reads every token it declares, and declares every one it reads", async () => {
    const read = new Set(
      [...stylesOf(await renderToHtml(openList())).matchAll(/var\(--(ui-menu-[\w-]+)\)/g)].map(
        (match) => match[1] ?? "",
      ),
    )

    expect([...read].sort()).toEqual(Object.keys(menuTokens).sort())
  })

  it("keeps the item and separator blocks disjoint by property", async () => {
    const html = await renderToHtml(
      <>
        <MenuItem href="#a">A</MenuItem>
        <MenuSeparator />
      </>,
    )

    for (const tag of ["a", "hr"]) {
      const blocks = blocksOn(html, tag)

      expect(blocks.length).toBeGreaterThan(0)
      expect(sharedProperties(blocks)).toEqual([])
    }
  })
})
