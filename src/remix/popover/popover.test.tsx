import { describe, expect, it } from "bun:test"
import { renderToHtml } from "../../../test/render.ts"
import { blocksOn, markupOf, sharedProperties, stylesOf } from "../../../test/styles.ts"
import { popover, popoverSurfaceStyle } from "./popover.tsx"

const account = () => {
  const Account = popover("account-menu")

  return (
    <>
      <Account.Trigger>Account</Account.Trigger>
      <Account.Surface>Body</Account.Surface>
    </>
  )
}

/** The surface's own block, on an element of its own: closed, it renders nothing. */
const surface = () => <div mix={popoverSurfaceStyle}>Body</div>

describe("popover", () => {
  it("renders both halves as client entries keyed by the popover's name", async () => {
    const html = await renderToHtml(account())

    expect(html).toContain('"exportName":"PopoverTriggerEntry"')
    expect(html).toContain('"exportName":"PopoverSurfaceEntry"')
    expect(html.match(/"name":"account-menu"/g)).toHaveLength(2)
  })

  // ui-sdk-remix's content component renders the surface only while it is
  // open, which is what lets it move the surface into a sheet's viewport.
  it("renders the same on every server render: no request's root reaches the next", async () => {
    const Leak = popover("leak-check")

    const render = async () =>
      /<button[^>]*>/.exec(
        await renderToHtml(
          <>
            <Leak.Trigger>Go</Leak.Trigger>
            <Leak.Surface>Hi</Leak.Surface>
          </>,
        ),
      )?.[0]

    const first = await render()

    expect(await render()).toBe(first)
    expect(first).not.toContain("data-slot")
  })

  it("lines its surface up as asked along the trigger's edge", async () => {
    const Row = popover("row-actions", { align: "end" })
    const html = await renderToHtml(<Row.Surface>Hi</Row.Surface>)

    expect(html).toContain('"align":"end"')
  })

  it("renders no surface while closed", async () => {
    const markup = markupOf(await renderToHtml(account()))

    expect(markup).not.toContain('data-slot="popover-content"')
  })

  it("passes a trigger's button props through", async () => {
    const Menu = popover("account-menu")
    const markup = markupOf(
      await renderToHtml(
        <Menu.Trigger disabled tone="primary">
          Account
        </Menu.Trigger>,
      ),
    )

    expect(markup).toContain("disabled")
  })

  // Core keeps a closed popover in the page with `hidden`, which an
  // unconditional `display` would override.
  it("declares display only where the surface is not hidden", async () => {
    const block = blocksOn(await renderToHtml(surface()), "div")[0] ?? ""

    expect(block).toMatch(/&:not\(\[hidden\]\)\s*\{\s*display: grid/)
    expect(block.replace(/&:not\(\[hidden\]\)\s*\{[^}]*\}/, "")).not.toContain("display:")
  })

  it("enters and leaves on core's starting and ending styles, over tokens", async () => {
    const block = blocksOn(await renderToHtml(surface()), "div")[0] ?? ""

    expect(block).toContain("&[data-starting-style], &[data-ending-style]")
    expect(block).not.toMatch(/\d+m?s\b|cubic-bezier/)
  })

  it("takes a sheet's look where core presents it as one", async () => {
    expect(stylesOf(await renderToHtml(surface()))).toContain('&[data-presentation="sheet"]')
  })

  it("names a trigger that is an icon alone by its aria-label", async () => {
    const Named = popover("named-trigger")

    expect(await renderToHtml(<Named.Trigger aria-label="Row actions">⋯</Named.Trigger>)).toContain(
      'aria-label="Row actions"',
    )
  })

  it("lets one name be another kind on another page", async () => {
    // A facet named the same is a menu of choices on one page and a popover
    // round a form on the next: the name follows the page that draws it.
    const { menu } = await import("../menu/menu.tsx")
    const Shared = popover("shared-name")
    const Menu = menu("shared-name")

    await renderToHtml(<Shared.Trigger>Open</Shared.Trigger>)

    expect(await renderToHtml(<Menu.Trigger>Open</Menu.Trigger>)).toContain("Open")
  })

  it("keeps the surface's own block disjoint by property", async () => {
    const blocks = blocksOn(await renderToHtml(surface()), "div")

    expect(blocks).toHaveLength(1)
    expect(sharedProperties(blocks)).toEqual([])
  })
})
