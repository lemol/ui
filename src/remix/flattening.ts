import type { Handle } from "remix/component"

/**
 * Whether Remix is rendering this component down to markup for another
 * client entry's props, rather than rendering it for the page.
 *
 * A server-rendered entry's props are serialised, and any component element
 * in them is rendered synchronously to host markup with no context chain: a
 * part that reads its root's context finds none and throws. ui-sdk-remix's
 * parts do. In the case that matters — a surface rendered by client code,
 * say a dialog holding a command palette — the browser never uses those
 * flattened props: the parent entry hands its nested entry the real
 * elements. So a library entry that holds a context renders an inert
 * stand-in here instead of throwing.
 *
 * Remix marks such a component with the id `SERIALIZED`. That is an
 * internal detail, so `flattening.test.tsx` pins it: a Remix upgrade that
 * changes it fails there, not on a page.
 */
export const flattening = (handle: Handle<never> | Handle<object>): boolean =>
  (handle as { id?: unknown }).id === "SERIALIZED"
