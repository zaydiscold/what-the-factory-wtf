# how it works

full technical reference for **what the factory (wtf)** — the build system
i, zayd, made for my site [zayd.wtf](https://zayd.wtf). read this when
you're adding a page, debugging a build failure, or extending the factory.

if you just want to know what this is: see the `README.md` first, then
come back here.

---

## 1. mental model

two layers in any project using this factory:

```
SOURCE                                     OUTPUT (deployed)
src/                                       <project-root>/
├── pages/                                 ├── index.html
│   ├── index.hbs           ──build──→     ├── about/index.html
│   ├── about/index.hbs                    └── blog/foo/index.html
│   └── blog/foo/index.hbs
├── partials/
│   ├── head.hbs            ←────used by every page
│   └── nav.hbs
└── site/
    └── config.mjs          ←────exposed to templates as `_site`
```

rule: `src/pages/<slug>/index.hbs` renders to `<project-root>/<slug>/index.html`.
the project root is the current working directory (or `FACTORY_PROJECT_ROOT`
if set).

partials are auto-registered by filename. `src/partials/head.hbs` is invoked
in templates as `{{> head}}`.

---

## 2. front-matter schema

every page template starts with a `---`-delimited block of **strict json**:

```handlebars
---
{
  "title": "page title",
  "description": "meta description",
  "path": "blog/foo"
}
---
<!doctype html>
<html lang="en">
{{> head}}
<body>
  <h1>{{title}}</h1>
  ...
</body>
</html>
```

### required fields

none, technically. the factory parses whatever is in the front-matter and
hands it to the template. but for the partials shipped in `examples/minimal-
site/` to work, expect at least `title`, `description`, and `path`.

### conventional fields used by the example partials

| field | type | purpose |
|---|---|---|
| `title` | string | `<title>` tag content |
| `description` | string | `<meta name="description">` |
| `path` | string | url path, no leading or trailing slash (e.g. `blog/foo`) |
| `ogTitle` | string | open graph title |
| `ogDescription` | string | open graph description |
| `ogType` | string | `website` or `article` |
| `ogImage` | string | absolute or root-relative url to the share card image |
| `robots` | string | optional `<meta name="robots">` value (e.g. `noindex`) |
| `datePublished` | string | iso date — triggers `BlogPosting` json-ld in the example |
| `headline` | string | overrides `title` for json-ld headline |
| `faq` | array of `{q, a}` | triggers `FAQPage` json-ld in the example |

your project decides what fields to use. the factory just hands them to
the template.

### why json, not yaml

- strict — no multi-line strings, no comments, no trailing commas
- fails loudly when an automated tool injects a literal newline into a
  string value
- one fewer dependency
- not subject to yaml's "norway problem" (`country: NO` parsed as boolean
  false)

cost: agents and editors that auto-format files sometimes inject newlines
into strings. the failure is loud and the fix is mechanical (see §6).

---

## 3. handlebars helpers

registered in `build.mjs`. available in every template:

| helper | signature | purpose |
|---|---|---|
| `{{asset "/path"}}` | `(assetPath)` | returns the path with `?v=<hash>` cache-busting suffix |
| `{{#if (eq a b)}}` | `(a, b)` | strict equality check inside `{{#if}}` |
| `{{#unless_last @index ../arr.length}}` | `(index, length)` | block helper — renders unless last in array (useful for json arrays) |
| `{{trailingSlash href}}` | `(href)` | appends `/` unless already present or path has a file extension |
| `{{json value}}` | `(value)` | `JSON.stringify` — safe for embedding in json-ld |

to add helpers, edit `build.mjs` near the helpers section. keep them tiny
and pure.

---

## 4. asset versioning

the algorithm:

1. glob `assets/css/**/*.css` and `assets/js/**/*.js` from project root
2. for each file: sha-256 of (relative path + null + file contents) →
   take the first 10 hex chars → prefix with `${ASSET_PREFIX}` (default `v-`)
3. `{{asset "/foo.css"}}` in templates renders as
   `/foo.css?v=<asset-prefix><hash>`
4. site-wide cache version is sha-256 of all per-asset versions concatenated
5. service worker (`sw.js`, optional) gets its `CACHE_VERSION` constant
   replaced with the new value

### what changes when

| edit | cache version changes? |
|---|---|
| edit a `.css` file | yes (only that file's hash + the site-wide cache version) |
| edit a `.js` file | yes (same) |
| edit a `.hbs` template | no (templates don't affect asset hashes) |
| edit content inside a page | no |
| add a new asset file | yes |

### override

```bash
ASSET_VERSION=hotfix1 node build.mjs    # forces all assets to share this version
ASSET_PREFIX=mysite node build.mjs       # changes the prefix on hashes (default `v-`)
```

---

## 5. service worker integration (optional)

if your project root has a `sw.js` containing both:

```js
const CACHE_VERSION = '...';
const ASSET_VERSION_MAP = { ... };
```

the factory will rewrite both on each build to match the computed cache
version and asset map. this lets the service worker know which assets to
precache and which old caches to evict.

if `sw.js` doesn't exist, or doesn't follow this convention, the factory
silently skips the sync.

---

## 6. known fragility: json front-matter newline poisoning

**symptom:** build fails with `invalid front-matter JSON — Bad control
character in string literal`.

**root cause:** an automated tool (ai editor, prettier plugin, browser
subagent) injected a literal newline inside a json string value. json
strings cannot contain raw newlines.

**diagnose:**

```bash
python3 -c "
import json, re
with open('src/pages/<slug>/index.hbs') as f: raw = f.read()
m = re.search(r'^---\n([\s\S]*?)\n---\n', raw)
try: json.loads(m.group(1)); print('OK')
except Exception as e: print('ERR:', e)
"
```

**fix:** reformat the offending json so all `"key": "value"` pairs stay on
one line each. use python (not your editor — editors often re-introduce
the bug).

**prevention:** when editing front-matter, never split a json string value
across lines. configure auto-formatters to leave `.hbs` front-matter
untouched.

---

## 7. build pipeline

what `node build.mjs` does, in order:

1. **resolve project root** — `process.cwd()` or `FACTORY_PROJECT_ROOT` env var
2. **load `src/site/config.mjs`** if present — its default export becomes
   `_site` in templates
3. **glob and hash all `assets/css/**/*.css` and `assets/js/**/*.js`**
4. **rewrite `sw.js`** if present and follows convention
5. **register handlebars helpers** (asset, eq, unless_last, trailingSlash, json)
6. **register all partials** in `src/partials/*.hbs`
7. **for each `src/pages/**/*index.hbs`:**
   - parse strict-json front-matter
   - compile body as handlebars template
   - render with context `{ ...frontMatter, _site, _cacheVersion }`
   - write to `<project-root>/<page-dir>/index.html`
8. **report counts** and exit non-zero on any error

---

## 8. verification (`node verify.mjs`)

generic post-build checks:

- every rendered html has a non-empty `<title>`
- every rendered html has `<meta name="description">`
- every rendered html has exactly one `<h1>`
- every `?v=...` reference points to a real asset on disk
- every `<script type="application/ld+json">` block parses as valid json

verify is intentionally minimal. extend it for your project — add canonical
url checks, sitemap consistency, og image existence, mixed-content scanning,
etc. the file is short and self-contained; just edit it.

---

## 9. directory layout for your project

minimum:

```
my-site/
├── src/
│   ├── pages/
│   │   └── index.hbs
│   └── partials/
│       └── head.hbs
└── package.json   (with wtf as a dependency)
```

typical:

```
my-site/
├── src/
│   ├── pages/
│   │   ├── index.hbs
│   │   ├── about/index.hbs
│   │   └── blog/<slug>/index.hbs
│   ├── partials/
│   │   ├── head.hbs
│   │   ├── nav.hbs
│   │   └── footer.hbs
│   └── site/
│       └── config.mjs           (default export → _site in templates)
├── assets/
│   ├── css/
│   └── js/
├── sw.js                         (optional service worker)
├── sitemap.xml                   (hand-managed, not generated)
├── robots.txt                    (hand-managed, not generated)
└── package.json
```

---

## 10. recipes

### add a new page

1. `mkdir -p src/pages/my-page/`
2. create `src/pages/my-page/index.hbs` with strict-json front-matter
3. `node build.mjs`
4. `my-page/index.html` appears at the project root

### add a new partial

1. drop a file into `src/partials/foo.hbs`
2. invoke as `{{> foo}}` in any page or other partial
3. no build.mjs changes needed; partials auto-register on next build

### override asset version for a hotfix

```bash
ASSET_VERSION=fix-2026-05-04 node build.mjs
```

every asset gets that exact version string. service worker cache name
follows.

### conditionally include a partial

front-matter:

```json
{ "datePublished": "2026-01-23" }
```

template (in `head.hbs` or wherever):

```handlebars
{{#if datePublished}}{{> structured-data-blog}}{{/if}}
```

the partial only renders for pages that set `datePublished`. great for
page-type-specific structured data.

---

## 11. environment variables

| var | purpose | default |
|---|---|---|
| `FACTORY_PROJECT_ROOT` | project root override | `process.cwd()` |
| `ASSET_PREFIX` | asset version prefix | `v-` |
| `ASSET_VERSION` | force every asset to this exact version | (computed sha-256) |

---

## 12. limitations

things this tool deliberately does not do, by design:

- does not read or write markdown / mdx
- does not bundle, transpile, or minify css/js
- does not optimize images
- does not have a watch mode or dev server (use `python3 -m http.server`)
- does not have plugins or hooks
- does not type-check anything
- does not validate front-matter against a schema (json validity only)
- does not generate sitemap.xml, robots.txt, or feed.xml — those are
  hand-managed in your project
- does not handle internationalization
- does not generate per-page og images

if you need any of these: fork and add it (it's ~250 lines), or use eleventy
or astro.
