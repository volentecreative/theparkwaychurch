# The Parkway Church

Webflow site: "The Parkway Church" (site id `6ae39f44caeb8961bb5ee070`).

## Publishing

Until the custom domain is connected, every publish goes to staging only:
`publish_site` with `publishToWebflowSubdomain: true` and `customDomains: []`
(the-parkway-church.webflow.io). Remove this rule once the domain is live.

## Class names

Client-First folders name what a block does, not the page it was first built
on: `page-nav_`, `lead-statement_`, `pagination_`. A page prefix (`home-`,
`sundays-`, `leadership_`) is only for a block used on that page alone; once a
second page uses it, rename the folder. `node scripts/check-class-names.mjs`
flags any page-named class found on another page.

Name a class for its job, never its spot: `stack-large`, not `aside_layout
is-stacked`; `section_intro`, not `section_home-about`. Before making a class,
look for a utility or an existing block that already does the job. Use flex
for rows and stacks; use grid only for a real two-way layout.

## Gutters are variables

Two Layout variables, never a typed number: `padding-global`
(`clamp(1rem, 4vw, 2.5rem)`) is the gutter between content and the screen edge;
`padding-inset` (1rem) is how far edge-to-edge cards (photo hero, nav pill) sit
from the screen edge. Use `--nav-shown` to keep sticky things below the nav.

## Scripts hook onto attributes

Scripts find elements by `vci-` attributes (or `fs-` for Finsweet), never by
class, so classes can be renamed freely. State classes the scripts add
(`is-active`, `is-visible`, `w-*`) are the only classes allowed in selectors.
`npm run check` fails on any other class selector.

`set_attributes` replaces an element's whole attribute list: re-send the ones
you keep. Designer's "Clean up unused styles" deletes state classes the scripts
add at runtime, so re-create any it removes.

## Every breakpoint

A page is done only when it works at 390, 768, and 991 wide, not just desktop.
Run `npm run check:responsive` after publishing, then look at screenshots at
those widths before reporting anything as fixed. Rules that kept breaking:

- Keep the heading before its content in the markup. Don't use `order` to move
  text on phones; only images may be reordered.
- A desktop `max-width` or fixed column count needs a tablet reset, or text
  runs 150 characters a line and rows of 4 orphan an item. Tablets get 2
  columns; steps and timelines stack below 992.
- Nothing may be wider than the screen. An `<svg>` without a size is 300px
  wide. Overflow also makes the drawer scroll lock shift the page.
- Long lists of controls (filters, page nav) go in a drawer or menu on phones.
- Build a phone-only change as a combo class whose base is empty and whose
  rules are set at the small breakpoint, so desktop is untouched.
- Corner art (the kids ribbon) must never sit on top of text; on phones it
  moves to the bottom corner.
- Never put `vci-reveal` on a rounded `overflow: hidden` box that holds parallax
  media: Chrome drops the corner clip until a resize. Turn the reveal off on the
  box (`vci-reveal="false"`); don't patch corners with `clip-path`.
- The API can set variant style overrides (set_variant_styles) but can't add or
  move elements inside a component's slot; do that in the Designer.
- One dropdown per choice: when a component needs two (Color and Size), nest an
  inner component for one and expose its variant as a prop, like `cta` > `cta_layout`.
