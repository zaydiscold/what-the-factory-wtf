# what the factory (wtf)

i, zayd, built this thing for my website [zayd.wtf](https://zayd.wtf).
it's a tiny static site generator. handlebars templates, strict-json
front-matter, sha-256 asset cache busting, optional service-worker
integration. ~250 lines of node.

it's not the best solution. but fuck it, here it is. we made a custom
solution for something — figured i'd put it out there.

## heads up

i'm probably not maintaining this. i made it for one site, the docs got
written, i'm moving on to something bigger like [eleventy](https://www.11ty.dev/)
or [astro](https://astro.build/) for the next setup. those are great
tools. this is mine.

if you actually want to use this, **fork it.** it's small enough to read
and own. don't depend on me — depend on your fork.

## what it does

turns this:

```
src/
├── pages/
│   ├── index.hbs
│   └── about/index.hbs
└── partials/
    ├── head.hbs
    └── nav.hbs
```

into this:

```
index.html
about/index.html
```

with cache-busted `?v=...` on every css and js reference, service worker
cache name kept in sync, strict json front-matter that fails loudly when
you typo a field, handlebars partials so your `<head>` and `<nav>` only
live in one place.

it does not do markdown. it does not do mdx. it does not have plugins.
it does not bundle css or js. it has no opinions about how you write or
organize your content. all of that is on purpose.

## quickstart

```bash
git clone https://github.com/zaydiscold/what-the-factory-wtf.git
cd what-the-factory-wtf
npm install
npm run build:example
```

that runs the factory against `examples/minimal-site/` and writes a
working 2-page site. inspect the directory to see what input looks like.

```bash
npm run preview:example   # serves on http://localhost:8889
```

## using it on your own site

1. clone or copy the code into your project
2. create `src/pages/<slug>/index.hbs` files with strict-json front-matter
3. create `src/partials/<name>.hbs` files for shared blocks
4. optionally create `src/site/config.mjs` whose default export becomes
   `_site.*` in templates
5. run `node ./build.mjs` from your project root
6. html appears next to your `src/` directory

`docs/HOW_IT_WORKS.md` has the full reference. `docs/DESIGN_DECISIONS.md`
has why each choice was made. `docs/ROADMAP.md` has things i probably
won't ship — fork them if you want them.

## license

mit. do whatever you want.

## name

it's called `what the factory (wtf)` because i made it for `zayd.wtf` and
the directory in the original site was `_factory/`. that's it. no deeper
meaning.
