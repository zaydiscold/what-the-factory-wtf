# minimal-site example

a 2-page demonstration of wtf features:

- shared `<head>` partial via `{{> head}}`
- shared `<nav>` partial via `{{> nav}}`
- json front-matter on every page
- conditional json-ld emission (BlogPosting when `datePublished` is set,
  FAQPage when `faq` array is set)
- cache-busted css reference via `{{asset "/assets/css/styles.css"}}`
- optional `_site` config from `src/site/config.mjs`

## build

from the repo root:

```bash
npm run build:example
```

this runs `node build.mjs` and `node verify.mjs` against this directory.
output: `examples/minimal-site/index.html` and `examples/minimal-site/about/index.html`.

## preview

```bash
npm run preview:example
# then open http://localhost:8889
```

## what to look at

after building, view-source on `index.html` and `about/index.html`. notice:

- canonical URLs and og tags filled in from front-matter
- `<link rel="stylesheet" href="/assets/css/styles.css?v=v-XXXXXXXXXX">` —
  the `?v=` suffix is sha-256 of the file contents
- the about page has TWO json-ld blocks (BlogPosting + FAQPage) — the
  index page has none, because its front-matter doesn't set `datePublished`
  or `faq`

if you edit `assets/css/styles.css` and rebuild, the `?v=` hash will change
on both pages. that's the cache-bust mechanic.
