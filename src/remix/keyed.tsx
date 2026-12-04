import type { Handle, RemixNode } from "remix/component"
import { css } from "./css.ts"

/** No box of its own: the wrapper carries a key and nothing a layout sees. */
const contentsStyle = css({ display: "contents" })

export interface KeyedProps {
  /** Unique among its siblings: the part and the overlay's name. */
  id: string
  children?: RemixNode | undefined
}

/**
 * Wraps a factory's client entry so a server redraw pairs it with itself.
 *
 * Remix redraws a page — a frame reload, an intercepted navigation — by
 * diffing the server's HTML into the live DOM. In that diff, repeated
 * boundaries of one client entry are paired in source order, since its
 * server markers carry no key; `key` on the entry does not reach it. The only
 * key the diff reads on a sibling is an element's `data-rmx-key`. So when a
 * redraw drops a dialog before an open one, the open entry would take its
 * neighbour's props and keep its own open state: Merge drawn as Abandon.
 *
 * A `span`, so a trigger may sit in phrasing content; `display: contents`,
 * so the wrapper adds no box.
 */
export function Keyed(handle: Handle<KeyedProps>) {
  return () => (
    <span data-rmx-key={handle.props.id} mix={contentsStyle}>
      {handle.props.children}
    </span>
  )
}
