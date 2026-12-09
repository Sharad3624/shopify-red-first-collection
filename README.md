# Red-first Valentine Sale collection (Shopify Dawn)

A collection page on the Dawn theme (16.2.0) that shows **red products first, then everything else**.
Inside each group the products keep the collection's own order. All 200 products stay reachable
through 10 pages of 20.

Built with Liquid and plain JavaScript only. No app, no Admin API, no backend.

## The task

- Collection `valentine-sale` has 200 products, sorted by title A-Z.
- Colour is the variant option **Color**.
- 35 products are red: 28 `Red`, 4 `Dark Red` and 3 `Red` + `Black`.
- Two decoys, `Redwood`, are not red and must not be treated as red.
- Page 1 must start with red products, and paging must carry on correctly after that.

## Requirements checklist

Each line is a requirement from the brief, in its own words, and how it is met.

### Requirements

| Requirement | How it is met |
|---|---|
| Red products first, then all others. Each group keeps the collection's original order. | Done. The section walks the collection twice in its own order, red products in round 1 and the rest in round 2, with no sorting code. |
| All 200 products reachable, 20 per page, 10 pages. | Done. 10 pages of 20, 200 different products. The red group (35) ends in the middle of page 2. |
| Red detected from product data (Color option, with an optional metafield fallback). | Done. [snippets/color-priority-match.liquid](snippets/color-priority-match.liquid) reads the `Color` / `Colour` option values and, optionally, the `custom.color` metafield. |
| No hardcoded product IDs. | Done. The IDs of the red products are collected while the page renders and are never written in the code. |
| New red products are picked up automatically. | Done. A product added to the collection with Color = Red is in the red group on the next page load, with no code or settings change. |
| "Redwood" decoys must NOT count as red. | Done. The match is on the whole word `red`, and `redwood` is a different word. |

### Rules

| Rule | How it is met |
|---|---|
| Liquid + plain JavaScript only, on the Dawn theme. No custom app, no Admin API, no backend. | Done. |
| Keep the code clean, commented where helpful, and easy to explain line by line. | Done. The script is about 120 lines and the snippet about 80, both commented. |
| Never publish to the live theme. Only use `shopify theme dev` and `shopify theme push --unpublished`. | Done. Only an unpublished theme was used and the live theme was never touched. |

### Section, snippet and script

| Requirement | How it is met |
|---|---|
| Snippet takes `product`, `colors` ("Red"), `option_names` ("Color, Colour") and `metafield` ("custom.color"). | Done. |
| Snippet outputs "true" on a match and nothing otherwise, for `{% capture %}{% render %}{% endcapture %}`. | Done. Shopify adds stray whitespace around the output, so the section tests it with `contains 'true'`. |
| Metafield can be text, a list of text, or a metaobject with a label or name field. | Done in the code. The test store has no colour metafield, so this path was not run. |
| Case-insensitive whole-word match: "Red", "Dark Red" and "Red/Black" match, "Redwood" does not. | Done. |
| New settings under a "Valentine colour priority" header: enable checkbox (on by default), priority colours, colour option names, colour metafield. | Done. |
| When enabled and `collection.products_count <= 250`, paginate by 250. Otherwise Dawn's normal behaviour, with a warning only in the theme editor. | Done in the code. The test store has 200 products, so the over-250 fallback was not run. |
| One loop builds a string of red product IDs. Then the grid is rendered in two passes using the existing `card-product` render. | Done. |
| `data-color-priority="true"` on red `<li>` items. | Done. |
| Items after the first `products_per_page` are hidden by a class on the server, and a `<noscript>` style shows all of them. | Done. |
| Lazy-load cards after the first 2 on each page. | Partly. The first 2 cards of page 1 load eagerly and the rest are lazy. Cards on later pages are lazy too. |
| Keep Dawn's filters, sorting, product count and scroll animations working. | Done. Filters and sorting are tested. The animation classes are kept. |
| Products per page set to 20 in `templates/collection.json`. | Done. |
| Custom element `<color-priority-pagination>` after the grid. Page size from a data attribute. URL parameter `pg`, not `page`. | Done. |
| Shows only the current page's items and builds the pager with Dawn's pagination classes, taking the caret icon from a `<template>`. | Changed. The pager uses Dawn's classes, but the arrows are plain ‹ › characters, so there is no icon template. |
| Real hrefs that keep the other parameters, `pushState` on click, `popstate`, scroll to the grid, `aria-current` on the active page, out-of-range page numbers clamped. | Done. |
| Re-initialises when Dawn's `facets.js` replaces `#ProductGridContainer`, and goes back to page 1 when filters or sort change. | Done. |
| An old `?page=N` link redirects to `?pg=N`. | **Not included.** The simplified script has no redirect, so `?page=2` shows an empty list. Use `?pg=2`. |

### Deliverables

| Deliverable | Status |
|---|---|
| `shopify theme check` shows no new errors. | Done. 0 new issues, see [Theme check](#theme-check). |
| Playwright check of `?pg=1` to `?pg=10`: 20 items per page, 200 unique handles, order equal to the answer key, Redwood in the non-red group, a colour filter and a sort still work. | Done. 37 of 37 checks passed. The test scripts were removed from the repo afterwards and are in the git history before the commit "Remove local test tooling". |
| Screenshots in `docs/screenshots/`: desktop 1440px and mobile 390px, pages 1, 2 and 10, plus page 1 with a filter. | Done. [8 images](#screenshots). |
| `shopify theme push --unpublished` and a preview link. | Done. See [Live preview](#live-preview). |
| `.gitignore`, small commits, a GitHub repo. | Done. |

## Why Liquid alone cannot do this across pages

`{% paginate collection.products by 20 %}` runs before any Liquid in the page. The server hands the template
only the 20 products that belong on the requested page. Liquid can reorder those 20, but it never sees the
other 180. So a red product that sits on page 7 cannot be pulled up to page 1.

## How the solution works

1. The section loads the **whole collection in one request** (`paginate ... by 250`, the maximum Liquid allows).
2. It walks the collection **twice** in its original order. Round 1 prints only the red products, round 2 prints
   only the rest. That gives "red first, original order inside each group" with no sorting code.
3. The 20 cards of page 1 are shown. The cards of pages 2 to 10 are in the HTML but hidden.
4. A small custom element, `<color-priority-pagination>`, shows and hides cards, draws the pager (using Dawn's
   own pagination classes) and keeps the URL in step: `?pg=2`, `?pg=3`, and so on.

Filters and sorting still work. Dawn re-renders the grid for them, a new pager is created, and the list goes
back to page 1. Paging inside a filtered list keeps the filter in the URL next to `pg`. The browser Back and
Forward buttons move between pages.

Why `pg` and not `page`: `page` belongs to Shopify's own paginate tag, so `?page=2` would ask the server for
the second block of 250 products (an empty one).

## How red is detected

The snippet [snippets/color-priority-match.liquid](snippets/color-priority-match.liquid) reads the product data.
There are no product IDs or titles in the code.

1. It reads every value of the variant option named **Color** or **Colour**.
2. Optionally it also reads a metafield (default `custom.color`; text, list of text, or a metaobject with a
   label or name field). This is the fallback for stores that keep colour outside variants.
3. All the text is lower-cased and separators (`/ , ; | & + - _ ( )`) become spaces. Then it looks for the
   **whole word** `red`.

| Colour value | Red? |
|---|---|
| `Red` | yes |
| `Dark Red` | yes |
| `Red/Black` (or a product with both `Red` and `Black` variants) | yes |
| `Redwood` | **no** (the word is `redwood`, not `red`) |

The colour, the option names and the metafield are theme settings (below), so the same code can prioritise
another colour.

A product added to the collection with Color = Red appears in the red group on the next page load, with no code or
settings change.

**31 vs 35.** The storefront filter Color = Red matches only the exact value `Red`, so it shows 31 products
(28 `Red` and 3 `Red`/`Black`). The theme also counts the 4 `Dark Red` products as red, which makes the 35 in the red group.

## Files

| File | What it does |
|---|---|
| [snippets/color-priority-match.liquid](snippets/color-priority-match.liquid) | Says whether a product is in the priority colour group |
| [sections/main-collection-product-grid.liquid](sections/main-collection-product-grid.liquid) | Dawn's grid, changed to load up to 250 products and print them red first, plus a few CSS rules that keep the pager on one line on phones |
| [assets/color-priority-pagination.js](assets/color-priority-pagination.js) | The `<color-priority-pagination>` element: page switching, pager, URL and Back button |
| [templates/collection.json](templates/collection.json) | Products per page set to 20 |

### Theme settings

In the theme editor, open the collection page, select **Product grid**, and find "Valentine colour priority":

| Setting | Default |
|---|---|
| Show priority-colour products first | on |
| Priority colours (comma-separated) | `Red` |
| Colour option names | `Color, Colour` |
| Colour metafield (optional fallback, `namespace.key`) | `custom.color` |

Turn the first one off and the section behaves like stock Dawn.

## Setup

### 1. Products and collection

1. The store needs products whose variants use an option named **Color** (or **Colour**), with values such as
   `Red`, `Dark Red`, `Red/Black` and other colours. Those option values decide which products count as red.
2. **Products**, **Collections**, **Create collection**: title `Valentine Sale`. The handle must be `valentine-sale`.
   Add the products with any condition you like (for example **Product tag** *is equal to* `valentine-sale`).
3. Choose the collection's sort order (for example **Product title A-Z**). Red products come first, and both
   groups keep this order.

### 2. Theme

Install the [Shopify CLI](https://shopify.dev/docs/api/shopify-cli), then from this folder:

```sh
shopify theme dev --store <your-store>.myshopify.com                        # local preview
shopify theme push --store <your-store>.myshopify.com --unpublished         # upload as a new, unpublished theme
```

`--unpublished` makes a new theme that is not live, so the storefront shoppers see does not change.
A password-protected store also needs its storefront password for `theme dev`
(`--store-password` or the `SHOPIFY_FLAG_STORE_PASSWORD` environment variable).

## Screenshots

Desktop (1440px) and mobile (390px) screenshots of the preview theme, in [docs/screenshots/](docs/screenshots/).

| | Desktop 1440px | Mobile 390px |
|---|---|---|
| Page 1 | [desktop-page-1.png](docs/screenshots/desktop-page-1.png) | [mobile-page-1.png](docs/screenshots/mobile-page-1.png) |
| Page 2 (the red group ends in the middle) | [desktop-page-2.png](docs/screenshots/desktop-page-2.png) | [mobile-page-2.png](docs/screenshots/mobile-page-2.png) |
| Page 10 | [desktop-page-10.png](docs/screenshots/desktop-page-10.png) | [mobile-page-10.png](docs/screenshots/mobile-page-10.png) |
| Page 1 with the Color = Red filter | [desktop-page-1-filtered.png](docs/screenshots/desktop-page-1-filtered.png) | [mobile-page-1-filtered.png](docs/screenshots/mobile-page-1-filtered.png) |

![Page 1 on desktop](docs/screenshots/desktop-page-1.png)

## Live preview

Unpublished theme "Valentine red-first" on the development store (the store is password protected):

<https://jtestingground.myshopify.com/collections/valentine-sale?preview_theme_id=162130821258>

The storefront password is provided separately.

## Theme check

`shopify theme check`: this work adds 0 new issues. The ones it reports come from stock Dawn.

## Limitations

- **Up to 250 products.** Liquid's `paginate` returns at most 250 products per request. With more than 250 the
  section turns the feature off by itself and falls back to Dawn's normal pagination, and shows a warning in
  the theme editor.
- **Paging happens in the browser.** All 250 cards are in the HTML and JavaScript shows 20 at a time. Images
  below the fold are lazy-loaded, but the HTML is larger than with server paging. With JavaScript turned off,
  every product is shown on one page without a pager.
- **The red-first order exists only in the storefront.** The collection in the admin, the search results, and
  any app or feed that reads the collection are unchanged.
- **Bigger catalogues need a real reorder.** The Admin API mutation `collectionReorderProducts` can store a
  red-first order on a collection with a manual sort order. That needs an app or a script outside the theme,
  which is why it is not used here.
- **Old `?page=N` links show an empty list.** Only `?pg=N` is understood. `?page=1` still works.
- **Pager labels are English only.** "Previous page", "Next page" and "Page N" are written in the script, so they
  are not translated.

## Credit

Based on Shopify's [Dawn](https://github.com/Shopify/dawn) theme (MIT licence).
