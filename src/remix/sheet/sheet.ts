import type { css } from "remix/component"

type Styles = Parameters<typeof css>[0]

/** A block under a selector only known at the call, which a literal key cannot name. */
const under = (selector: string, rules: Styles): Styles => ({ [selector]: rules }) as Styles

/**
 * The width under which an app's own pages switch to their phone layout.
 * Overlays no longer read it: ui-sdk-remix decides when one is a sheet
 * (`presentation: "auto"`, a small touch screen).
 *
 * Not a token, and it cannot be one: every token is emitted as a custom
 * property, and a media condition cannot read `var()`.
 */
export const sheetBreakpoint = "40rem"

/**
 * A sheet's look, for an overlay ui-sdk-remix presents as one: core decides
 * when (`presentation: "auto"`, a small touch screen), places it, slides it
 * and lets a swipe dismiss it, and marks it `data-presentation="sheet"`.
 * What is left here is how it looks there — the screen's width, opaque, its
 * top corners rounded, its foot clear of the home indicator — so nothing
 * here positions it or moves it.
 *
 * `pad` is the inline padding the overlay already keeps, which the sheet
 * adds the home indicator's inset to at its foot.
 *
 * The dimming behind a sheet with no backdrop part of its own — a menu's, a
 * popover's — is core's: the `::backdrop` of the viewport it wraps the sheet
 * in, coloured by `--sheet-backdrop`, which core reads from the overlay
 * itself as it presents it. So that property is set here on the overlay,
 * outside the sheet block: the read can come before the attribute. A dialog
 * has its own backdrop, so core leaves its viewport clear and this is unread.
 */
export const sheetLook = (pad: string): Styles => ({
  "--sheet-backdrop": "var(--ui-sheet-backdrop-bg)",
  ...under('&[data-presentation="sheet"]', {
    inlineSize: "100%",
    maxInlineSize: "100%",
    maxBlockSize: "calc(100dvh - var(--ui-sheet-inset) - env(safe-area-inset-top))",
    overflow: "auto",
    overscrollBehavior: "contain",
    borderInlineWidth: "0",
    borderBlockEndWidth: "0",
    borderStartStartRadius: "var(--ui-sheet-radius)",
    borderStartEndRadius: "var(--ui-sheet-radius)",
    borderEndStartRadius: "0",
    borderEndEndRadius: "0",
    paddingBlockEnd: `calc(${pad} + env(safe-area-inset-bottom))`,
    opacity: 1,
  }),
})
