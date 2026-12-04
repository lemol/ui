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
 */
export const sheetLook = (pad: string): Styles =>
  under('&[data-presentation="sheet"]', {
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
  })
