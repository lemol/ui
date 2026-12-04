import { clientEntry, type Handle, type MixInput, on } from "remix/component"
import { createToaster, type ToastType, toastRegion } from "ui-sdk-remix/toast"
import { Button, type ButtonProps } from "../button/button.tsx"
import { css } from "../css.ts"
import { flattening } from "../flattening.ts"
import type { Crossing } from "../overlays.ts"

export type ToastTone = "neutral" | "success" | "warning" | "danger" | "info"

/** What a toast says: a sentence, a line under it, a tone and how long it stays. */
export interface ToastMessage {
  readonly title: string
  readonly description?: string | undefined
  readonly tone?: ToastTone | undefined
  /** Milliseconds it shows while nothing pauses it; 5000 by default. Not a token. */
  readonly duration?: number | undefined
}

const types: Record<ToastTone, ToastType> = {
  neutral: "default",
  success: "success",
  warning: "warning",
  danger: "error",
  info: "info",
}

/**
 * The page's queue. One module, one queue: every entry that imports this
 * file in the browser shares it, as `overlays.ts`'s controllers are shared.
 */
const queue = createToaster<string>()

/**
 * Shows a toast from client code, through the page's `Toaster`. Returns its
 * id, for `dismissToast`.
 */
export const showToast = (message: ToastMessage): string =>
  queue(message.title, {
    type: types[message.tone ?? "neutral"],
    ...(message.description === undefined ? {} : { description: message.description }),
    ...(message.duration === undefined ? {} : { duration: message.duration }),
  })

/** Closes the toast with `id`, or every toast without one. */
export const dismissToast = (id?: string): void => queue.dismiss(id)

const duration = "var(--ui-toast-transition-duration)"
const timing = `${duration} var(--ui-toast-transition-easing)`
const offset = "0 calc(var(--ui-toast-enter-offset) * -1)"

/**
 * The region: the corner the toasts stack in. Core keeps it in the top layer,
 * so a toast shows over an open dialog; where it sits on the page is this.
 */
const regionStyle = css({
  position: "fixed",
  insetBlockEnd: "var(--ui-toast-gap)",
  insetInlineEnd: "var(--ui-toast-gap)",
  margin: 0,
  padding: 0,
  border: "none",
  background: "transparent",
  maxInlineSize: "min(var(--ui-toast-max-inline-size), calc(100% - var(--ui-toast-gap) * 2))",
})

const listStyle = css({
  display: "grid",
  gap: "var(--ui-toast-gap)",
  margin: 0,
  padding: 0,
  listStyle: "none",
})

/**
 * One toast. Its tone is core's `data-type`, set from the tone it was shown
 * with. Entry and exit are core's `data-starting-style` and
 * `data-ending-style`, each set for one transition.
 */
const shellStyle = css({
  display: "flex",
  alignItems: "start",
  justifyContent: "space-between",
  gap: "var(--ui-toast-gap)",
  padding: "var(--ui-toast-pad)",
  borderStyle: "solid",
  borderWidth: "var(--ui-toast-border-width)",
  borderRadius: "var(--ui-toast-radius)",
  boxShadow: "var(--ui-toast-shadow)",
  background: "var(--ui-toast-neutral-bg)",
  borderColor: "var(--ui-toast-neutral-border)",
  color: "var(--ui-toast-neutral-ink)",
  transition: `opacity ${timing}, translate ${timing}`,
  "&[data-starting-style], &[data-ending-style]": { opacity: 0, translate: offset },
  '&[data-type="success"]': {
    background: "var(--ui-toast-success-bg)",
    borderColor: "var(--ui-toast-success-border)",
    color: "var(--ui-toast-success-ink)",
  },
  '&[data-type="warning"]': {
    background: "var(--ui-toast-warning-bg)",
    borderColor: "var(--ui-toast-warning-border)",
    color: "var(--ui-toast-warning-ink)",
  },
  '&[data-type="error"]': {
    background: "var(--ui-toast-danger-bg)",
    borderColor: "var(--ui-toast-danger-border)",
    color: "var(--ui-toast-danger-ink)",
  },
  '&[data-type="info"]': {
    background: "var(--ui-toast-info-bg)",
    borderColor: "var(--ui-toast-info-border)",
    color: "var(--ui-toast-info-ink)",
  },
})

const bodyStyle = css({ display: "grid", gap: "var(--ui-toast-text-gap)" })

const closeStyle = css({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  inlineSize: "var(--ui-toast-close-size)",
  blockSize: "var(--ui-toast-close-size)",
  borderStyle: "none",
  borderRadius: "var(--ui-toast-close-radius)",
  background: "transparent",
  color: "var(--ui-toast-close-ink)",
  cursor: "pointer",
  transitionProperty: "background, color",
  transitionDuration: "var(--ui-toast-transition-duration)",
  transitionTimingFunction: "var(--ui-toast-transition-easing)",
  "&:hover": {
    background: "var(--ui-toast-close-bg-hover)",
    color: "var(--ui-toast-close-ink-hover)",
  },
})

const glyphStyle = css({
  inlineSize: "var(--ui-toast-close-glyph-size)",
  blockSize: "var(--ui-toast-close-glyph-size)",
})

interface ToastCardProps {
  readonly title: string
  readonly description?: string | undefined
  /** The tone as core's `data-type`; written here only outside a region. */
  readonly type?: ToastType | undefined
  readonly mix?: MixInput<HTMLElement> | undefined
  readonly titleMix?: MixInput<HTMLElement> | undefined
  readonly descriptionMix?: MixInput<HTMLElement> | undefined
  readonly closeMix?: MixInput<HTMLButtonElement> | undefined
}

/**
 * One toast as it looks: plain markup until the region gives it core's
 * parts. A server test renders it to read the look, which a page only gets
 * once a toast shows.
 */
export function ToastCard(handle: Handle<ToastCardProps>) {
  return () => {
    const { title, description, type, mix, titleMix, descriptionMix, closeMix } = handle.props

    return (
      <li data-type={type} mix={[shellStyle, mix]}>
        <div mix={bodyStyle}>
          <div mix={titleMix}>{title}</div>
          {description === undefined ? null : <div mix={descriptionMix}>{description}</div>}
        </div>
        <button aria-label="Dismiss" mix={[closeStyle, closeMix]} type="button">
          <svg aria-hidden="true" fill="none" mix={glyphStyle} viewBox="0 0 12 12">
            <path
              d="M3.5 3.5L8.5 8.5M8.5 3.5L3.5 8.5"
              stroke="currentColor"
              stroke-linecap="round"
              stroke-width="1.5"
            />
          </svg>
        </button>
      </li>
    )
  }
}

/** The region's toasts, newest first, as core lists them. */
function ToastList(handle: Handle) {
  return () => {
    const { toasts } = toastRegion.read(handle).slotState("region")

    return (
      <ol mix={[listStyle, toastRegion.list()]}>
        {toasts.map(({ toast }) => (
          <toastRegion.RootContext id={toast.id} key={toast.id}>
            <ToastCard
              closeMix={toastRegion.close()}
              // The queue holds strings: `showToast` is its only writer.
              description={toast.description == null ? undefined : String(toast.description)}
              descriptionMix={toastRegion.description()}
              mix={toastRegion.root()}
              title={String(toast.title ?? "")}
              titleMix={toastRegion.title()}
            />
          </toastRegion.RootContext>
        ))}
      </ol>
    )
  }
}

export interface ToasterProps {
  /** Names the region for assistive technology. */
  label?: string | undefined
}

/**
 * Where the page's toasts show: render one, anywhere, on every page that
 * shows any. Behaviour is ui-sdk-remix's `toast`: the queue and its timers,
 * pausing on hover and focus, Escape and a swipe to dismiss, F6 to reach the
 * region, and the announcement.
 */
export const Toaster = clientEntry(import.meta.url, function Toaster(handle: Handle<ToasterProps>) {
  return () => {
    // Rendered down for another entry's props, which the browser replaces.
    if (flattening(handle)) return null

    return (
      <toastRegion.Context label={handle.props.label ?? "Notifications"} toaster={queue}>
        <section mix={[regionStyle, toastRegion.region()]}>
          <ToastList />
        </section>
      </toastRegion.Context>
    )
  }
})

export interface ToastTriggerProps extends Omit<ButtonProps, "invoke" | "mix"> {
  /** What pressing it shows. */
  toast: ToastMessage
  /** `css()` on a server page, anything in client code. */
  mix?: MixInput<HTMLButtonElement> | undefined
}

interface ToastTriggerEntryProps extends Omit<ToastTriggerProps, "mix"> {
  mix?: Crossing | undefined
}

/** The trigger's client entry: a `Button` that shows its toast. */
export const ToastTriggerEntry = clientEntry(
  import.meta.url,
  function ToastTriggerEntry(handle: Handle<ToastTriggerEntryProps>) {
    return () => {
      const { toast, mix, ...button } = handle.props

      return (
        <Button
          {...button}
          mix={[
            mix as MixInput<HTMLButtonElement> | undefined,
            on("click", () => {
              showToast(toast)
            }),
          ]}
        />
      )
    }
  },
)

/**
 * A button that shows a toast, for a server page; client code calls
 * `showToast()` instead. The toast shows in the page's `Toaster`.
 */
export function ToastTrigger(handle: Handle<ToastTriggerProps>) {
  return () => {
    const { mix, ...rest } = handle.props

    return <ToastTriggerEntry {...rest} mix={mix as Crossing | undefined} />
  }
}

/** Each look, for tests: a toast renders only once shown. Not published. */
export const toastLooks = { region: regionStyle, list: listStyle, shell: shellStyle }
