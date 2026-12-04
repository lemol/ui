import { describe, expect, it } from "bun:test"
import { renderToHtml } from "../../test/render.ts"
import { overlay } from "./dialog/overlay.tsx"
import { FacetFilter } from "./facet-filter/facet-filter.tsx"
import { Keyed } from "./keyed.tsx"
import { menu } from "./menu/menu.tsx"
import { popover } from "./popover/popover.tsx"

/**
 * A server redraw pairs a client entry's repeated boundaries in source order
 * unless an element around each carries `data-rmx-key`. Every factory's
 * entry is wrapped in one, keyed by its part and its name.
 */
describe("Keyed", () => {
  it("wraps its children in a span keyed for Remix's diff, with no box of its own", async () => {
    const html = await renderToHtml(<Keyed id="ui-dialog:merge">x</Keyed>)

    expect(html).toMatch(/<span[^>]*data-rmx-key="ui-dialog:merge"[^>]*>x<\/span>/)
    expect(html).toContain("display: contents")
  })

  it("keys each factory's entries by part and name", async () => {
    const Merge = overlay("merge")
    const More = popover("more")
    const Actions = menu("actions")
    const html = await renderToHtml(
      <>
        <Merge.Trigger>Merge</Merge.Trigger>
        <Merge.Dialog title="Merge">Body</Merge.Dialog>
        <More.Trigger>More</More.Trigger>
        <More.Surface>Rows</More.Surface>
        <Actions.Trigger>Actions</Actions.Trigger>
        <Actions.List>Rows</Actions.List>
        <FacetFilter label="Status" name="status" options={[]} />
      </>,
    )

    const keys = [...html.matchAll(/data-rmx-key="([^"]+)"/g)].map((match) => match[1])

    expect(keys).toEqual([
      "ui-dialog-trigger:merge",
      "ui-dialog:merge",
      "ui-popover-trigger:more",
      "ui-popover:more",
      "ui-menu-trigger:actions",
      "ui-menu:actions",
      "ui-facet:status",
    ])
  })
})
