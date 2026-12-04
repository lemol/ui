import { clientEntry, type Handle, type MixInput, type RemixNode } from "remix/component"
import {
  createDialogController,
  DialogBackdrop,
  DialogContent,
  type DialogController,
  dialog as dialogParts,
} from "ui-sdk-remix/dialog"
import { css } from "../css.ts"
import { flattening } from "../flattening.ts"
import { Heading } from "../heading/heading.tsx"
import { controllerFor, overlayAttribute } from "../overlays.ts"
import { sheetLook } from "../sheet/sheet.ts"

const duration = "var(--ui-dialog-transition-duration)"
const timing = `${duration} var(--ui-dialog-transition-easing)`
const offset = "0 calc(var(--ui-dialog-enter-offset) * -1)"

/**
 * The panel, its entry and its exit. Behaviour, the top layer, focus and
 * placement are ui-sdk-remix's `dialog`; this is the look.
 *
 * The panel renders only while open — ui-sdk-remix's content component
 * mounts it as it opens and unmounts it once its exit has played — so
 * `display` needs no open state to hide behind. Entry and exit are core's
 * `data-starting-style` and `data-ending-style`, each set for one transition.
 *
 * Core places a sheet and leaves a dialog where it is, so the panel centres
 * itself under `data-presentation="dialog"` — what the user-agent sheet did
 * for a native `<dialog>`. Core presents it as a sheet on a small touch
 * screen, docked to the bottom edge; `sheetLook()` comes last, so it wins by
 * source order.
 *
 * The panel sets every inherited text property a container sets for its own
 * look, at the body's values. The top layer lifts the panel out of the
 * page's boxes but not out of its inheritance, so a dialog written beside its
 * trigger in a menu item took the item's `nowrap`, pointer and type, and no
 * line of its form wrapped.
 */
const panelStyle = css({
  display: "grid",
  maxInlineSize: "min(var(--ui-dialog-max-inline-size), calc(100% - var(--ui-dialog-inset) * 2))",
  maxBlockSize: "calc(100% - var(--ui-dialog-inset) * 2)",
  overflow: "auto",
  gap: "var(--ui-dialog-gap)",
  padding: "var(--ui-dialog-pad)",
  background: "var(--ui-dialog-bg)",
  color: "var(--ui-dialog-ink)",
  fontFamily: "var(--ui-dialog-font-family)",
  fontSize: "var(--ui-dialog-font-size)",
  fontWeight: "var(--ui-dialog-font-weight)",
  fontStyle: "normal",
  lineHeight: "var(--ui-dialog-line-height)",
  letterSpacing: "normal",
  textTransform: "none",
  textAlign: "start",
  whiteSpace: "normal",
  cursor: "auto",
  borderStyle: "solid",
  borderWidth: "var(--ui-dialog-border-width)",
  borderColor: "var(--ui-dialog-border)",
  borderRadius: "var(--ui-dialog-radius)",
  boxShadow: "var(--ui-dialog-shadow)",
  outline: "none",
  transition: `opacity ${timing}, translate ${timing}`,
  "&[data-starting-style], &[data-ending-style]": { opacity: 0, translate: offset },
  '&[data-presentation="dialog"]': {
    position: "fixed",
    inset: "0",
    margin: "auto",
    inlineSize: "fit-content",
    blockSize: "fit-content",
  },
  ...sheetLook("var(--ui-dialog-pad)"),
})

/** The layer behind a modal dialog, fading with it. */
const backdropStyle = css({
  position: "fixed",
  inset: "0",
  background: "var(--ui-dialog-backdrop-bg)",
  transition: `opacity ${timing}`,
  "&[data-starting-style], &[data-ending-style]": { opacity: 0 },
})

const headerStyle = css({
  display: "flex",
  alignItems: "start",
  justifyContent: "space-between",
  gap: "var(--ui-dialog-header-gap)",
})

/**
 * The × is this component's own button rather than a `Button`, because an
 * icon-only button is a square sized by its glyph and `Button` declares
 * `height` and `padding-inline` from its own tokens. Overriding those through
 * `mix` is the thing `mix` cannot reliably do: each `css()` block is its own
 * cascade sub-layer and sub-layer order follows first render, not array order.
 *
 * No `outline`: the reset's `:where(:focus-visible)` rule owns the focus ring.
 */
const closeStyle = css({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  inlineSize: "var(--ui-dialog-close-size)",
  blockSize: "var(--ui-dialog-close-size)",
  borderStyle: "none",
  borderRadius: "var(--ui-dialog-close-radius)",
  background: "var(--ui-dialog-close-bg)",
  color: "var(--ui-dialog-close-ink)",
  cursor: "pointer",
  transitionProperty: "background, color",
  transitionDuration: "var(--ui-dialog-transition-duration)",
  transitionTimingFunction: "var(--ui-dialog-transition-easing)",
  "&:hover": {
    background: "var(--ui-dialog-close-bg-hover)",
    color: "var(--ui-dialog-close-ink-hover)",
  },
})

/**
 * Real markup rather than a `background-image` data URI, for the reason
 * Field's chevron gives: `var()` does not resolve inside `url()`, so that
 * glyph's colour would be a literal no theme could retune.
 */
const glyphStyle = css({
  inlineSize: "var(--ui-dialog-close-glyph-size)",
  blockSize: "var(--ui-dialog-close-glyph-size)",
})

/**
 * Each element's look, for tests: the panel renders only while open, so a
 * server render of a closed dialog carries none of it. Not published from
 * the layer's index.
 */
export const dialogLooks = {
  panel: panelStyle,
  backdrop: backdropStyle,
  header: headerStyle,
  close: closeStyle,
  glyph: glyphStyle,
}

/** The controller the halves of the dialog named `name` share. */
export const dialogControllerOf = (name: string): DialogController =>
  controllerFor("dialog", name, () => createDialogController())

/**
 * `mix` as it crosses, typed opaque: on a server page a `css()` descriptor
 * serialises and any other mixin arrives as a stand-in that throws; rendered
 * by client code, the parent hands the real value over.
 */
export type Crossing = { readonly crossing: true }

export interface DialogEntryProps {
  name: string
  /** Required: a modal with no accessible name is a broken modal. */
  title: string
  mix?: Crossing | undefined
  /** Client code only: a function does not cross from a server page. */
  onOpenChange?: Crossing | undefined
  children?: RemixNode | undefined
}

/**
 * The dialog's client entry: its root, backdrop and panel, the title the
 * panel is labelled by, and the × that closes it.
 */
export const DialogEntry = clientEntry(
  import.meta.url,
  function DialogEntry(handle: Handle<DialogEntryProps>) {
    return () => {
      const { name, title, mix, onOpenChange, children } = handle.props

      // Rendered down for another entry's props, which the browser replaces.
      if (flattening(handle)) return null

      const changed = onOpenChange as ((open: boolean) => void) | undefined

      return (
        <dialogParts.Context
          controller={dialogControllerOf(name)}
          onOpenChange={changed === undefined ? undefined : (open: boolean) => changed(open)}
          presentation="auto"
        >
          <DialogBackdrop mix={backdropStyle} />
          <DialogContent
            {...{ [overlayAttribute]: name }}
            mix={[panelStyle, mix as MixInput<HTMLElement> | undefined]}
          >
            <header mix={headerStyle}>
              <Heading level={2} mix={dialogParts.title()}>
                {title}
              </Heading>
              <button aria-label="Close" mix={[closeStyle, dialogParts.close()]} type="button">
                <svg aria-hidden="true" fill="none" mix={glyphStyle} viewBox="0 0 12 12">
                  <path
                    d="M3.5 3.5L8.5 8.5M8.5 3.5L3.5 8.5"
                    stroke="currentColor"
                    stroke-linecap="round"
                    stroke-width="1.5"
                  />
                </svg>
              </button>
            </header>
            {children}
          </DialogContent>
        </dialogParts.Context>
      )
    }
  },
)
