import { describe, expect, it } from "bun:test"
import { clientEntry, type Handle, type RemixNode } from "remix/component"
import { renderToHtml } from "../../test/render.ts"
import { flattening } from "./flattening.ts"

const seen: boolean[] = []

function Probe(handle: Handle) {
  return () => {
    seen.push(flattening(handle))

    return <i>probe</i>
  }
}

const Outer = clientEntry(
  import.meta.url,
  function Outer(handle: Handle<{ children?: RemixNode }>) {
    return () => <div>{handle.props.children}</div>
  },
)

describe("flattening", () => {
  it("is true only while Remix renders a component down for an entry's props", async () => {
    seen.length = 0
    await renderToHtml(
      <Outer>
        <Probe />
      </Outer>,
    )

    // Once for the page, once for the entry's serialised props.
    expect(seen.sort()).toEqual([false, true])
  })
})
