import { clientEntry, type Handle, type MixInput, type RemixNode } from "remix/component"
import {
  createPopoverController,
  PopoverContent,
  type PopoverController,
  popover as popoverParts,
} from "ui-sdk-remix/popover"
import { Button, type ButtonProps } from "../button/button.tsx"
import { css } from "../css.ts"
import { controllerFor, overlayAttribute } from "../overlays.ts"
import { sheetLook } from "../sheet/sheet.ts"

const duration = "var(--ui-popover-transition-duration)"
const timing = `${duration} var(--ui-popover-transition-easing)`
const offset = "0 calc(var(--ui-popover-enter-offset) * -1)"

/**
 * The surface's shell and its entry/exit. Behaviour, placement and the top
 * layer are ui-sdk-remix's `popover`: core writes `position`, `inset`,
 * `left` and `top` inline as it opens, so nothing here places it.
 *
 * `display` is set only where the element is not `hidden`, because core keeps
 * a closed popover in the page with `hidden`, and an unconditional `display`
 * would show it. Entry and exit are core's `data-starting-style` and
 * `data-ending-style`, each set for one transition; core waits for the exit
 * before it hides the surface.
 *
 * A sheet's look comes last, so it wins by source order: core presents a
 * `{ sheet: true }` popover as a sheet on a small touch screen, docked to the
 * bottom edge, and says so with `data-presentation="sheet"`.
 */
export const popoverSurfaceStyle = css({
  maxInlineSize: "var(--ui-popover-max-inline-size)",
  padding: "var(--ui-popover-pad)",
  gap: "var(--ui-popover-gap)",
  background: "var(--ui-popover-bg)",
  color: "var(--ui-popover-ink)",
  borderStyle: "solid",
  borderWidth: "var(--ui-popover-border-width)",
  borderColor: "var(--ui-popover-border)",
  borderRadius: "var(--ui-popover-radius)",
  boxShadow: "var(--ui-popover-shadow)",
  outline: "none",
  transition: `opacity ${timing}, translate ${timing}`,
  "&:not([hidden])": { display: "grid" },
  "&[data-starting-style], &[data-ending-style]": { opacity: 0, translate: offset },
  ...sheetLook("var(--ui-popover-pad)"),
})

/**
 * A `Button`'s props, less `invoke`, which a popover's trigger has no use
 * for, and `mix`: the trigger is a client entry, whose props cross to the
 * browser serialised, which a mixin does not survive. Set `--ui-btn-*`.
 */
export type PopoverTriggerProps = Omit<ButtonProps, "invoke" | "mix">

export interface PopoverSurfaceProps {
  mix?: MixInput<HTMLElement> | undefined
  children?: RemixNode | undefined
}

export interface PopoverOptions {
  /**
   * Becomes a sheet on a small touch screen: docked to the bottom edge, the
   * screen's width, rather than hanging off its trigger. For a list a thumb
   * chooses from — a menu, a set of choices — not for a note that reads
   * best beside what it is about.
   */
  readonly sheet?: boolean | undefined
}

export interface Popover {
  readonly Trigger: (handle: Handle<PopoverTriggerProps>) => () => RemixNode
  readonly Surface: (handle: Handle<PopoverSurfaceProps>) => () => RemixNode
}

interface Named {
  name: string
}

const controllerOf = (name: string): PopoverController =>
  controllerFor("popover", name, () => createPopoverController())

/** The trigger's client entry. A `Button`, so it reads `--ui-btn-*`. */
export const PopoverTriggerEntry = clientEntry(
  import.meta.url,
  function PopoverTriggerEntry(handle: Handle<PopoverTriggerProps & Named>) {
    return () => {
      const { name, ...button } = handle.props

      return <Button {...button} mix={popoverParts.trigger({ controller: controllerOf(name) })} />
    }
  },
)

/**
 * Mints a trigger/surface pair joined by `name`, which must be unique on the
 * page, as an id is.
 *
 * ```tsx
 * const Account = popover("account-menu")
 *
 * <Account.Trigger>Account</Account.Trigger>
 * <Account.Surface>…</Account.Surface>
 * ```
 *
 * `Trigger` is a client entry, so it works on a server-rendered page.
 * `Surface` holds the caller's content and is a plain component: it works
 * where client code renders it, inside a client entry or an SPA, because
 * content with behaviour of its own cannot cross into an entry's props.
 */
export function popover(name: string, options: PopoverOptions = {}): Popover {
  const presentation = options.sheet === true ? "auto" : "popover"

  function Trigger(handle: Handle<PopoverTriggerProps>) {
    return () => <PopoverTriggerEntry {...handle.props} name={name} />
  }

  function Surface(handle: Handle<PopoverSurfaceProps>) {
    return () => {
      const { mix, children } = handle.props
      const mark = { [overlayAttribute]: name }

      return (
        <popoverParts.Context controller={controllerOf(name)} presentation={presentation}>
          <PopoverContent {...mark} mix={[popoverSurfaceStyle, mix]}>
            {children}
          </PopoverContent>
        </popoverParts.Context>
      )
    }
  }

  return { Trigger, Surface }
}
