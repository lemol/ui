import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative, resolve, sep } from "node:path"
import { Glob } from "bun"

const root = resolve(import.meta.dir, "..")
const srcRoot = join(root, "src")
const harnesses = [resolve(import.meta.dir, "render.ts"), resolve(import.meta.dir, "styles.ts")]

// The dependency graph from docs/architecture.md, now as layers inside one
// package. Each layer may import its own files under src/<layer>/, plus the
// specifiers listed here. An entry matches exactly or as a prefix, so
// "remix/component" also allows "remix/component/server"; one ending in "/"
// matches only below it, so "ui-sdk-remix/" allows "ui-sdk-remix/menu" and
// not the package's barrel.
//
// design allows nothing: it is strings and data, and the day it knows about a
// renderer is the day a future opentui layer cannot reuse it.
const allowed: Record<string, string[]> = {
  design: [],
  // ui-sdk-remix by a component's own entry only: the bare barrel is not on
  // the list, so a component cannot put every primitive in the page.
  remix: ["remix/component", "ui-sdk-remix/", "@ui-sdk/core"],
  mini: ["remix/component"],
  pwa: [],
}

// Which layers each one may reach, and in which direction. Collapsing three
// packages into one turned these edges from `dependencies` into relative
// imports, so the check that used to be "does package.json record it" is now
// "does it go through a published entry point" — see entriesOf below.
const reachable: Record<string, string[]> = {
  design: [],
  remix: ["design"],
  mini: ["design", "remix"],
  pwa: [],
}

// The imports the spec names, denied even if an allow-list above grows to cover
// one. These are what "runs in SPA mode" rules out. A ":" suffix denies a scheme.
const denied = [
  "node:",
  "bun",
  "bun:",
  "effect",
  "remix/router",
  "remix/routes",
  "remix/assets",
  "remix/spa",
]

// Tests live beside the component they cover, so they need the runner and the
// shared server-render harness. Nothing else in src may reach for either.
const testPackages = ["bun:test"]

const isTest = (file: string) => file.includes(".test.")

type Manifest = { exports: Record<string, string> }
const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as Manifest

/**
 * The files the exports map publishes, grouped by layer. A layer's entry points
 * are its whole surface: reaching past one from another layer would import a
 * file no consumer can import, which is how the design/renderer split rots.
 */
const entriesOf = (): Map<string, Set<string>> => {
  const byLayer = new Map<string, Set<string>>()

  for (const target of Object.values(manifest.exports)) {
    const absolute = resolve(root, target)
    const inside = relative(srcRoot, absolute)

    if (inside.startsWith("..")) continue

    const layer = inside.split(sep)[0] ?? ""
    const set = byLayer.get(layer) ?? new Set<string>()

    set.add(absolute)
    byLayer.set(layer, set)
  }

  return byLayer
}

const entries = entriesOf()

const importPattern =
  /(?:^|[\s;])(?:import|export)\s+(?:type\s+)?(?:[\w*{}\s,$]+\s+from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g

const specifiersOf = (source: string): string[] =>
  [...source.matchAll(importPattern)].map((match) => match[1] ?? match[2] ?? "")

const matches = (entry: string, specifier: string) => {
  if (entry.endsWith(":")) return specifier.startsWith(entry)

  if (entry.endsWith("/")) return specifier.startsWith(entry) && specifier.length > entry.length

  return specifier === entry || specifier.startsWith(`${entry}/`)
}

/** Returns a message for each import in `source` that breaks the rules. `file` is relative to src. */
export const violations = (file: string, source: string): string[] => {
  const layer = file.split(sep)[0] ?? ""
  const allow = allowed[layer]
  const reach = reachable[layer]

  if (allow === undefined || reach === undefined) return [`${file}: not inside a known layer`]

  return specifiersOf(source).flatMap((specifier) => {
    if (specifier.startsWith(".")) {
      const target = resolve(srcRoot, dirname(file), specifier)

      if (harnesses.includes(target)) {
        return isTest(file) ? [] : [`${file}: runtime code imports the test harness (${specifier})`]
      }

      const inside = relative(srcRoot, target)

      if (inside.startsWith("..")) return [`${file}: imports ${specifier}, outside src`]

      const other = inside.split(sep)[0] ?? ""

      if (other === layer) return []

      if (!reach.includes(other)) return [`${file}: ${layer} must not import ${other}`]

      // A layer is reached only where the exports map publishes it, so
      // package.json still records every edge in the graph.
      if (!entries.get(other)?.has(target)) {
        return [`${file}: imports ${specifier}, which ${other} does not export`]
      }

      return []
    }

    if (isTest(file) && testPackages.includes(specifier)) return []

    if (denied.some((entry) => matches(entry, specifier))) {
      return [`${file}: ${specifier} is not SPA-safe`]
    }

    if (allow.some((entry) => matches(entry, specifier))) return []

    return [`${file}: ${layer} must not import ${specifier}`]
  })
}

const sourceFiles = () =>
  ["*/**/*.ts", "*/**/*.tsx"].flatMap((pattern) => [
    ...new Glob(pattern).scanSync({ cwd: srcRoot, onlyFiles: true }),
  ])

// The proof kit is a dev-only workspace member that pins `effect`. Neither the
// package nor the catalogue it serves may reach it, by path or by name.
const kitRoot = join(root, "proof")
const kitPackages = ["@lemol/proof", "@lemol/ui-proof"]

/** Returns a message for each import in `source` that reaches the proof kit. `file` is relative to the root. */
export const kitImports = (file: string, source: string): string[] =>
  specifiersOf(source).flatMap((specifier) => {
    if (specifier.startsWith(".")) {
      const target = relative(kitRoot, resolve(root, dirname(file), specifier))

      return target.startsWith("..") ? [] : [`${file}: imports the proof kit (${specifier})`]
    }

    return kitPackages.some((entry) => matches(entry, specifier))
      ? [`${file}: imports ${specifier}, the proof kit`]
      : []
  })

const servedFiles = () =>
  ["src", "apps"].flatMap((dir) =>
    [...new Glob("**/*.{ts,tsx}").scanSync({ cwd: join(root, dir), onlyFiles: true })]
      .filter((file) => !file.split(sep).includes("node_modules"))
      .map((file) => join(dir, file)),
  )

describe("the SPA import boundary", () => {
  // A layer missing from `allowed` would otherwise be checked against nothing.
  test("covers every layer under src", () => {
    const dirs = readdirSync(srcRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()

    expect(dirs).toEqual(Object.keys(allowed).sort())
  })

  // The graph is only enforceable where the exports map names a way in.
  test("gives every reachable layer at least one entry point", () => {
    for (const layer of new Set(Object.values(reachable).flat())) {
      expect([layer, entries.get(layer)?.size ?? 0]).not.toEqual([layer, 0])
    }
  })

  test("every source file imports only what the graph allows", () => {
    const files = sourceFiles()

    expect(files.length).toBeGreaterThan(0)
    const found = files.flatMap((file) =>
      violations(file, readFileSync(join(srcRoot, file), "utf8")),
    )

    expect(found).toEqual([])
  })

  // The rules are only worth having if they fail, so each one is shown failing.
  describe("the checker", () => {
    const at = (...parts: string[]) => join(...parts)

    test("rejects the server-only imports in every layer", () => {
      const source = [
        'import { readFile } from "node:fs/promises"',
        'import { Glob } from "bun"',
        'import { Database } from "bun:sqlite"',
        'import { Effect } from "effect"',
        'import { createRouter } from "remix/router"',
        'import { routes } from "remix/routes"',
        'import { assets } from "remix/assets"',
        'import { run } from "remix/spa"',
      ].join("\n")

      for (const layer of Object.keys(allowed)) {
        const file = at(layer, "index.ts")

        expect(violations(file, source)).toEqual([
          `${file}: node:fs/promises is not SPA-safe`,
          `${file}: bun is not SPA-safe`,
          `${file}: bun:sqlite is not SPA-safe`,
          `${file}: effect is not SPA-safe`,
          `${file}: remix/router is not SPA-safe`,
          `${file}: remix/routes is not SPA-safe`,
          `${file}: remix/assets is not SPA-safe`,
          `${file}: remix/spa is not SPA-safe`,
        ])
      }
    })

    test("allows remix/component, its subpaths and relative files", () => {
      const source = [
        'import type { RemixNode } from "remix/component"',
        'import { css } from "remix/component"',
        'import { renderToString } from "remix/component/server"',
        'export * from "./tokens.ts"',
        'import { buttonTokens } from "../button/tokens.ts"',
      ].join("\n")

      expect(violations(at("remix", "dialog", "dialog.tsx"), source)).toEqual([])
    })

    test("lets remix reach ui-sdk-remix by a component's entry, never its barrel", () => {
      const file = at("remix", "menu", "menu.tsx")
      const source = [
        'import { menu } from "ui-sdk-remix/menu"',
        'import { createLocalStorage } from "@ui-sdk/core"',
        'import type { MenuState } from "@ui-sdk/core/menu"',
      ].join("\n")

      expect(violations(file, source)).toEqual([])
      expect(violations(file, 'import { menu } from "ui-sdk-remix"')).toEqual([
        `${file}: remix must not import ui-sdk-remix`,
      ])
      expect(
        violations(at("mini", "shell.tsx"), 'import { menu } from "ui-sdk-remix/menu"'),
      ).toEqual([`${at("mini", "shell.tsx")}: mini must not import ui-sdk-remix/menu`])
    })

    test("keeps design renderer-agnostic", () => {
      const file = at("design", "css", "emit.ts")

      expect(violations(file, 'import { css } from "remix/component"')).toEqual([
        `${file}: design must not import remix/component`,
      ])
      expect(violations(file, 'import { theme } from "../theme.ts"')).toEqual([])
    })

    test("lets each layer import only the ones below it", () => {
      const design = 'import { v } from "../design/index.ts"'
      const remix = 'import { Button } from "../remix/index.ts"'

      expect(violations(at("mini", "shell.tsx"), `${design}\n${remix}`)).toEqual([])
      expect(violations(at("remix", "theme-style.tsx"), design)).toEqual([])
      expect(
        violations(at("remix", "theme-style.tsx"), 'import { m } from "../mini/index.ts"'),
      ).toEqual([`${at("remix", "theme-style.tsx")}: remix must not import mini`])
      expect(violations(at("design", "theme.ts"), 'import { R } from "../remix/index.ts"')).toEqual(
        [`${at("design", "theme.ts")}: design must not import remix`],
      )
    })

    test("sends cross-layer imports through a published entry point", () => {
      const file = at("remix", "button", "button.tsx")

      expect(violations(file, 'import { v } from "../../design/ref.ts"')).toEqual([
        `${file}: imports ../../design/ref.ts, which design does not export`,
      ])
      expect(violations(file, 'import { v } from "../../design/index.ts"')).toEqual([])
      expect(violations(file, 'import { emit } from "../../design/css/index.ts"')).toEqual([])
    })

    test("keeps relative imports inside src", () => {
      const file = at("remix", "button", "button.tsx")

      expect(violations(file, 'const lazy = import("../../../package.json")')).toEqual([
        `${file}: imports ../../../package.json, outside src`,
      ])
    })

    test("gives tests the runner and the harness, and runtime code neither", () => {
      const spec = at("remix", "button", "button.test.tsx")
      const source = [
        'import { expect, test } from "bun:test"',
        'import { renderToHtml } from "../../../test/render.ts"',
        'import { styleBlocksOf } from "../../../test/styles.ts"',
      ].join("\n")

      expect(violations(spec, source)).toEqual([])

      const runtime = at("remix", "button", "button.tsx")

      expect(violations(runtime, source)).toEqual([
        `${runtime}: bun:test is not SPA-safe`,
        `${runtime}: runtime code imports the test harness (../../../test/render.ts)`,
        `${runtime}: runtime code imports the test harness (../../../test/styles.ts)`,
      ])
    })

    test("rejects files outside a known layer", () => {
      expect(violations(at("opentui", "index.ts"), "")).toEqual([
        `${at("opentui", "index.ts")}: not inside a known layer`,
      ])
    })
  })
})

describe("the proof kit boundary", () => {
  test("nothing under src or apps imports the proof kit", () => {
    const files = servedFiles()

    expect(files.some((file) => file.startsWith(`apps${sep}`))).toBe(true)
    const found = files.flatMap((file) => kitImports(file, readFileSync(join(root, file), "utf8")))

    expect(found).toEqual([])
  })

  test("the checker rejects the kit by path and by name", () => {
    const router = join("apps", "playground", "app", "router.ts")
    const button = join("src", "remix", "button", "button.tsx")
    const source = [
      'import { launch } from "../../../proof/kit/launch.ts"',
      'import { run } from "@lemol/proof"',
      'import { decodeManifest } from "@lemol/proof/manifest"',
      'import { scenarios } from "@lemol/ui-proof"',
    ].join("\n")

    expect(kitImports(router, source)).toEqual([
      `${router}: imports the proof kit (../../../proof/kit/launch.ts)`,
      `${router}: imports @lemol/proof, the proof kit`,
      `${router}: imports @lemol/proof/manifest, the proof kit`,
      `${router}: imports @lemol/ui-proof, the proof kit`,
    ])
    expect(kitImports(button, 'import { run } from "../../../proof/run.ts"')).toEqual([
      `${button}: imports the proof kit (../../../proof/run.ts)`,
    ])
    expect(
      kitImports(
        router,
        [
          'import { Button } from "../../../src/remix/index.ts"',
          'import { routes } from "./routes.ts"',
          'import { render } from "remix/middleware/render"',
          'import { proofed } from "../../../proofed/index.ts"',
        ].join("\n"),
      ),
    ).toEqual([])
  })
})
