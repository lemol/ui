import { css } from "remix/component"
import { Button } from "../button/button.tsx"
import { Field } from "../field/field.tsx"
import { popover } from "../popover/popover.tsx"
import { Row } from "../row/row.tsx"
import { Stack } from "../stack/stack.tsx"
import { Text } from "../text/text.tsx"
import { overlay } from "./overlay.tsx"

/** Primitives, not tokens: a demo is a page, not a component. */
const label = css({
  fontSize: "var(--fs-xs)",
  color: "var(--ink-subtle)",
  letterSpacing: "var(--tr-wide)",
  textTransform: "uppercase",
  marginBlockEnd: "var(--sp-2)",
})

/** A form dialog keeps one width as its fields change: the token, through `mix`. */
const steady = css({ "--ui-dialog-inline-size": "32rem" })

const NewTask = overlay("new-task")
const More = popover("dialog-demo-more")

export function DialogDemo() {
  return () => (
    <>
      <p mix={label}>dialog: ui-sdk-remix focus, dismissal and top layer; a sheet on a phone</p>
      <Stack gap={4}>
        {/* A GET form's submit: with no script, the page behind the dialog. */}
        <form method="get">
          <input name="page" type="hidden" value="new-task" />
          <NewTask.Trigger tone="primary" type="submit">
            New task
          </NewTask.Trigger>
        </form>
        <More.Trigger tone="neutral">More</More.Trigger>
        <Text>
          Escape, the × or Cancel closes it, and focus goes back to the trigger. The form inside is
          a plain server form. <em>More</em> opens a popover whose row opens the same dialog through
          the dialog's <code>opener</code>: a trigger would not survive the trip into the popover's
          content on a server page.
        </Text>
      </Stack>
      <More.Surface>
        <Button {...NewTask.opener} tone="ghost">
          New task…
        </Button>
      </More.Surface>
      <NewTask.Dialog mix={steady} title="New task">
        <form method="post">
          <Stack gap={4}>
            <Field label="Title" name="title" required />
            <Field control="textarea" label="Notes" name="notes" rows={3} />
            <Row gap={2} justify="end">
              <NewTask.Close tone="ghost">Cancel</NewTask.Close>
              <Button tone="primary" type="submit">
                Create
              </Button>
            </Row>
          </Stack>
        </form>
      </NewTask.Dialog>
    </>
  )
}
