import { clientEntry, type Handle, type MixInput, type RemixNode } from "remix/component"
import {
  createMenuController,
  MenuContent,
  type MenuController,
  menu as menuParts,
} from "ui-sdk-remix/menu"
import { Button, type ButtonProps } from "../button/button.tsx"
import { css } from "../css.ts"
import { flattening } from "../flattening.ts"
import { Keyed } from "../keyed.tsx"
import { controllerFor, type Crossing, overlayAttribute } from "../overlays.ts"
import { sheetLook } from "../sheet/sheet.ts"

/**
 * Menu's behaviour is ui-sdk-remix's `menu`: roving focus, arrow keys,
 * typeahead, Escape and outside-press dismissal, focus returned to the
 * trigger, the top layer and placement. What is here is how it looks, and
 * the two client entries that put that behaviour on a server-rendered page.
 *
 * `Trigger` and `List` are separate client entries, so they share no
 * component context. They meet through the controller `overlays.ts` keeps
 * for the menu's name.
 *
 * Positioning is core's: it writes `position`, `inset`, `left` and `top`
 * inline as it opens, so nothing here sets them, and
 * `--ui-popover-anchor-gap` and `--ui-popover-position-area` do not reach a
 * menu. On a small touch screen core presents it as a sheet, and `sheetLook`
 * gives it a sheet's look.
 */
const duration = "var(--ui-popover-transition-duration)"
const timing = `${duration} var(--ui-popover-transition-easing)`
const offset = "0 calc(var(--ui-popover-enter-offset) * -1)"

/**
 * The surface reads `--ui-popover-*`: a menu is a popover's shell holding
 * rows, not a second shell. `display` is set only where the element is not
 * `hidden`, because core keeps a closed menu in the page with `hidden`, and an
 * unconditional `display` would show it.
 *
 * Entry and exit are core's `data-starting-style` and `data-ending-style`:
 * it sets each for one transition and waits for it to end before it hides
 * the menu, so the exit plays without `allow-discrete`.
 */
export const menuSurfaceStyle = css({
  minInlineSize: "var(--ui-menu-min-inline-size)",
  maxInlineSize: "var(--ui-popover-max-inline-size)",
  padding: "var(--ui-popover-pad)",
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
 * A row. Highlight is core's `data-highlighted`, which follows the pointer
 * and the arrow keys alike, so there is no separate `:hover` arm: one row is
 * lit at a time, whichever moved last.
 */
const itemBase = css({
  display: "flex",
  alignItems: "center",
  gap: "var(--ui-menu-item-gap)",
  width: "100%",
  borderStyle: "none",
  background: "transparent",
  textAlign: "start",
  paddingInline: "var(--ui-menu-item-pad-x)",
  paddingBlock: "var(--ui-menu-item-pad-y)",
  borderRadius: "var(--ui-menu-item-radius)",
  fontFamily: "inherit",
  fontSize: "var(--ui-menu-item-font-size)",
  color: "var(--ui-menu-item-ink)",
  textDecoration: "none",
  cursor: "pointer",
  outline: "none",
  "&[data-highlighted]": { background: "var(--ui-menu-item-bg-hover)" },
  "&[aria-disabled='true']": {
    color: "var(--ui-menu-item-disabled-ink)",
    cursor: "not-allowed",
  },
})

const separatorStyle = css({
  borderStyle: "none",
  borderBlockStartStyle: "solid",
  borderBlockStartWidth: "1px",
  borderBlockStartColor: "var(--ui-menu-separator-color)",
  marginBlock: "var(--ui-menu-separator-margin)",
})

/**
 * Marks a row for `List` to make a menu item of. `MenuItem` cannot attach
 * ui-sdk-remix's `menu.item()` itself: it renders inside `List`'s props,
 * which cross to the browser serialised, and a mixin other than `css()` does
 * not survive that — the browser throws on it. So the row carries this mark,
 * and `List`, re-rendering in the browser, adds the mixin there.
 */
const itemMark = "data-ui-menu-item"

/** The controller both halves of the menu named `name` share. */
const controllerOf = (name: string): MenuController =>
  controllerFor("menu", name, () => createMenuController())

/** `aria-disabled` as the server wrote it, or as it came back serialised. */
const isTrue = (value: unknown) => value === true || value === "true"

type Element = { $rmx: true; type: unknown; props: Record<string, unknown> }

const isElement = (node: unknown): node is Element =>
  typeof node === "object" && node !== null && (node as { $rmx?: unknown }).$rmx === true

/**
 * Gives each marked row `menu.item()`, numbering them in document order for
 * the item's `value`. On the server the rows are still `MenuItem` elements,
 * not the `<a>`/`<button>` they render, so nothing is marked and they render
 * plainly; in the browser they arrive as the host elements, and are enhanced.
 */
const withItems = (node: RemixNode, count: { next: number }): RemixNode => {
  if (Array.isArray(node)) return node.map((child: RemixNode) => withItems(child, count))

  if (!isElement(node)) return node

  const { props } = node

  if (typeof node.type === "string" && props[itemMark] !== undefined) {
    const { mix, ...rest } = props
    const value = String(count.next++)
    const item = menuParts.item({ value, disabled: isTrue(props["aria-disabled"]) })

    // Flat, as JSX would have made it: a copied element skips the runtime's
    // own normalising, and a nested array is an invalid `mix`.
    const own = [mix].flat(Infinity).filter(Boolean)

    return { ...node, props: { ...rest, mix: [...own, item] } } as unknown as RemixNode
  }

  if (props.children === undefined) return node

  const children = withItems(props.children as RemixNode, count)

  return { ...node, props: { ...props, children } } as unknown as RemixNode
}

/**
 * A `Button`'s props, less `invoke`, which a menu's trigger has no use for.
 * `mix` takes `css()` on a server page, and anything in client code.
 */
export type MenuTriggerProps = Omit<ButtonProps, "invoke">

/** No `mix`: restyle the surface through `--ui-popover-*`. */
export interface MenuListProps {
  children?: RemixNode | undefined
}

export interface MenuItemProps {
  href?: string | undefined
  disabled?: boolean | undefined
  /** `css()` only: a row crosses to the browser inside its list's props. */
  mix?: MixInput<HTMLElement> | undefined
  children?: RemixNode | undefined
}

export interface Menu {
  readonly Trigger: (handle: Handle<MenuTriggerProps>) => () => RemixNode
  readonly List: (handle: Handle<MenuListProps>) => () => RemixNode
}

interface Named {
  name: string
}

interface TriggerEntryProps extends Omit<MenuTriggerProps, "mix" | "name"> {
  name: string
  mix?: Crossing | undefined
}

/** The trigger's client entry. A `Button`, so it reads `--ui-btn-*`. */
export const MenuTriggerEntry = clientEntry(
  import.meta.url,
  function MenuTriggerEntry(handle: Handle<TriggerEntryProps>) {
    return () => {
      const { name, mix, ...button } = handle.props
      const trigger = menuParts.trigger({ controller: controllerOf(name) })

      return <Button {...button} mix={[mix as MixInput<HTMLButtonElement> | undefined, trigger]} />
    }
  },
)

/** The list's client entry: the menu's root, its surface and its rows. */
export const MenuListEntry = clientEntry(
  import.meta.url,
  function MenuListEntry(handle: Handle<MenuListProps & Named>) {
    return () => {
      const { name, children } = handle.props

      // Rendered down for another entry's props, which the browser replaces.
      if (flattening(handle)) return null

      return (
        <menuParts.Context controller={controllerOf(name)} presentation="auto">
          <MenuContent {...{ [overlayAttribute]: name }} mix={menuSurfaceStyle}>
            {withItems(children, { next: 0 })}
          </MenuContent>
        </menuParts.Context>
      )
    }
  },
)

/**
 * A menu: a trigger and the list it opens, which can sit anywhere on the
 * page. `name` keys the pair, so it must be unique on the page, as an id is.
 *
 * ```tsx
 * const View = menu("view-menu")
 *
 * <View.Trigger>View</View.Trigger>
 * <View.List>
 *   <MenuItem href="#wrap">Word wrap</MenuItem>
 * </View.List>
 * ```
 *
 * Both halves are client entries: the menu works once the page's browser
 * entry has run `run()` from `remix/component`, and the page's asset server
 * serves `@lemol/ui`, `ui-sdk-remix` and `@ui-sdk/core`.
 */
export function menu(name: string): Menu {
  function Trigger(handle: Handle<MenuTriggerProps>) {
    return () => {
      const { mix, ...button } = handle.props

      return (
        <Keyed id={`ui-menu-trigger:${name}`}>
          <MenuTriggerEntry key={name} {...button} mix={mix as Crossing | undefined} name={name} />
        </Keyed>
      )
    }
  }

  function List(handle: Handle<MenuListProps>) {
    return () => (
      <Keyed id={`ui-menu:${name}`}>
        <MenuListEntry key={name} {...handle.props} name={name} />
      </Keyed>
    )
  }

  return { Trigger, List }
}

/**
 * A row inside a `Menu.List`: a link given `href`, a button otherwise.
 *
 * A disabled row is `aria-disabled`, never the native `disabled`: a menu's
 * disabled rows stay focusable, so the arrow keys can reach them and a screen
 * reader says why they are there. A native `disabled` written by the server
 * would also outlive hydration and stop core focusing the row at all.
 */
export function MenuItem(handle: Handle<MenuItemProps>) {
  return () => {
    const { href, disabled, mix, children } = handle.props
    const mark = { [itemMark]: "", "aria-disabled": disabled === true ? true : undefined }

    if (href !== undefined) {
      return (
        <a {...mark} href={href} mix={[itemBase, mix]} role="menuitem">
          {children}
        </a>
      )
    }

    return (
      <button {...mark} mix={[itemBase, mix]} role="menuitem" type="button">
        {children}
      </button>
    )
  }
}

export function MenuSeparator(): () => RemixNode {
  return () => <hr mix={separatorStyle} />
}
