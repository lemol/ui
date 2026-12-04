import { clientEntry, type Handle, type MixInput, type RemixNode } from "remix/component"
import {
  createPopoverController,
  PopoverContent,
  type PopoverController,
  popover as popoverParts,
} from "ui-sdk-remix/popover"
import { Button, type ButtonProps } from "../button/button.tsx"
import { css } from "../css.ts"
import { flattening } from "../flattening.ts"
import { Keyed } from "../keyed.tsx"
import { controllerFor, type Crossing, overlayAttribute } from "../overlays.ts"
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
 * for. `mix` takes `css()` on a server page, and anything in client code.
 */
export type PopoverTriggerProps = Omit<ButtonProps, "invoke">

/**
 * `mix` takes `css()` only: the surface is a client entry, and a row of its
 * content crosses to the browser in its props, where no other mixin survives.
 */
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
  /**
   * Where the surface lines up along its trigger's bottom edge: `"start"`
   * under the trigger's start edge, `"end"` under its end — a menu on a
   * row's trailing ⋯ — or `"center"`, the default.
   */
  readonly align?: "start" | "center" | "end" | undefined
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

interface TriggerEntryProps extends Omit<PopoverTriggerProps, "mix" | "name"> {
  name: string
  mix?: Crossing | undefined
}

/** The trigger's client entry. A `Button`, so it reads `--ui-btn-*`. */
export const PopoverTriggerEntry = clientEntry(
  import.meta.url,
  function PopoverTriggerEntry(handle: Handle<TriggerEntryProps>) {
    return () => {
      const { name, mix, ...button } = handle.props
      const trigger = popoverParts.trigger({ controller: controllerOf(name) })

      return <Button {...button} mix={[mix as MixInput<HTMLButtonElement> | undefined, trigger]} />
    }
  },
)

interface SurfaceEntryProps extends Named {
  presentation: "auto" | "popover"
  align?: "start" | "center" | "end" | undefined
  mix?: Crossing | undefined
  children?: RemixNode | undefined
}

/**
 * The surface's client entry. Rendered by a server page, its content
 * arrives as serialised props, so it holds plain markup — links, forms,
 * buttons, `css()` — and loses any other behaviour. Rendered by a client
 * entry or an SPA, it is rendered by client code and holds anything.
 */
export const PopoverSurfaceEntry = clientEntry(
  import.meta.url,
  function PopoverSurfaceEntry(handle: Handle<SurfaceEntryProps>) {
    return () => {
      const { name, presentation, align, mix, children } = handle.props

      // Rendered down for another entry's props, which the browser replaces.
      if (flattening(handle)) return null

      const mark = { [overlayAttribute]: name }

      return (
        <popoverParts.Context controller={controllerOf(name)} presentation={presentation}>
          <PopoverContent
            {...mark}
            align={align ?? "center"}
            mix={[popoverSurfaceStyle, mix as MixInput<HTMLElement> | undefined]}
          >
            {children}
          </PopoverContent>
        </popoverParts.Context>
      )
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
 * Both halves are client entries, so they work on a server-rendered page.
 * There, `Surface`'s content crosses to the browser serialised: plain
 * markup only. Inside a client entry of the consumer's own, it holds
 * anything.
 */
export function popover(name: string, options: PopoverOptions = {}): Popover {
  const presentation = options.sheet === true ? "auto" : "popover"

  function Trigger(handle: Handle<PopoverTriggerProps>) {
    return () => {
      const { mix, ...button } = handle.props

      return (
        <Keyed id={`ui-popover-trigger:${name}`}>
          <PopoverTriggerEntry
            key={name}
            {...button}
            mix={mix as Crossing | undefined}
            name={name}
          />
        </Keyed>
      )
    }
  }

  function Surface(handle: Handle<PopoverSurfaceProps>) {
    return () => {
      const { mix, children } = handle.props

      return (
        <Keyed id={`ui-popover:${name}`}>
          <PopoverSurfaceEntry
            key={name}
            align={options.align}
            mix={mix as Crossing | undefined}
            name={name}
            presentation={presentation}
          >
            {children}
          </PopoverSurfaceEntry>
        </Keyed>
      )
    }
  }

  return { Trigger, Surface }
}
