# design decisions

why **what the factory (wtf)** is shaped the way it is. i, zayd, made
this tool for my site [zayd.wtf](https://zayd.wtf). these are the design
calls i made and why — read this before proposing changes to the core
design.

---

## why json front-matter, not yaml

**chosen:** strict json between `---` delimiters.

**considered:** yaml (the typical static site generator default).

**why:**
- strict — you can't accidentally write a malformed yaml that still parses.
- fails loudly. when an automated tool injects a stray newline into a
  string value, the build dies immediately with a clear error. yaml would
  silently produce wrong output.
- one fewer dependency (no yaml parser).
- not subject to yaml's "norway problem" (`country: NO` parses as boolean
  false unless quoted).
- `JSON.parse` is built into node and is faster than any yaml parser.

**cost:**
- no multi-line strings without `\n` escapes.
- no comments in front-matter.
- editor auto-formatters sometimes mangle json strings — though the build
  catches this immediately, which is exactly the point.

**when this might be wrong:** if you're authoring lots of long-form prose
in front-matter (e.g., excerpts), yaml's multi-line strings are nicer.
mostly we don't — long content goes in the page body, not the front-matter.

---

## why handlebars, not jsx / mustache / nunjucks / liquid

**chosen:** handlebars.

**considered:** mustache (no helpers), nunjucks (more complex), liquid
(jekyll-flavored), jsx (heavier runtime, framework lock-in).

**why:**
- partials with `{{> name}}` are exactly the right primitive for "shared
  blocks across pages."
- helpers register cleanly without changing the template syntax.
- safe by default (escapes html unless you use `{{{triple}}}` braces).
- works in any node environment, no jsx transform needed.
- battle-tested, stable api, low surface area.

**cost:**
- not as expressive as jsx or astro components — no js logic in templates,
  only what helpers expose.
- no scoped css or component-scoped state.

**when this might be wrong:** if you want components with logic, scoped
styles, or partial hydration, you want astro. handlebars is for sites
where logic stays in helpers and content stays in templates.

---

## why sha-256 of file contents (not content + version, not just mtime)

**chosen:** sha-256 of (relative path + file contents) → first 10 hex chars.

**considered:** mtime, file size, manual version bumps, build counter.

**why:**
- deterministic. same content → same hash → no spurious cache busts.
- content-addressed. editing a comment in css does change the hash, which
  is correct (the file did change). adding a comment that compresses to
  the same bytes won't change anything (because the hash is over raw
  bytes, not normalized form).
- 10 hex chars = 40 bits ≈ 1 in 1 trillion collision odds at current
  asset counts.
- no manual maintenance. nobody has to remember to bump a version.

**cost:**
- requires reading every css/js file on every build. for tiny sites this
  is microseconds. for sites with thousands of assets it adds latency.

**when this might be wrong:** if your build is slow because of asset
hashing (unlikely), use mtime instead. or run the factory on a watch with
incremental hashing.

---

## why a service-worker convention instead of plugin

**chosen:** the factory looks for a `sw.js` at the project root and
rewrites `const CACHE_VERSION = '...'` and `const ASSET_VERSION_MAP = {...}`
if both exist. no plugin api, no hook system.

**considered:** plugin system, separate `factory-sw` package, ignore service
workers entirely.

**why:**
- service worker integration is the difference between "users get fresh
  assets" and "users get a stale 6-month-old js file." it's important
  enough to bake in.
- the convention (those two specific constants) is simple and self-
  documenting.
- if you don't have an `sw.js`, the factory silently does nothing — no
  configuration required.

**cost:**
- you have to use those exact constant names in your service worker.
- the factory has hardcoded knowledge of one specific service worker
  pattern.

**when this might be wrong:** if your service worker uses a different
pattern (e.g., workbox), edit `syncServiceWorker` in `build.mjs` to match.
it's ~20 lines.

---

## why no plugin system

**chosen:** no plugins. extend by editing `build.mjs` or by writing
post/pre-build scripts.

**considered:** an eleventy-style plugin api, hooks for pre-render and
post-render, transformer functions.

**why:**
- plugins are the gateway drug to scope creep. eleventy started simple,
  ended up with hundreds of plugins, configuration files, and breaking
  api changes between majors.
- the factory's whole pitch is "small enough to read and own." a plugin
  api is a layer of indirection that makes the tool harder to understand,
  not easier.
- if you need to customize behavior, the build.mjs is one file. fork it,
  edit it, ship it. the diff is your config.

**cost:**
- no ecosystem. no shareable npm packages that "just work" with this tool.
- you can't share a "blog template" or "image optimizer" without users
  copy-pasting code.

**when this might be wrong:** if your project has many contributors who
each want different extensions, a plugin api would let them coexist
without merge conflicts. this tool is designed for one-person sites.

---

## why no markdown / mdx support

**chosen:** templates are handlebars `.hbs` files. write your prose in
html.

**considered:** markdown via remark, mdx via `@mdx-js/mdx`, github-flavored
markdown via marked.

**why:**
- markdown adds a parser dependency, a syntax to learn, edge cases to
  support (footnotes? mermaid? embedded iframes?).
- in practice, html-with-handlebars is fine for short posts. you can
  define partials for repeated patterns (`{{> aside}}`, `{{> code-block}}`)
  and get most of the markdown benefit.
- mdx is great but pulls in a build pipeline (esbuild or vite) that
  contradicts the "tiny" goal.

**cost:**
- writing prose feels heavier than a `.md` file.
- non-developers can't author content easily.

**when this might be wrong:** if you have collaborators who write content
without touching code, you want markdown. astro's content collections are
excellent for this. eleventy with markdown also.

---

## why no css/js bundling

**chosen:** ship raw `.css` and `.js` files. asset versioning makes them
cacheable forever.

**considered:** bundle via esbuild, postcss, swc, vite.

**why:**
- modern browsers handle plain css and esm js well. http/2 and http/3
  obviate a lot of the "many small files = slow" argument.
- bundlers add config, plugins, transformers, source maps — all the
  things this tool is trying to avoid.
- if you really want bundling, run a separate bundle step before invoking
  the factory. the factory only cares about what's in `assets/css/` and
  `assets/js/` at build time.

**cost:**
- if you have many small files and your hosting is on http/1.1, performance
  suffers (rare in 2026).
- no automatic vendor-prefixing, css minification, or es5 transpilation.

**when this might be wrong:** if you need legacy browser support (es5),
critical-css extraction, or aggressive minification, run vite or esbuild
upstream of the factory.

---

## why config is `src/site/config.mjs` (default export)

**chosen:** optional `src/site/config.mjs` whose default export becomes
`_site` in templates.

**considered:** named exports, json config file, no config at all
(everything passed via env vars).

**why:**
- a default-export pattern means the factory doesn't need to know what
  keys exist. you decide. site url, social handle, csp string, analytics
  id — whatever you put in is exposed.
- mjs is native esm in node and supports js (so you can compute config
  values, import other modules, etc.).
- optional — if you don't need it, don't create the file.

**cost:**
- the convention is invisible until you read the docs.
- harder to validate (json schema doesn't apply to a js module).

**when this might be wrong:** if you want strict typed config, use
typescript and a typed default export. the factory will still load it
(after compilation).

---

## what these decisions add up to

a tool that is:

- **small enough to read in one sitting** (~250 lines of code)
- **predictable** (same input → same output, no hidden state)
- **stay-out-of-the-way** (no opinions about how you write content)
- **easy to fork** (change anything by editing one file)

and that is **deliberately not:**

- **growing into a framework** (no plugins, no ecosystem)
- **competing with eleventy or astro** (they're better at what they do)
- **suitable for big sites** (use a real ssg above ~100 pages)

if you find yourself wanting to change one of the decisions above,
consider whether you actually want wtf or whether you want
[eleventy](https://www.11ty.dev/). there's no shame in switching tools —
the tools are different on purpose.
