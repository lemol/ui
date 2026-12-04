import { clientEntry, type Handle, type MixInput, type RemixNode } from "remix/component"
import { createMenuController, MenuContent, menu as menuParts } from "ui-sdk-remix/menu"
import {
  createPopoverController,
  PopoverContent,
  popover as popoverParts,
} from "ui-sdk-remix/popover"
import { css } from "../css.ts"
import { flattening } from "../flattening.ts"
import { Keyed } from "../keyed.tsx"
import { controllerFor, type Crossing, overlayAttribute } from "../overlays.ts"
import { sheetLook } from "../sheet/sheet.ts"

/**
 * One facet of a filtered collection, as a data table's toolbar draws it: a
 * dashed button naming what it narrows by, which shows the chosen value once
 * there is one and opens the choices.
 *
 * Each choice is a link to the page's own URL with that value set, written by
 * the server, so choosing is a navigation the browser already knows how to
 * make and the runtime can make in place: no client state, nothing to submit.
 * A facet a list cannot enumerate, such as a free-text tag, passes a form of
 * its own as children instead of options.
 *
 * Behaviour is ui-sdk-remix's: a `menu` over the choices — arrow keys,
 * typeahead, Enter follows the link — or a `popover` round the form. One
 * client entry draws the trigger and the list together, so they share a root
 * and no name needs writing twice. The trigger is a plain `<button>` rather
 * than a `Button`: its dashed edge is a border style `Button` declares itself,
 * which `mix` cannot reliably override.
 */
export interface FacetOption {
  readonly value: string
  readonly label: RemixNode
  /** The page's URL with this value chosen (or, for the chosen one, cleared). */
  readonly href: string
  readonly selected?: boolean | undefined
  /** A drawn mark before the label, hidden from assistive technology by the caller. */
  readonly icon?: RemixNode | undefined
  /** How many the value would leave, dim at the row's end. */
  readonly count?: number | string | undefined
}

const duration = "var(--ui-facet-transition-duration)"
const timing = `${duration} var(--ui-facet-transition-easing)`
const enter = "0 calc(var(--ui-facet-enter-offset) * -1)"

const triggerStyle = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "var(--ui-facet-gap)",
  blockSize: "var(--ui-facet-height)",
  paddingInline: "var(--ui-facet-pad-x)",
  borderStyle: "dashed",
  borderWidth: "var(--ui-facet-border-width)",
  borderColor: "var(--ui-facet-border)",
  borderRadius: "var(--ui-facet-radius)",
  background: "var(--ui-facet-bg)",
  color: "var(--ui-facet-ink)",
  fontFamily: "inherit",
  fontSize: "var(--ui-facet-font-size)",
  fontWeight: "var(--ui-facet-font-weight)",
  whiteSpace: "nowrap",
  cursor: "pointer",
  transitionProperty: "background, border-color",
  transitionDuration: "var(--ui-facet-transition-duration)",
  transitionTimingFunction: "var(--ui-facet-transition-easing)",
  "&:hover": { background: "var(--ui-facet-bg-hover)" },
  "&[data-facet-active]": {
    borderStyle: "solid",
    borderColor: "var(--ui-facet-active-border)",
    background: "var(--ui-facet-active-bg)",
  },
  "& > svg": {
    inlineSize: "var(--ui-facet-icon-size)",
    blockSize: "var(--ui-facet-icon-size)",
    color: "var(--ui-facet-icon-ink)",
    flexShrink: "0",
  },
})

/** The rule between the facet's name and its chosen value. */
const separatorStyle = css({
  alignSelf: "stretch",
  marginBlock: "var(--ui-facet-gap)",
  marginInline: "var(--ui-facet-gap)",
  borderInlineStartStyle: "solid",
  borderInlineStartWidth: "var(--ui-facet-border-width)",
  borderInlineStartColor: "var(--ui-facet-separator)",
})

const valueStyle = css({
  paddingInline: "var(--ui-facet-value-pad-x)",
  borderRadius: "var(--ui-facet-value-radius)",
  background: "var(--ui-facet-value-bg)",
  color: "var(--ui-facet-value-ink)",
})

/**
 * The list. Placement and the top layer are core's: it writes `position`,
 * `inset`, `left` and `top` inline as it opens, so nothing here sets them.
 * `display` is set only where the list is not `hidden`, because core keeps a
 * closing list in the page with `hidden`. Entry and exit are core's
 * `data-starting-style` and `data-ending-style`, each set for one transition.
 * On a small touch screen core presents the list as a sheet.
 */
const surfaceStyle = css({
  minInlineSize: "var(--ui-facet-surface-min-inline-size)",
  maxInlineSize: "var(--ui-facet-surface-max-inline-size)",
  padding: "var(--ui-facet-surface-pad)",
  borderStyle: "solid",
  borderWidth: "var(--ui-facet-border-width)",
  borderColor: "var(--ui-facet-surface-border)",
  borderRadius: "var(--ui-facet-surface-radius)",
  background: "var(--ui-facet-surface-bg)",
  color: "var(--ui-facet-surface-ink)",
  boxShadow: "var(--ui-facet-surface-shadow)",
  outline: "none",
  transition: `opacity ${timing}, translate ${timing}`,
  "&:not([hidden])": { display: "grid" },
  "&[data-starting-style], &[data-ending-style]": { opacity: 0, translate: enter },
  ...sheetLook("var(--ui-facet-surface-pad)"),
})

const optionStyle = css({
  display: "flex",
  alignItems: "center",
  gap: "var(--ui-facet-option-gap)",
  paddingInline: "var(--ui-facet-option-pad-x)",
  paddingBlock: "var(--ui-facet-option-pad-y)",
  borderRadius: "var(--ui-facet-option-radius)",
  color: "var(--ui-facet-option-ink)",
  fontSize: "var(--ui-facet-font-size)",
  textDecoration: "none",
  whiteSpace: "nowrap",
  outline: "none",
  // Core's highlight, which follows the pointer and the arrow keys alike.
  "&[data-highlighted]": { background: "var(--ui-facet-option-bg-hover)" },
})

/** The tick box: empty, or filled with a tick for the chosen value. */
const checkStyle = css({
  display: "inline-grid",
  placeItems: "center",
  flexShrink: "0",
  inlineSize: "var(--ui-facet-icon-size)",
  blockSize: "var(--ui-facet-icon-size)",
  borderStyle: "solid",
  borderWidth: "var(--ui-facet-border-width)",
  borderColor: "var(--ui-facet-check-border)",
  borderRadius: "var(--ui-facet-check-radius)",
  "&[data-checked]": {
    borderColor: "var(--ui-facet-check-bg-on)",
    background: "var(--ui-facet-check-bg-on)",
    color: "var(--ui-facet-check-ink-on)",
  },
})

const countStyle = css({
  marginInlineStart: "auto",
  paddingInlineStart: "var(--ui-facet-option-gap)",
  color: "var(--ui-facet-option-count-ink)",
  fontVariantNumeric: "tabular-nums",
})

/**
 * The rule above *Clear*. `margin-inline: 0` because an `<hr>` keeps the
 * user agent's `auto` there, and a grid item with auto inline margins is as
 * wide as its content, which for an `<hr>` is nothing.
 */
const ruleStyle = css({
  marginBlock: "var(--ui-facet-surface-pad)",
  marginInline: "0",
  borderStyle: "none",
  borderBlockStartStyle: "solid",
  borderBlockStartWidth: "var(--ui-facet-border-width)",
  borderBlockStartColor: "var(--ui-facet-rule)",
})

/** A circled plus: what a facet with nothing chosen offers. */
/**
 * The plus in a circle, as one path: the circle is two arcs, and the stroke
 * is set once on the `<svg>`. A toolbar draws one per facet on every page.
 */
function PlusMark() {
  return () => (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-width="1.5"
      viewBox="0 0 16 16"
    >
      <path d="M8 1.75a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 1 0 0-12.5M8 5.25v5.5M5.25 8h5.5" />
    </svg>
  )
}

function Tick() {
  return () => (
    <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
      <path
        d="M3.5 8.5 6.5 11.5 12.5 4.5"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2"
      />
    </svg>
  )
}

export interface FacetFilterProps {
  /**
   * Keys the facet's behaviour, as `menu()`'s name does: unique on the page
   * and the same on every render — derive it from the facet, never from a
   * counter.
   */
  readonly name: string
  /** What the facet narrows by: *Status*, *Project*. */
  readonly label: string
  /** The trigger's mark; the circled plus when absent. */
  readonly icon?: RemixNode | undefined
  /** The choices, as links. */
  readonly options?: ReadonlyArray<FacetOption> | undefined
  /** What the trigger shows once chosen, when it is not an option's label: a typed tag. */
  readonly value?: RemixNode | undefined
  /** Where *Clear* goes: the page's URL without this facet. Absent while nothing is chosen. */
  readonly clear?: string | undefined
  /** The word on the clear link; *Clear filter* by default. */
  readonly clearLabel?: string | undefined
  /** In place of options, or after them: a form of the facet's own. */
  readonly children?: RemixNode | undefined
  /**
   * Adds properties FacetFilter does not declare, to the trigger: `css()` on
   * a server page, anything in client code.
   */
  readonly mix?: MixInput<HTMLButtonElement> | undefined
}

interface FacetFilterEntryProps extends Omit<FacetFilterProps, "mix"> {
  readonly mix?: Crossing | undefined
}

interface FacetChoicesProps {
  readonly options?: ReadonlyArray<FacetOption> | undefined
  readonly clear?: string | undefined
  readonly clearLabel?: string | undefined
  readonly children?: RemixNode | undefined
  /** Each row's behaviour: core's radio or checkbox item, writing its role and state. */
  readonly item?: ((option: FacetOption) => MixInput<HTMLAnchorElement>) | undefined
  /** The way back's behaviour. */
  readonly clearItem?: MixInput<HTMLAnchorElement> | undefined
  /** Wraps the rows: the radio group they belong to, when they are radios. */
  readonly group?: ((rows: RemixNode) => RemixNode) | undefined
}

/**
 * What the list holds, as it renders once open: a link per value, the
 * facet's own form, and the way back under a rule. Plain markup until the
 * entry hands it core's parts, which write each row's role and checked state.
 */
export function FacetChoices(handle: Handle<FacetChoicesProps>) {
  return () => {
    const { options = [], clear, clearLabel, children, item, clearItem, group } = handle.props

    const rows = options.map((option) => (
      <a href={option.href} key={option.value} mix={[optionStyle, item?.(option)]}>
        <span data-checked={option.selected === true ? "" : undefined} mix={checkStyle}>
          {option.selected === true ? <Tick /> : null}
        </span>
        {option.icon}
        <span>{option.label}</span>
        {option.count === undefined ? null : <span mix={countStyle}>{option.count}</span>}
      </a>
    ))

    return (
      <>
        {options.length === 0 ? null : group === undefined ? rows : group(rows)}
        {children}
        {clear === undefined ? null : (
          <>
            <hr mix={ruleStyle} />
            <a href={clear} mix={[optionStyle, clearItem]}>
              {clearLabel ?? "Clear filter"}
            </a>
          </>
        )}
      </>
    )
  }
}

/** The list's shell, for tests: it renders only while open. Not published. */
export const facetSurfaceStyle = surfaceStyle

/** The facet's client entry: its trigger and its list, under one root. */
export const FacetFilterEntry = clientEntry(
  import.meta.url,
  function FacetFilterEntry(handle: Handle<FacetFilterEntryProps>) {
    return () => {
      const {
        name,
        label,
        icon,
        options = [],
        value,
        clear,
        clearLabel,
        children,
        mix,
      } = handle.props

      // With no options the list holds the facet's own form, so it is a
      // dialog named for the facet rather than a menu.
      const form = options.length === 0
      const chosen = options.filter((option) => option.selected === true)
      // A radio group holds one value; a facet showing several is a set of
      // checks. Either way the server says what is chosen, and choosing is
      // the link's navigation.
      const checks = chosen.length > 1
      const shown =
        value ??
        (chosen.length > 2
          ? `${chosen.length} selected`
          : chosen.length > 0
            ? chosen.map((option) => option.label)
            : undefined)

      const active = shown !== undefined

      const face = (
        <>
          {icon ?? <PlusMark />}
          <span>{label}</span>
          {active ? (
            <>
              <span aria-hidden="true" mix={separatorStyle} />
              {Array.isArray(shown) ? (
                shown.map((part, index) => (
                  <span key={index} mix={valueStyle}>
                    {part}
                  </span>
                ))
              ) : (
                <span mix={valueStyle}>{shown}</span>
              )}
            </>
          ) : null}
        </>
      )

      const triggerProps = {
        "data-facet": name,
        "data-facet-active": active ? "" : undefined,
        type: "button" as const,
      }

      const own = mix as MixInput<HTMLButtonElement> | undefined

      // Rendered down for another entry's props, which the browser replaces.
      if (flattening(handle)) {
        return (
          <button {...triggerProps} mix={[triggerStyle, own]}>
            {face}
          </button>
        )
      }

      if (form) {
        const controller = controllerFor("popover", name, () => createPopoverController())

        return (
          <popoverParts.Context controller={controller} presentation="auto">
            <button
              {...triggerProps}
              aria-haspopup="dialog"
              mix={[triggerStyle, own, popoverParts.trigger({ controller })]}
            >
              {face}
            </button>
            <PopoverContent
              {...{ [overlayAttribute]: name }}
              align="start"
              aria-label={label}
              mix={surfaceStyle}
            >
              <FacetChoices clear={clear} clearLabel={clearLabel}>
                {children}
              </FacetChoices>
            </PopoverContent>
          </popoverParts.Context>
        )
      }

      const controller = controllerFor("menu", name, () => createMenuController())

      return (
        <menuParts.Context controller={controller} presentation="auto">
          <button {...triggerProps} mix={[triggerStyle, own, menuParts.trigger({ controller })]}>
            {face}
          </button>
          <MenuContent
            {...{ [overlayAttribute]: name }}
            align="start"
            aria-label={label}
            mix={surfaceStyle}
          >
            <FacetChoices
              clear={clear}
              clearLabel={clearLabel}
              clearItem={menuParts.item({ value: "\u0000clear" })}
              group={(rows) =>
                checks ? (
                  rows
                ) : (
                  // `defaultValue`: core ignores a controlled `value` given
                  // here, and the list remounts on every open, so its default
                  // is always the server's.
                  <menuParts.RadioGroupContext
                    defaultValue={chosen[0]?.value ?? null}
                    name={`${name}-choice`}
                  >
                    <div mix={menuParts.radioGroup()}>{rows}</div>
                  </menuParts.RadioGroupContext>
                )
              }
              item={(option) =>
                checks
                  ? menuParts.checkboxItem({
                      value: option.value,
                      checked: option.selected === true,
                      closeOnSelect: true,
                    })
                  : menuParts.radioItem({ value: option.value, closeOnSelect: true })
              }
              options={options}
            >
              {children}
            </FacetChoices>
          </MenuContent>
        </menuParts.Context>
      )
    }
  },
)

export function FacetFilter(handle: Handle<FacetFilterProps>) {
  return () => {
    const { mix, ...rest } = handle.props

    return (
      <Keyed id={`ui-facet:${rest.name}`}>
        <FacetFilterEntry key={rest.name} {...rest} mix={mix as Crossing | undefined} />
      </Keyed>
    )
  }
}
