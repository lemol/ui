import { clientEntry, css } from "remix/component"
import { overlay } from "../dialog/overlay.tsx"
import { Text } from "../text/text.tsx"
import { CommandPalette } from "./command-palette.tsx"

/** Primitives, not tokens: a demo is a page, not a component. */
const label = css({
  fontSize: "var(--fs-xs)",
  color: "var(--ink-subtle)",
  letterSpacing: "var(--tr-wide)",
  textTransform: "uppercase",
  marginBlockEnd: "var(--sp-2)",
})

const Palette = overlay("command-palette")

const items = [
  { value: "new-task", label: "New task", href: "#new-task" },
  { value: "new-project", label: "New project", href: "#new-project" },
  { value: "settings", label: "Settings", href: "#settings", keywords: ["preferences", "config"] },
  { value: "sign-out", label: "Sign out", href: "#sign-out" },
]

/**
 * A client entry: the palette has behaviour of its own and sits in the
 * dialog's content, which a server page would render down to markup.
 */
export const CommandPaletteDemo = clientEntry(import.meta.url, function CommandPaletteDemo() {
  return () => (
    <>
      <p mix={label}>commandpalette: ui-sdk-remix command, filtering links in a dialog</p>
      <Palette.Trigger tone="neutral">Open command palette</Palette.Trigger>
      <Palette.Dialog title="Command Palette">
        <CommandPalette items={items} label="Commands" />
        <Text tone="muted">Type to filter; the arrow keys and Enter choose.</Text>
      </Palette.Dialog>
    </>
  )
})
