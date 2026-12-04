import { css } from "remix/component"
import { Row } from "../row/row.tsx"
import { FacetFilter } from "./facet-filter.tsx"

/** Primitives, not tokens: a demo is a page, not a component. */
const label = css({
  fontSize: "var(--fs-xs)",
  color: "var(--ink-subtle)",
  marginBlockEnd: "var(--sp-2)",
})

const group = css({ marginBlockEnd: "var(--sp-6)" })

export function FacetFilterDemo() {
  return () => (
    <>
      <p mix={label}>
        facet filter: a dashed facet, one with a value chosen, and one holding a form
      </p>
      <div mix={group}>
        <Row gap={2}>
          <FacetFilter
            label="Status"
            name="demo-facet-status"
            options={[
              { value: "open", label: "Open", href: "?status=open", count: 48 },
              { value: "done", label: "Done", href: "?status=done", count: 312 },
            ]}
          />
          <FacetFilter
            clear="?"
            label="Project"
            name="demo-facet-project"
            options={[
              { value: "acme", label: "acme", href: "?", selected: true, count: 31 },
              { value: "demo", label: "demo", href: "?project=demo", count: 12 },
            ]}
          />
          <FacetFilter
            clear="?"
            label="Owner"
            name="demo-facet-owner"
            options={[
              { value: "ana", label: "ana", href: "?owner=bo", selected: true },
              { value: "bo", label: "bo", href: "?owner=ana", selected: true },
              { value: "cy", label: "cy", href: "?owner=ana,bo,cy" },
            ]}
          />
          <FacetFilter label="Tag" name="demo-facet-tag">
            <form method="get">
              <input aria-label="Tag" name="tag" placeholder="Any tag" />
            </form>
          </FacetFilter>
        </Row>
      </div>
    </>
  )
}
