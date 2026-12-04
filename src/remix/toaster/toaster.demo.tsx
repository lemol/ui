import { css } from "remix/component"
import { Row } from "../row/row.tsx"
import { Stack } from "../stack/stack.tsx"
import { Text } from "../text/text.tsx"
import { Toaster, ToastTrigger } from "./toaster.tsx"

/** Primitives, not tokens: a demo is a page, not a component. */
const label = css({
  fontSize: "var(--fs-xs)",
  color: "var(--ink-subtle)",
  letterSpacing: "var(--tr-wide)",
  textTransform: "uppercase",
  marginBlockEnd: "var(--sp-2)",
})

export function ToasterDemo() {
  return () => (
    <>
      <p mix={label}>toaster: ui-sdk-remix's queue, timers and dismissal; the look is ours</p>
      <Stack gap={4}>
        <Row gap={2}>
          <ToastTrigger
            toast={{
              title: "Saved.",
              description: "Every change is on the server.",
              tone: "success",
            }}
            tone="primary"
          >
            Save
          </ToastTrigger>
          <ToastTrigger toast={{ title: "Could not sync.", tone: "danger" }} tone="neutral">
            Sync
          </ToastTrigger>
        </Row>
        <Text>
          A toast pauses while the pointer or focus is in it, and Escape or a swipe dismisses it. F6
          moves focus to the region.
        </Text>
      </Stack>
      <Toaster />
    </>
  )
}
