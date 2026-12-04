/**
 * The controllers that join a factory's halves — `menu()`, `popover()`,
 * `overlay()` — and the few calls that reach an overlay by its name or its
 * place in the page rather than through a trigger.
 *
 * A factory's trigger and surface can sit anywhere on a page, even in
 * separate client entries, so they share no component context. They meet
 * here instead: one ui-sdk-remix controller per name, kept in this module,
 * which a browser loads once however many entries import it. On a server
 * each call gets a fresh controller and nothing is kept: a surface's root
 * attaches itself to its controller as it renders, and a kept one would
 * carry one request's root into the next request's trigger.
 *
 * A name is the overlay's identity on the page, as an id is: two overlays
 * of different kinds under one name throw, rather than one silently driving
 * the other.
 */

/**
 * A prop as it crosses into a library entry, typed opaque so the entry's
 * serialisable-props check accepts it. On a server page a `css()` descriptor
 * serialises and anything else — another mixin, a function — arrives as a
 * stand-in or not at all; rendered by client code, the parent hands the real
 * value over. Each factory's wrapper casts to it, and its entry back.
 */
export type Crossing = { readonly crossing: true }

/** What every ui-sdk-remix popup controller offers. */
export interface OverlayController {
  isOpen: () => boolean
  open: () => Promise<unknown>
  close: () => boolean
  toggle: () => boolean
}

/** The attribute a surface carries with its overlay's name. */
export const overlayAttribute = "data-ui-overlay"

/** On any button: opens the overlay it names. `overlay()`'s `opener`. */
export const opensAttribute = "data-ui-opens"

/** On any button inside an overlay: closes it. `overlay()`'s `Close`. */
export const closesAttribute = "data-ui-closes"

const controllers = new Map<string, { kind: string; controller: OverlayController }>()

/** What each name is on a server, so a name asked to be two kinds still throws there. */
const serverKinds = new Map<string, string>()

const onServer = typeof document === "undefined"

/**
 * The controller for the overlay named `name`: in the browser the one kept
 * for it, created on first use; on a server a fresh one per call.
 */
export const controllerFor = <Controller extends OverlayController>(
  kind: string,
  name: string,
  create: () => Controller,
): Controller => {
  if (onServer) {
    const known = serverKinds.get(name) ?? kind

    if (known !== kind) {
      throw new Error(`"${name}" already names a ${known}; it cannot also name a ${kind}.`)
    }

    serverKinds.set(name, kind)

    return create()
  }

  const existing = controllers.get(name)

  if (existing === undefined) {
    const controller = create()

    controllers.set(name, { kind, controller })

    return controller
  }

  if (existing.kind !== kind) {
    throw new Error(`"${name}" already names a ${existing.kind}; it cannot also name a ${kind}.`)
  }

  return existing.controller as Controller
}

/**
 * Whether the page has drawn the overlay named `name`, open or closed: what
 * a keyboard shortcut asks before it offers to open one.
 */
export const hasOverlay = (name: string): boolean => controllers.has(name)

/** Opens the overlay named `name`. False when the page has not drawn it. */
export const openOverlay = (name: string): boolean => {
  const entry = controllers.get(name)

  if (entry === undefined) return false

  void entry.controller.open()

  return true
}

/** Closes the overlay named `name`. False when it was not open. */
export const closeOverlay = (name: string): boolean =>
  controllers.get(name)?.controller.close() ?? false

/**
 * Closes the overlay `element` sits in — a form's dialog once it has
 * submitted, say. False when it sits in none, or that one was not open.
 */
export const closeOverlayOf = (element: Element): boolean => {
  const name = element.closest(`[${overlayAttribute}]`)?.getAttribute(overlayAttribute)

  return name === null || name === undefined ? false : closeOverlay(name)
}

/** Closes every overlay open as a sheet: a phone's back gesture, a navigation. */
export const closeSheets = (): void => {
  for (const sheet of document.querySelectorAll(
    `[${overlayAttribute}][data-presentation="sheet"]`,
  )) {
    const name = sheet.getAttribute(overlayAttribute)

    if (name !== null) closeOverlay(name)
  }
}

/** Whether any overlay on the page is open. */
export const anyOverlayOpen = (): boolean =>
  [...controllers.values()].some(({ controller }) => controller.isOpen())

/**
 * One delegated, capturing click listener on `document` for `opener` and
 * `Close`. They are attributes rather than mixins so that they survive the
 * trip into a client entry's props from a server page, where any mixin but
 * `css()` is lost. Delegated, so it reaches buttons rendered after it and
 * survives a frame navigation; registered once per page however many
 * modules import this one.
 */
const listening = Symbol.for("@lemol/ui overlays listener")

if (typeof document !== "undefined" && !(listening in document)) {
  Object.defineProperty(document, listening, { value: true })
  document.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof Element)) return

      const opener = event.target.closest(`[${opensAttribute}]`)

      // An opener may be a GET form's submit or a link, the page behind the
      // overlay for a browser with no script: opened here, it stays put. A
      // link clicked with a modifier, or another button, opens its page in a
      // tab as the reader asked. An opener in a menu or popover closes it
      // first, so the dialog does not open over it.
      if (opener !== null && !opener.matches(":disabled")) {
        const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey

        if (opener.closest("a[href]") !== null && (modified || event.button !== 0)) return

        const name = opener.getAttribute(opensAttribute) ?? ""

        if (!controllers.has(name)) return

        closeOverlayOf(opener)
        openOverlay(name)
        event.preventDefault()

        return
      }

      const closer = event.target.closest(`[${closesAttribute}]`)

      if (closer !== null && !closer.matches(":disabled")) closeOverlayOf(closer)
    },
    true,
  )
}
