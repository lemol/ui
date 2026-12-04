# ui-remix on ui-sdk-remix: behaviour from there, style from here

Date: 2026-12-04
Status: step 1, the Menu spike, done — see *What the Menu spike found*; step 2 is next

## The decision

`@lemol/ui/remix` takes its interactive behaviour from
[ui-sdk-remix](https://github.com/lemol/ui-sdk-remix) and keeps everything
that makes it look like itself: elements, `css()` blocks, the `--ui-*` token
contract, motion tokens. ui-sdk-remix owns state, keyboard, focus, ARIA,
dismissal and form wiring. Where it lacks a behaviour one of our components
needs, the behaviour is built from its primitives — upstream in ui-sdk-remix
when it is generic, here only when it is specific to this design.

It replaces two rules:

- **"A page works before client JavaScript" is dropped.** It becomes "use the
  platform when possible": a native element or attribute still wins where it
  covers the need outright (a `<button>`, a link, `<meter>`, `<progress>`, a
  native input under a form control), but a component may need hydration to
  work, and an interactive one usually will.
- **The ladder's second rung is ui-sdk-remix, not `@remix-run/ui`.** No
  component used `@remix-run/ui`. ui-sdk-remix covers far more of the
  catalogue (menu, combobox, select, command, toast, tabs, field, slider, date
  picker, tree, preferences) and is shaped the same way: a `Context`, a mixin
  per part on an element the app writes, changes as bubbling DOM events.

### Why

The native-first design reached its limit where the platform stops: `Menu`
and `FacetFilter` have no arrow keys or typeahead, `CommandPalette` and
`LiveForm` are hand-written, and a combobox, select, slider or date picker
had no path at all short of hand-writing each. Holding pages working without
JavaScript was what kept those out, and the apps this package serves all run
the client anyway.

ui-sdk-remix fits the part we keep. Its parts are unstyled, carry
`data-slot`, and expose state as attributes (`data-state`, `data-open`,
`aria-expanded`, `data-checked`), which `css()` selectors read with no render
and before hydration. That is the same mechanism our blocks already use on
`[open]`, `:popover-open` and `:checked`, so the token contract and
principle 1 survive unchanged. Core also moves popups into the browser's top
layer itself, so overlays still rest on the platform for stacking and
light dismiss.

## How a component is built

1. Take the **mixin namespace**: `menu.trigger()`, `menu.item()` on
   elements written here. We own the tag, the markup and the class; the
   mixin owns the rest. The one exception is a popup's **content part**,
   which is ui-sdk-remix's content component (`MenuContent`,
   `PopoverContent`, `DialogContent`) with our styles through `mix`: on a
   sheet it moves the content into core's viewport part, which a
   hand-written wrapper cannot do without unbinding it (see *What the
   Popover step found*).
2. Style from **state attributes**, in the component's own `css()` blocks,
   reading only its own tokens. `[data-state="open"]` replaces
   `:popover-open`; `[aria-checked="true"]` replaces `:checked` where the
   control is no longer a native input.
3. **Motion stays tokenised.** Core waits for an exit animation before it
   unmounts (`onOpenChangeComplete` runs "after any animation"), so entry and
   exit move from `@starting-style` on `[open]` to the state attributes core
   writes. The spike confirms which attributes and whether
   `@starting-style` still applies.
4. **Never load `@ui-sdk/core/web.css`.** Its theme is written in `--ui-*`
   custom properties, the namespace of our own contract: loaded beside a
   theme, its `--ui-radius` and ours would fight. A test greps for it.

### The factories stay

`overlay()`, `popover()` and `menu()` keep their shape. Consumers call them
from about 160 files, and one takes `@lemol/ui` from its working tree rather
than a release, so the public API is the migration's fixed point and the
inside is what moves.

A factory now creates a ui-sdk **controller** where it used to mint a
`commandfor` pair. `Trigger` and the surface take the same controller, which
is how ui-sdk connects a part rendered outside its `Context`. That keeps the
rule principle 6 states — no hand-written id — and the one-name-per-page rule
the factories already had: a controller holds a single attached instance.

A controller is safe at module scope, where factories are called. It is a
proxy that attaches in the browser only, so server renders share nothing
through it; until its root is in the page, a part renders plainly.

## Costs, stated

- **Hydration.** An interactive component works once the page hydrates it,
  and not before. The spike settled who writes the islands: this package
  does. A factory's halves are client entries of their own, so a consumer
  writes none; its page needs only a browser entry that runs `run()`, and an
  asset server that serves `@lemol/ui`, `ui-sdk-remix` and `@ui-sdk/core`.
- **Dependencies.** `remix` stays the only peer. `ui-sdk-remix` and
  `@ui-sdk/core` become **dependencies**: consumers never import them, and
  core's renderer contract may change in any beta, so the pin is this
  package's to move. `@ui-sdk/core` is pinned to exactly the version
  ui-sdk-remix peers on, and `test/package.test.ts` holds the two together.
  ui-sdk-remix is not on npm, so it is a Git specifier: a commit on its
  `main` until it is tagged, then a tag (principle 8).
- **Bytes.** Core ships to the browser. Per-component entries
  (`ui-sdk-remix/menu`) keep it to what a page uses; the barrel rule this
  package already has for its own entry points applies to theirs.

## The catalogue

| Component | Becomes | Notes |
| --- | --- | --- |
| `Menu` / `menu()` | `menu` | Step 1, the spike. Gains arrow keys, typeahead, submenus, checkbox and radio items. |
| `Popover` / `popover()` | `popover` | Sheets via core's `presentation: "auto"`. |
| `Dialog` / `overlay()` | `dialog`, `alertDialog` | Gains a cancelable `onOpenChange`, so a dirty-form guard becomes possible. |
| Sheets | core's sheet presentation, `drawer` | `sheet/sheet.ts` shrinks to styling. |
| `FacetFilter` | `menu` (radio/checkbox items) | Choices stay links where they navigate. |
| `Disclosure` / `Accordion` | `collapsible`, `accordion` | The panel can animate, which `<details>` could not. |
| `Tabs` | `tabs` | In-page tabs become possible; route-link tabs stay links. |
| `TabBar` | unchanged | Route links. |
| `Field` | `field` + `input`, `textarea`, `select` | Validation messages from `field.error({ match })`. |
| `Checkbox`, `Radio`, `Switch` | `checkbox`, `radio`, `switch` | Each keeps its hidden native input for forms. |
| `SegmentedControl` | `segmented-control` | |
| `Toaster` / `toast()` | `toast` | Retires `--dismiss-toast`. |
| `CommandPalette` | `command` | Retires `--palette`. |
| `SchemeToggle`, `DensityToggle` | `preferences` + `toggle` | Retires `--set-scheme`, `--toggle-density` and, if nothing else needs it, `bootScript`'s attribute restore. |
| `CopyButton`, `LiveForm` | unchanged for now | `--copy`, `--live-submit` stay on the runtime until a mixin replaces them. |
| `Button`, `LinkButton`, `Pagination`, `Breadcrumbs`, `Meter`, `Progress`, layout, type, `Kbd`, `Badge`, `Callout`, `Table`, `Spinner`, `Skeleton`, `AppBar`, `Shortcut`, `ThemeStyle` | unchanged | The platform covers them. |

The compat shim and the capture-phase runtime stay while any
`command`/`commandfor` pair or `--` command remains, and are deleted with the
last one. Principles 5 and 6 are rewritten then, not before.

## Order

Each step is one change that leaves `bun run check` green here and every
consumer's checks green against it, updating a consumer's call sites in the
same step wherever the API moves.

1. **Spike: `Menu`.** Done; its answers are above. (The dependency, the
   boundary allow-list and the playground's `allowPackages` landed with this
   record.) Rebuild `menu()` on `menu` with a
   controller. Answer: the motion attributes, the server markup a factory's
   trigger renders outside its root, and what a consumer's page needs to
   hydrate it. Revise this record with the answers.
2. `Popover`, then `Dialog` and `overlay()`, then sheets.
3. `FacetFilter`.
4. `Disclosure` / `Accordion`, `Tabs`.
5. `Field`, then `Checkbox`, `Radio`, `Switch`, `SegmentedControl`.
6. `Toaster`, `CommandPalette`.
7. `SchemeToggle`, `DensityToggle`; then retire what is left of the runtime
   and the compat shim, and rewrite principles 5 and 6.

## What the Menu spike found

`menu()` was rebuilt on `ui-sdk-remix/menu` on 2026-12-04, with the public
shape unchanged except as noted. In Chromium it opens from its trigger into
the top layer, walks its rows by arrow key and by letter, reaches a disabled
row, follows a link row from the keyboard, closes on Escape and returns focus
to the trigger, with no page error. `test/browser/menu.browser.test.ts` holds
that.

1. **A factory's halves are two client entries that meet through a
   controller.** `Trigger` and `List` render `MenuTriggerEntry` and
   `MenuListEntry`, each given the factory's `name`. The module keeps one
   controller per name; both entries import the module, a browser loads it
   once, and so both reach the same controller. This is the pattern Remix's
   interactivity guide gives for sibling entries. It is the shape for
   `popover()` and `overlay()` too.
2. **Only `css()` crosses into a client entry.** An entry's props are
   serialised, and the browser throws on a serialised mixin that is not
   `css()` (`unserializableMixin` in the frame runtime). Children are props,
   so a row cannot attach `menu.item()` on the server. Instead `MenuItem`
   marks its element (`data-ui-menu-item`) and `List`, re-rendering in the
   browser, adds the mixin to each marked host element. Consequences:
   `MenuItem`'s `mix` takes `css()` only, and a row cannot hold behaviour of
   its own. (The entry halves first refused `mix`; the Dialog step let
   triggers take it again, `css()` on a server page, through an opaque
   `Crossing` type. And a dialog's trigger in a menu row turned out not to
   work at all: the row opens the dialog by name, through `opener` — see
   "What the Dialog step found".)
3. **A copied element must keep `mix` flat.** Remix flattens `mix` when JSX
   makes an element; an element copied by spread skips that, and a nested
   array fails with "Invalid mix prop".
4. **Motion maps cleanly.** Core sets `data-starting-style` and
   `data-ending-style` for one transition each and waits for the exit before
   it hides the element, so entry and exit are two selectors over the same
   tokens, with no `@starting-style` and no `allow-discrete`.
5. **Core owns placement.** It writes `position`, `inset`, `left` and `top`
   inline, flips on collision and sets `--anchor-width` and
   `--available-height` for CSS to read. `--ui-popover-anchor-gap` and
   `--ui-popover-position-area` no longer reach a menu: the gap is core's
   `sideOffset`, a number in pixels, which a token cannot set. Popover's step
   decides between reading the token at open and asking upstream to take a
   CSS length.
6. **A server-written `disabled` outlives hydration.** It kept core from
   focusing a disabled row. Rows are `aria-disabled` instead, which is what a
   menu's disabled rows should be anyway.
7. **A trigger outside its root renders plainly on the server**, with no
   `aria-haspopup` until it hydrates, as ui-sdk-remix documents.
8. **Sheets are not covered.** Core's sheet is a drawer with its own swipe
   and viewport part. Until the sheets step styles it, a menu stays a popover
   at every width: a regression on narrow screens.
9. **Upstream, found on the way.** ui-sdk-remix did not compile under this
   repository's `exactOptionalPropertyTypes` (62 errors). It ships TypeScript
   source, so every strict consumer type-checks it with its own flags. Fixed
   upstream in `d61a4ba`, which turns the flag on in its own tsconfig so it
   stays fixed, and which this package now pins. Separately,
   items that do attach `menu.item()` on the server all get the same id
   (`…-item-ui-sdk-ssr-mixin`); the rows here do not, but a part that renders
   on the server will.

## What the Full-migration decision changed

The spike's question 2 — a surface holding app content — has an answer,
from Remix's own serialiser: a component element in an entry's props is
rendered down to host markup on the server, so content crossing into a
server-rendered entry keeps its markup and its `css()` and loses any other
behaviour — an `on()`, a nested entry. Rendered *inside* another entry's
render instead, a nested entry is handed its parent's real elements and
works with anything; tested with an `on()` child.

So, decided 2026-12-04 over a hybrid that kept content-holding overlays
native: every behavioural component moves, and both halves of an overlay
are library client entries. On a server page a surface holds plain markup;
inside a consumer's client entry it holds anything. An overlay opened from
inside another's content on a server page — a menu row that opens a dialog —
uses a serialisable *opener* the Dialog step adds, rather than a nested
trigger.

A trap met on the way: two components with the same function name in one
module made hydration render an entry twice. Name components uniquely.

## What the Popover step found

1. **A sheet needs ui-sdk-remix's content component.** Core adds a viewport
   part around the content only while it presents as a sheet. Rendering that
   wrapper by hand re-parents the content after core has bound it, and the
   sheet opened but stayed `hidden`. Rendering the wrapper always and hiding
   it with `display: contents` fails too: core injects
   `@layer ui-sdk { :where([data-slot][hidden]) { display: none !important } }`
   ahead of this package's layer order, and for `!important` the first layer
   wins. `MenuContent` and `PopoverContent` do it right, styled through
   `mix`.
2. **`keepMounted` breaks the sheet** (no scrim, no docking), so a surface
   renders only while open: a closed one is not in the server markup, and its
   styles arrive when it first opens.
3. **A sheet is core's on a small touch screen** (`presentation: "auto"`),
   not under `sheetBreakpoint`. `sheetLook()` gives it this package's look
   under `[data-presentation="sheet"]`; `sheetRules()` stayed for
   `FacetFilter` until it moved.
4. **One name, one overlay.** `overlays.ts` keeps one controller per name
   for menus, popovers and dialogs alike, and throws when a name is asked to
   be two kinds — a mistake that used to be a silent duplicate id.
5. **A consumer's asset server mounts both packages.** The first consumer
   with explicit mounts failed to compile `@lemol/ui` until it mounted
   `ui-sdk-remix` and `@ui-sdk/core`.

## What the Dialog step found

1. **Content crossing into a server page's surface keeps only markup.** So
   the two parts that live inside content are attributes, not mixins:
   `Close` (`data-ui-closes`) and `opener` (`data-ui-opens`), acted on by one
   delegated, capturing click listener in `overlays.ts`. `opener` replaces a
   nested trigger for a dialog opened from a menu row; core still returns
   focus to the button that opened it. `Button` forwards `data-*` and
   `aria-haspopup` for them.
2. **A flattened entry reads no context.** Remix renders an entry's props
   down with no context chain, so a ui-sdk-remix part inside — a command
   palette's `ItemContext` — threw on the server even when the dialog sat in
   the consumer's own client entry, where the browser never uses those
   props. Remix marks such a render with the id `SERIALIZED`; `flattening()`
   reads it, every library entry holding a context renders a stand-in, and
   a test pins the detail.
3. **Core centres nothing.** The user agent centred a native `<dialog>`;
   the panel now centres itself under `data-presentation="dialog"`.
4. **`CommandPalette` moved now, not in step 6.** Its input carried an
   `attrs()` mixin into the dialog's content, which a server page loses, so
   it went onto `command` with the dialog: one data-driven client entry,
   core's filter in place of `match.ts`, the `--palette` command retired.

## What the FacetFilter step found

1. **A row's role is core's to write.** `menu.item()` sets
   `role="menuitem"` on the element as it mounts, over any role the markup
   gave it, so the choices are core's `radioItem()` in a `radioGroup()`, or
   `checkboxItem()` once more than one value is chosen: core writes
   `menuitemradio`/`menuitemcheckbox` and `aria-checked` itself. Enter on one
   still follows its link.
2. **A controlled radio group's `value` does not reach its items** when
   given through `menu.RadioGroupContext`; `defaultValue` does. The list
   remounts on every open, so a default is always the server's. Upstream bug
   to fix in ui-sdk-remix; a controlled checkbox item's `checked` works.
3. **One entry, both halves.** Trigger and list sit side by side, so one
   client entry draws both under one root and takes the facet's options as
   data. What the list holds is `FacetChoices`, plain markup a server test can
   render, given core's parts only inside the entry.
4. **The native sheet is gone.** FacetFilter was the last user of
   `sheetRules()`/`sheetMedia`; with them went three sheet tokens (backdrop,
   duration, easing) and `--ui-facet-surface-offset`, which core's placement
   replaced.

## Steps 4 and 5: kept native, for now

`Disclosure`/`Accordion` are `<details>`, and `Field`, `Checkbox`,
`Radio`, `Switch` and `SegmentedControl` are native controls: the platform
does each whole, with no script, and principle 3 is "use the platform when
possible". Moving them would buy panel animation and validation messages at
two costs this record's earlier steps measured: nothing works until the page
hydrates — a server form's checkbox would not check — and a disclosure's
content would cross into an entry and keep only its markup, as a menu's
does. Route-link `Tabs` stay links, as the catalogue says; in-page tabs are
a new component when something needs one. So these stay as they are. A
later step can still move one where its gain is named.

## What the Toaster step found

1. **A toast is data.** Core's toaster is a queue of title/description
   toasts rendered by one region, so `toast(name)` — a named, pre-rendered
   toast and its trigger — gave way to `Toaster` (the region, once per page),
   `ToastTrigger` (a server page's button) and `showToast()` (client code),
   meeting through one module-level queue. Nothing outside this package used
   `toast()`.
2. **The region is hidden while empty** (`popover="manual"`, in the top
   layer once a toast shows), so a test waits for it attached, not visible.
3. **`--dismiss-toast` is gone**, and with it `constants.ts`; the one-shot
   timer moved to `timer.ts` for `--copy`, its last user.

## Step 7: the toggles stay on the runtime, for now

ui-sdk-remix's `preferences` keeps a colour scheme on `data-color-scheme`,
with `"system"` as a third written value, and restores it with an inline
script of its own. This package's contract is `data-scheme`, light or dark,
absent for the system's, restored by `bootScript` before first paint, and
every document shell and app reads it. Moving `SchemeToggle` onto
`preferences` would change that design-wide contract to replace a ten-line
handler; `DensityToggle` would write `"comfortable"`, a state the schema
says is absent. And the runtime and the compat shim stay regardless, for
`CopyButton` and `LiveForm`, so the step could not retire them. So
`--set-scheme` and `--toggle-density` stay, and principles 5 and 6 are
rewritten to say the runtime is what is left: those two, `--copy` and
`--live-submit`.

## What the first consumer's migration found

1. **A kept controller leaked across server renders.** A surface's root
   attaches itself to its controller as it renders, so the first request's
   root reached every later request's trigger, which then rendered
   connected. On a server `controllerFor` now makes a fresh controller per
   call and keeps nothing.
2. **An opener closes the overlay it sits in** before the dialog opens, and
   leaves a link's modified click to the link.
3. **`defaultOpen`** on a dialog, for a refused form the server answers with
   its dialog open; **`align`** on `popover()`, for a menu on a row's
   trailing ⋯; and the overlay calls published from `remix/overlay`, so a
   client entry need not load the barrel for them.
4. **Remix mints a random id per render** for each client entry
   (`rmx:h:…`, the `rmx-data` keys) and ui-sdk-remix an id scope, so a
   consumer that compared two renders' markup compares them with those ids
   stripped.
5. **A name may change kind between pages.** The kind check that threw on
   a name drawn as two kinds outlived the page that drew it: a facet named
   the same is a menu of choices on one page and a popover round a form on
   another. A new kind now replaces the old, and the server checks nothing.
6. **A server page's row menus cost bytes.** Each surface's content crosses
   in `rmx-data` with its `css()` descriptors, so a table drawing one menu
   per row repeats them per row. A consumer's page budget is where it shows:
   a project's row menu crossed at 7.9 KB, its marks' data URIs on every
   entry, and put its page 30 KB over budget. Marking the entries with an
   attribute and drawing them from a rule on the table, which the server
   renders and nothing carries across, brought it to 2.2 KB. A surface stays
   in its place in the page, sheet or not, so such a rule reaches it;
   ui-sdk-remix's `Portal` moves it to `document.body` only where there is
   no top layer, below the baseline. The README says so beside `Surface`.

7. **Every page pays for core's module graph.** `@ui-sdk/core` ships
   unbundled: a page that reaches it lists about 180 of its modules in the
   asset server's import map, 22.6 KB of HTML on every page whatever it
   draws, and fetches them on a cold load. It is the larger part of what
   the first consumer's HTML budgets missed by. A bundled core — upstream,
   or one built by a consumer's asset step — would take it back to a few
   entries; until then a consumer budgets for it.
8. **A redraw pairs client entries in source order.** Remix diffs a frame
   reload's or an intercepted navigation's HTML into the page, and repeated
   boundaries of one client entry are matched in source order: `key` does
   not reach the diff, only an element's `data-rmx-key` does. A redraw that
   dropped one of several sibling dialogs while a later one was open drew
   the open one with its neighbour's title. Every factory now wraps its
   entries in a keyed, box-less `span` (`keyed.tsx`); the dialog page's
   knob reproduces the case in a browser test.

## Tests

Server-render tests stay, one per component, and still check the token
contract. Browser tests stop being "only the runtime behaviours": each
migrated component gets one smoke test that it opens, moves focus and closes
in the playground, proving the wiring. ui-sdk-remix tests the behaviour
itself. The playground's `?nojs` switch goes once nothing is meant to work
without JavaScript; `?compat` goes with the shim.
