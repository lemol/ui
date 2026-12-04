import { clientEntry, css } from "remix/component"
import { Stack } from "../stack/stack.tsx"
import { Text } from "../text/text.tsx"
import { popover } from "./popover.tsx"

/** Primitives, not tokens: a demo is a page, not a component. */
const label = css({
  fontSize: "var(--fs-xs)",
  color: "var(--ink-subtle)",
  letterSpacing: "var(--tr-wide)",
  textTransform: "uppercase",
  marginBlockEnd: "var(--sp-2)",
})

const Account = popover("account-menu")

/** A client entry: the surface holds content, so client code renders it. */
export const PopoverDemo = clientEntry(import.meta.url, function PopoverDemo() {
  return () => (
    <>
      <p mix={label}>
        popover: ui-sdk-remix placement, dismissal and focus; a sheet on a small touch screen
      </p>
      <Stack gap={4}>
        <Account.Trigger tone="neutral">Account</Account.Trigger>
        <Text>
          Escape, a press outside or the trigger again closes it, and focus goes back to the
          trigger.
        </Text>
      </Stack>
      <Account.Surface>
        <Stack gap={2}>
          <Text>Signed in as jane@example.com</Text>
          <Text tone="muted">Settings · Sign out</Text>
        </Stack>
      </Account.Surface>
    </>
  )
})
