import { describe, expect, it } from "bun:test"
import { renderToHtml } from "../../../test/render.ts"
import { markupOf } from "../../../test/styles.ts"
import { DialogDemo } from "./dialog.demo.tsx"
import { overlay } from "./overlay.tsx"

describe("overlay", () => {
  it("joins a trigger and a dialog by one name, written once", async () => {
    const NewTask = overlay("new-task")
    const html = await renderToHtml(
      <>
        <NewTask.Trigger>New task</NewTask.Trigger>
        <NewTask.Dialog title="New task">Body</NewTask.Dialog>
      </>,
    )

    expect(html.match(/"name":"new-task"/g)).toHaveLength(2)
  })

  // Close sits inside a dialog's content, which crosses to the browser
  // serialised on a server page: an attribute survives that, a mixin does not.
  it("gives Close an attribute, not a mixin, so it survives a server page", async () => {
    const NewTask = overlay("new-task")
    const markup = markupOf(await renderToHtml(<NewTask.Close tone="ghost">Cancel</NewTask.Close>))

    expect(markup).toMatch(/<button[^>]*data-ui-closes=""/)
  })

  it("offers an opener any button can carry", async () => {
    const Edit = overlay("edit-task")

    expect(Edit.opener).toEqual({ "data-ui-opens": "edit-task", "aria-haspopup": "dialog" })

    const markup = markupOf(await renderToHtml(<button {...Edit.opener}>Edit</button>))

    expect(markup).toContain('data-ui-opens="edit-task"')
  })

  it("passes a trigger's button props through", async () => {
    const NewTask = overlay("new-task")
    const html = await renderToHtml(
      <NewTask.Trigger disabled tone="primary">
        New task
      </NewTask.Trigger>,
    )

    expect(markupOf(html)).toContain("disabled")
  })

  it("opens as the page hydrates when asked, for a refused form's errors", async () => {
    const Refused = overlay("refused")
    const html = await renderToHtml(
      <Refused.Dialog defaultOpen title="Try again">
        <p>That name is taken.</p>
      </Refused.Dialog>,
    )

    expect(html).toContain('"defaultOpen":true')
  })

  it("offers the calls that reach an overlay by name, from its own subpath", async () => {
    const subpath = await import("./overlay.tsx")

    for (const call of [
      "openOverlay",
      "closeOverlay",
      "closeOverlayOf",
      "closeSheets",
      "anyOverlayOpen",
      "hasOverlay",
    ]) {
      expect(typeof (subpath as Record<string, unknown>)[call]).toBe("function")
    }
  })

  it("keeps two dialogs apart", async () => {
    const First = overlay("first")
    const Second = overlay("second")
    const html = await renderToHtml(
      <>
        <First.Trigger>One</First.Trigger>
        <First.Dialog title="One">Body one</First.Dialog>
        <Second.Trigger>Two</Second.Trigger>
        <Second.Dialog title="Two">Body two</Second.Dialog>
      </>,
    )

    expect(html.match(/"name":"first"/g)).toHaveLength(2)
    expect(html.match(/"name":"second"/g)).toHaveLength(2)
  })
})

describe("DialogDemo", () => {
  it("shows a trigger and a dialog holding a form that cancels", async () => {
    const html = await renderToHtml(<DialogDemo />)

    expect(html).toContain('"exportName":"DialogTriggerEntry"')
    expect(html).toContain('"exportName":"DialogEntry"')
    expect(html).toContain("data-ui-closes")
  })
})
