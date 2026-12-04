import { describe, expect, it } from "bun:test"
import { renderToHtml } from "../../../test/render.ts"
import { markupOf, stylesOf } from "../../../test/styles.ts"
import { ToastCard, Toaster, ToastTrigger, toastLooks } from "./toaster.tsx"
import { toastTokens } from "./tokens.ts"

/** The props each client entry on the page crosses to the browser with. */
const entryProps = (html: string): Array<Record<string, unknown>> => {
  const data = /<script type="application\/json" id="rmx-data">(.*?)<\/script>/s.exec(html)?.[1]
  const entries =
    (JSON.parse(data ?? "{}") as { h?: Record<string, { props: Record<string, unknown> }> }).h ?? {}

  return Object.values(entries).map((entry) => entry.props)
}

/** Every look a toast has: the region and list, and a card of each tone. */
const everything = () => (
  <section mix={toastLooks.region}>
    <ol mix={toastLooks.list}>
      {(["default", "success", "warning", "error", "info"] as const).map((type) => (
        <ToastCard description="All of it." key={type} title="Saved." type={type} />
      ))}
    </ol>
  </section>
)

describe("Toaster", () => {
  it("is a client entry holding the page's region, empty until a toast shows", async () => {
    const html = await renderToHtml(<Toaster label="Notifications" />)

    expect(html).toContain('"exportName":"Toaster"')
    expect(entryProps(html)).toEqual([{ label: "Notifications" }])
  })

  it("carries what a trigger shows to the browser as data", async () => {
    const html = await renderToHtml(
      <ToastTrigger toast={{ title: "Saved.", tone: "success", duration: 4000 }}>
        Save
      </ToastTrigger>,
    )

    expect(markupOf(html)).toMatch(/<button[^>]*>Save<\/button>/)
    expect(entryProps(html)[0]).toMatchObject({
      toast: { title: "Saved.", tone: "success", duration: 4000 },
    })
  })

  it("draws a toast's title, its description and a named dismiss button", async () => {
    const markup = markupOf(await renderToHtml(everything()))

    expect(markup).toContain("Saved.")
    expect(markup).toContain("All of it.")
    expect(markup).toContain('aria-label="Dismiss"')
  })

  it("gives every tone its own three tokens, keyed by core's type", async () => {
    const styles = stylesOf(await renderToHtml(everything()))

    for (const [type, tone] of [
      ["success", "success"],
      ["warning", "warning"],
      ["error", "danger"],
      ["info", "info"],
    ]) {
      expect(styles).toMatch(
        new RegExp(
          `&\\[data-type="${type}"\\]\\s*\\{[^}]*background: var\\(--ui-toast-${tone}-bg\\);[^}]*border-color: var\\(--ui-toast-${tone}-border\\);[^}]*color: var\\(--ui-toast-${tone}-ink\\);`,
        ),
      )
    }

    expect(styles).toContain("background: var(--ui-toast-neutral-bg)")
  })

  it("enters and leaves on core's starting and ending styles, in tokens", async () => {
    const styles = stylesOf(await renderToHtml(everything()))

    expect(styles).toMatch(/&\[data-starting-style\], &\[data-ending-style\]\s*\{/)
    expect(styles).toContain(
      "transition: opacity var(--ui-toast-transition-duration) var(--ui-toast-transition-easing)",
    )
  })

  it("reads every token it declares", async () => {
    const styles = stylesOf(await renderToHtml(everything()))
    const read = new Set([...styles.matchAll(/var\(--(ui-toast-[\w-]+)\)/g)].map((m) => m[1]))

    expect([...read].sort()).toEqual(Object.keys(toastTokens).sort())
  })
})
