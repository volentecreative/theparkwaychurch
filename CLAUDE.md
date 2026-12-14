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
