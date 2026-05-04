# roadmap

honest version: i'm probably not doing any of this. i, zayd, made
**what the factory (wtf)** for my site [zayd.wtf](https://zayd.wtf), the
docs got written, and i'm moving on to something bigger like eleventy or
astro for my next setup.

what's below is the list of things this tool *could* become if someone
forked it and ran. i'm publishing it as a snapshot — a finished thing
that did its job — not as a roadmap i intend to deliver.

if you want any of these, fork the repo and ship them. i'll link to your
fork in the readme if it lands.

---

## maybe (low effort, high value)

### npm publish

right now installation is "clone the repo." publishing to npm would let
people do `npm install what-the-factory-wtf` and get versioned releases. requires
deciding on a versioning policy and committing to changelog hygiene. one
afternoon of work.

### optional schema validation for front-matter

a small zod or arktype schema applied to front-matter fields, so typos in
field names fail loudly with a useful error. opt-in via a `src/site/schema.mjs`
file. would catch a lot of "why is this field undefined in my template"
debugging.

### built-in route smoke test

a `verify-routes.mjs` companion that walks every rendered html, parses
`<a href>` tags, and checks each internal link points to a real file or
the home of the listed slug. catches typos in nav links and stale
references.

### per-page og image generator

provide a single helper script that reads og.html templates, renders via
chrome (headless), and saves png to `assets/images/og/<slug>.png`. would
make per-post share cards trivial without adding image-processing
dependencies to the factory itself.

---

## maybe (medium effort)

### watch mode

`node build.mjs --watch` that uses `chokidar` to re-run the build when
templates or partials change. would speed up iteration significantly.
debate: does this slide into "framework" territory? probably fine if it
stays a flag, not a config.

### incremental builds

only rebuild pages whose front-matter, template, or referenced partials
have changed. would matter for large sites (>100 pages). would require
tracking template→partial dependencies, which adds complexity.

### json-ld type registry

ship a small set of common json-ld partials people can copy into their
project: `BlogPosting`, `FAQPage`, `Recipe`, `Person`, `Organization`,
`SoftwareApplication`. they'd be in `examples/structured-data/` rather
than baked into the factory.

### preview server

a tiny `node serve.mjs` that uses `http.createServer` to serve the
project root with proper directory-routing (`/foo/` → `/foo/index.html`).
zero deps. saves users from `python3 -m http.server` (which doesn't
handle directory indexes the same way).

---

## maybe (large effort, high uncertainty)

### plugin system

reluctantly considered. would let community ship things like image
optimizers, markdown processors, sitemap generators, og-image
generators. but every plugin system grows scope and breaks the "small
enough to read" pitch. only acceptable if the api stays under 50 lines.

### multi-format output

right now templates are handlebars only. a plugin point that lets
markdown / mdx / pug / etc. be processed alongside `.hbs` files.
implication: if the factory grows multi-format support, it loses its
"smaller than eleventy" pitch.

### typed front-matter via typescript

a typescript build that types `_site` and front-matter from a schema,
giving editor autocomplete in templates. cool but requires a build step
for the factory itself (currently zero).

---

## probably never

these are listed so contributors don't open issues for them.

### server-side rendering at request time

the factory is a static site generator. dynamic rendering belongs in a
different tool. use next.js, astro, or remix.

### a cli tool with prompts

`npx create-wtf@latest` with `inquirer` prompts to scaffold a
project. would help discovery but is a different project — the factory
is the engine, not the scaffolder.

### plugin marketplace / registry

see "plugin system" above. even if plugins land, a registry adds
governance overhead this project will never have.

### gui or web-based editor

absolutely not. write html in your editor. if you want a gui, use a
real cms like sanity, contentful, or payload.

### support for non-html outputs

rss is hand-managed in the project. atom, json-feed, podcast feeds —
also hand-managed. wtf does html. that's it.

---

## decision criteria for new features

when deciding whether to ship a feature, the questions in order:

1. **does it fit in `build.mjs` without adding a new file?** if yes,
   maybe. if no, probably not.
2. **does it add a new dependency?** every dependency is technical debt.
   we have two (`handlebars`, `glob`). tripling that needs strong
   justification.
3. **does it require config?** config files are scope creep. prefer
   convention or env vars.
4. **does it remove a feature instead of adding one?** removing is almost
   always better than adding. this lens has saved many bad ideas from
   shipping.
5. **does it fit on one screen of `README.md`?** if a feature requires its
   own page in the docs, it's probably too big.

---

## what i actually want for this project

nothing. it's done. it built my site, the docs are written, i'm using
something else next.

if you want to grow this into something bigger, fork it. that's a real
endorsement, not a brushoff — `wtf` is small enough to fork meaningfully
and the design decisions in `DESIGN_DECISIONS.md` are spelled out so
anyone forking knows what was load-bearing and what wasn't.

the point of publishing this roadmap is to be transparent about what i
won't do, so nobody waits on me. if a direction below appeals to you,
go ship it on your fork.
