import { describe, expect, it } from "bun:test"
import { renderToHtml } from "../../../test/render.ts"
import { blocksOn, markupOf, stylesOf, valuesOf } from "../../../test/styles.ts"
import { FacetFilterDemo } from "./facet-filter.demo.tsx"
import { FacetChoices, FacetFilter, type FacetOption, facetSurfaceStyle } from "./facet-filter.tsx"
import { facetTokens } from "./tokens.ts"

const options: ReadonlyArray<FacetOption> = [
  { value: "open", label: "Open", href: "/tasks", selected: true, count: 48 },
  { value: "done", label: "Done", href: "/tasks?status=done", count: 312 },
]

/** Structural keywords and the transition grammar the surface shares with Popover. */
const keywords = new Set([
  "inline-flex",
  "inline-grid",
  "flex",
  "grid",
  "center",
  "stretch",
  "dashed",
  "solid",
  "none",
  "inherit",
  "nowrap",
  "pointer",
  "0",
  "1",
  "auto",
  "tabular-nums",
  "background, border-color",
  // The sheet's geometry on a narrow screen (`sheet.ts`): placement, not a look.
  "fixed",
  "auto 0",
  "100%",
  "contain",
  "0 100%",
  // The keyed wrapper around the entry (`keyed.tsx`): no box of its own.
  "contents",
])

/**
 * The values that are neither a keyword nor built from this component's own
 * tokens. A transition shorthand is reduced to its token-free words and those
 * must be its property names and `allow-discrete`.
 */
const offendersIn = (styles: string): string[] =>
  valuesOf(styles).filter((value) => {
    if (keywords.has(value) || value.startsWith("--ui-facet-anchor-")) return false

    const names = [...value.matchAll(/var\(--([\w-]+)\)/g)].map((match) => match[1] ?? "")

    if (names.length === 0) return true

    if (!names.every((name) => name.startsWith("ui-facet-") || name.startsWith("ui-sheet-"))) {
      return true
    }

    const rest = value
      .replace(/var\(--[\w-]+\)/g, "")
      .replace(/env\(safe-area-inset-(?:top|bottom)\)|dvh/g, "")
      .replace(/\b(opacity|translate|overlay|display|allow-discrete|calc)\b/g, "")
      .replace(/[()+\-*/\s,01]/g, "")

    return rest !== ""
  })

/** The list as it renders once open: its shell and what it holds. */
const openList = (over: { clear?: string; options?: ReadonlyArray<FacetOption> } = {}) => (
  <div mix={facetSurfaceStyle}>
    <FacetChoices clear={over.clear} options={over.options ?? options} />
  </div>
)

/** The props each client entry on the page crosses to the browser with. */
const entryProps = (html: string): Array<Record<string, unknown>> => {
  const data = /<script type="application\/json" id="rmx-data">(.*?)<\/script>/s.exec(html)?.[1]
  const entries =
    (JSON.parse(data ?? "{}") as { h?: Record<string, { props: Record<string, unknown> }> }).h ?? {}

  return Object.values(entries).map((entry) => entry.props)
}

/** Every look the facet has: its trigger on the page, and its list once open. */
const everything = () => (
  <>
    <FacetFilter clear="/" label="Status" name="s" options={options} />
    {openList({ clear: "/" })}
  </>
)

describe("FacetFilter", () => {
  it("is one client entry, trigger and list together, keyed by its name", async () => {
    const html = await renderToHtml(<FacetFilter label="Status" name="status" options={options} />)

    expect([...html.matchAll(/<!-- rmx:h:/g)]).toHaveLength(1)
    expect(entryProps(html)[0]).toMatchObject({ name: "status", label: "Status" })
    expect(html).toContain('data-facet="status"')
  })

  it("draws no list until it opens, and no native popover wiring", async () => {
    const html = markupOf(
      await renderToHtml(<FacetFilter label="Status" name="status" options={options} />),
    )

    expect(html).not.toContain("data-ui-overlay")
    expect(html).not.toMatch(/popover=|commandfor=|anchor-name/)
  })

  it("offers each value as a link, the chosen one ticked", async () => {
    const html = await renderToHtml(openList())

    expect(html).toMatch(/<a href="\/tasks"[^>]*><span data-checked=""[^>]*><svg/)
    expect(html).toMatch(/<a href="\/tasks\?status=done"[^>]*><span class/)
    expect(html).toContain(">312<")
  })

  it("shows the chosen value on the trigger and marks it active", async () => {
    const chosen = await renderToHtml(<FacetFilter label="Status" name="s" options={options} />)
    const none = await renderToHtml(
      <FacetFilter
        label="Status"
        name="s"
        options={options.map((option) => ({ ...option, selected: false }))}
      />,
    )

    expect(markupOf(chosen)).toContain("data-facet-active")
    expect(chosen).toMatch(/<span[^>]*>Open<\/span><\/button>/)
    expect(markupOf(none)).not.toContain("data-facet-active")
  })

  it("offers a way back only once something is chosen", async () => {
    const html = await renderToHtml(openList({ clear: "/tasks?all" }))

    expect(html).toContain('href="/tasks?all"')
    expect(html).toContain("Clear filter")
    expect(await renderToHtml(openList())).not.toContain("Clear filter")
  })

  it("draws the rule above the way back across the list", async () => {
    // An <hr> keeps the user agent's auto inline margins, and as an item of
    // the list's grid that leaves it zero wide: no rule at all.
    const rule = blocksOn(await renderToHtml(openList({ clear: "/tasks?all" })), "hr")

    expect(rule).toHaveLength(1)
    expect(rule[0]).toContain("margin-inline: 0;")
  })

  it("takes a form of its own in place of options, opening a dialog", async () => {
    const html = await renderToHtml(
      <FacetFilter label="Tag" name="tag" value="bug">
        <form method="get">
          <input name="tag" />
        </form>
      </FacetFilter>,
    )

    expect(markupOf(html)).toContain("data-facet-active")
    // A form, not a menu: the trigger says what it opens.
    expect(html).toContain('aria-haspopup="dialog"')
    expect(JSON.stringify(entryProps(html)[0]?.children)).toContain('"name":"tag"')
    expect(
      await renderToHtml(
        <FacetChoices>
          <input name="tag" />
        </FacetChoices>,
      ),
    ).toContain('<input name="tag"')
  })

  it("reads only its own tokens and structural keywords", async () => {
    expect(offendersIn(stylesOf(await renderToHtml(everything())))).toEqual([])
  })

  it("reads every token it declares", async () => {
    const styles = stylesOf(await renderToHtml(everything()))

    const read = new Set([...styles.matchAll(/var\(--(ui-facet-[\w-]+)\)/g)].map((m) => m[1]))

    expect([...read].sort()).toEqual(Object.keys(facetTokens).sort())
  })

  it("has a demo that renders", async () => {
    expect(await renderToHtml(<FacetFilterDemo />)).toContain("data-facet")
  })
})
