import { clientEntry, type Handle } from "remix/component"
import { command } from "ui-sdk-remix/command"
import { css } from "../css.ts"
import { flattening } from "../flattening.ts"

const rootStyle = css({
  display: "grid",
  gap: "var(--ui-palette-list-gap)",
})

const inputStyle = css({
  width: "100%",
  paddingInline: "var(--ui-palette-input-pad-x)",
  paddingBlock: "var(--ui-palette-input-pad-y)",
  borderStyle: "solid",
  borderWidth: "var(--ui-palette-input-border-width)",
  borderColor: "var(--ui-palette-input-border)",
  borderRadius: "var(--ui-palette-input-radius)",
  fontSize: "var(--ui-palette-input-font-size)",
  fontFamily: "inherit",
})

const listStyle = css({
  display: "grid",
  gap: "var(--ui-palette-list-gap)",
})

/**
 * A row. Highlight is core's `data-highlighted`, which follows the pointer
 * and the arrow keys alike; core hides the rows a query does not match.
 */
const itemStyle = css({
  display: "block",
  width: "100%",
  textAlign: "start",
  textDecoration: "none",
  paddingInline: "var(--ui-palette-item-pad-x)",
  paddingBlock: "var(--ui-palette-item-pad-y)",
  borderRadius: "var(--ui-palette-item-radius)",
  color: "var(--ui-palette-item-ink)",
  cursor: "pointer",
  "&[data-highlighted]": { background: "var(--ui-palette-item-bg-hover)" },
})

export interface CommandPaletteItem {
  /** Unique within the palette: the item's identity for core. */
  readonly value: string
  /** The visible text, and what a query matches. */
  readonly label: string
  /** Where choosing the item goes. */
  readonly href: string
  /** Extra matchable words — an alias, a shortcut — that need not appear in `label`. */
  readonly keywords?: readonly string[] | undefined
}

export interface CommandPaletteProps {
  /** Names the list for assistive technology. */
  label: string
  items: readonly CommandPaletteItem[]
  placeholder?: string | undefined
}

/**
 * A filterable list of destinations: typing filters it, the arrow keys move
 * through it, Enter or a press follows the chosen item's link. Behaviour is
 * ui-sdk-remix's `command`.
 *
 * A client entry taking its items as data, so it works on a server page.
 * Inside a dialog's content on a server page it is rendered down to markup
 * and loses its behaviour, as any entry in another's props does: render
 * that dialog from client code, as the demo does.
 */
export const CommandPalette = clientEntry(
  import.meta.url,
  function CommandPalette(handle: Handle<CommandPaletteProps>) {
    return () => {
      const { label, items, placeholder = "Type a command…" } = handle.props

      // Rendered down for another entry's props: the links, without core.
      if (flattening(handle)) {
        return (
          <div aria-label={label} mix={rootStyle}>
            {items.map((item) => (
              <a href={item.href} key={item.value} mix={itemStyle}>
                {item.label}
              </a>
            ))}
          </div>
        )
      }

      return (
        <command.Context>
          <div aria-label={label} mix={[rootStyle, command.root()]}>
            <input mix={[inputStyle, command.input()]} placeholder={placeholder} />
            <div mix={[listStyle, command.list()]}>
              {items.map((item) => (
                <command.ItemContext
                  key={item.value}
                  keywords={item.keywords === undefined ? undefined : [...item.keywords]}
                  value={item.value}
                >
                  <a href={item.href} mix={[itemStyle, command.item()]}>
                    {item.label}
                  </a>
                </command.ItemContext>
              ))}
            </div>
          </div>
        </command.Context>
      )
    }
  },
)
