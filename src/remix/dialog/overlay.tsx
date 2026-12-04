import { clientEntry, type Handle, type MixInput, type RemixNode } from "remix/component"
import { dialog as dialogParts } from "ui-sdk-remix/dialog"
import { Button, type ButtonProps } from "../button/button.tsx"
import { Keyed } from "../keyed.tsx"
import { closesAttribute, type Crossing, opensAttribute } from "../overlays.ts"
import { DialogEntry, dialogControllerOf } from "./dialog.tsx"

/**
 * A trigger and a close button are Buttons; only `invoke` is the factory's.
 * `mix` takes `css()` on a server page, and anything in client code.
 */
export type OverlayButtonProps = Omit<ButtonProps, "invoke">

export interface OverlayDialogProps {
  title: string
  /** `css()` on a server page; anything in client code. */
  mix?: MixInput<HTMLElement> | undefined
  /**
   * Runs as the dialog opens and as it closes. Client code only: a function
   * does not cross from a server page.
   */
  onOpenChange?: ((open: boolean) => void) | undefined
  /**
   * Opens it as the page hydrates: a server page answering a refused form
   * with the dialog that holds the form and its errors.
   */
  defaultOpen?: boolean | undefined
  children?: RemixNode | undefined
}

/**
 * Attributes that make any button open the dialog — a menu row, a link-like
 * button in a list. Serialisable, so it works inside another overlay's
 * content on a server page, where a `Trigger` would lose its behaviour.
 */
export interface Opener {
  readonly [opensAttribute]: string
  readonly "aria-haspopup": "dialog"
}

export interface Overlay {
  readonly Trigger: (handle: Handle<OverlayButtonProps>) => () => RemixNode
  readonly Dialog: (handle: Handle<OverlayDialogProps>) => () => RemixNode
  readonly Close: (handle: Handle<OverlayButtonProps>) => () => RemixNode
  /** Spread on a button of your own: `<button {...Edit.opener}>`. */
  readonly opener: Opener
}

interface TriggerEntryProps extends Omit<OverlayButtonProps, "mix"> {
  name: string
  mix?: Crossing | undefined
}

/** The trigger's client entry. A `Button`, so it reads `--ui-btn-*`. */
export const DialogTriggerEntry = clientEntry(
  import.meta.url,
  function DialogTriggerEntry(handle: Handle<TriggerEntryProps>) {
    let hydrated = false

    // A trigger may be a GET form's submit, the page behind the dialog for a
    // browser with no script. Once hydrated it is a plain button, so a click
    // opens the dialog and submits nothing.
    handle.queueTask(() => {
      if (hydrated) return

      hydrated = true
      handle.update()
    })

    return () => {
      const { name, mix, type, ...button } = handle.props
      const trigger = dialogParts.trigger({ controller: dialogControllerOf(name) })

      return (
        <Button
          {...button}
          mix={[mix as MixInput<HTMLButtonElement> | undefined, trigger]}
          type={hydrated ? "button" : type}
        />
      )
    }
  },
)

/**
 * A modal dialog, its trigger and its close button, joined by `name`, which
 * must be unique on the page, as an id is:
 *
 * ```tsx
 * const NewTask = overlay("new-task")
 *
 * <NewTask.Trigger tone="primary">New task</NewTask.Trigger>
 * <NewTask.Dialog title="New task">
 *   <form method="post" action={…}>
 *     …
 *     <NewTask.Close tone="ghost">Cancel</NewTask.Close>
 *   </form>
 * </NewTask.Dialog>
 * ```
 *
 * Behaviour is ui-sdk-remix's `dialog`. `Trigger` and `Dialog` are client
 * entries, so they work on a server page. There a dialog's content crosses
 * to the browser serialised — plain markup only — which is why `Close` and
 * `opener` are attributes one delegated listener acts on, not mixins.
 * Rendered by client code, every part takes anything.
 *
 * Call it at module scope or at the top of a render. Calling it again with
 * the same name returns parts joined to the same dialog.
 */
export function overlay(name: string): Overlay {
  function Trigger(handle: Handle<OverlayButtonProps>) {
    return () => {
      const { mix, ...button } = handle.props

      return (
        <Keyed id={`ui-dialog-trigger:${name}`}>
          <DialogTriggerEntry
            key={name}
            {...button}
            mix={mix as Crossing | undefined}
            name={name}
          />
        </Keyed>
      )
    }
  }

  function Close(handle: Handle<OverlayButtonProps>) {
    return () => <Button {...handle.props} {...{ [closesAttribute]: "" }} />
  }

  function Dialog(handle: Handle<OverlayDialogProps>) {
    return () => {
      const { title, mix, onOpenChange, defaultOpen, children } = handle.props

      return (
        <Keyed id={`ui-dialog:${name}`}>
          <DialogEntry
            key={name}
            defaultOpen={defaultOpen}
            mix={mix as Crossing | undefined}
            name={name}
            onOpenChange={onOpenChange as Crossing | undefined}
            title={title}
          >
            {children}
          </DialogEntry>
        </Keyed>
      )
    }
  }

  return { Trigger, Dialog, Close, opener: { [opensAttribute]: name, "aria-haspopup": "dialog" } }
}

/** For client code that reaches an overlay by its name or its place in the page. */
export {
  anyOverlayOpen,
  closeOverlay,
  closeOverlayOf,
  closeSheets,
  hasOverlay,
  openOverlay,
} from "../overlays.ts"
