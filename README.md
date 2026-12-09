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

| Requirement | How it is met |
|---|---|
| Page 1 starts with red products | The section prints the red products first, then the rest ([How the solution works](#how-the-solution-works)) |
| Paging carries on correctly after the red group | All 200 products stay reachable in 10 pages of 20. The red group ends in the middle of page 2 |
| Inside each group the collection's own order (title A-Z) is kept | Two passes over the collection in its own order, with no sorting code |
| Red means the `Color` option: `Red`, `Dark Red`, `Red`/`Black` | Whole-word match on `red` in [snippets/color-priority-match.liquid](snippets/color-priority-match.liquid) |
| The `Redwood` decoys are not red | `redwood` is a different word from `red`, so it does not match |
| No product IDs or titles in the code | Red is detected from the product's option values ([How red is detected](#how-red-is-detected)) |
| Filters and sorting still work | Dawn re-renders the grid, a new pager is created and the list goes back to page 1 |
| Liquid and plain JavaScript only | No app, no Admin API, no backend |
| Delivered without touching the live theme | Pushed as an unpublished theme (see [Setup](#setup)) |
| Screenshots of the result | Desktop and mobile, in [docs/screenshots/](docs/screenshots/) |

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
the second block of 250 products (an empty one). `?page=N` links are redirected to `?pg=N`.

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
- **Pager labels are English only.** "Previous page", "Next page" and "Page N" are written in the script, so they
  are not translated.

## Credit

Based on Shopify's [Dawn](https://github.com/Shopify/dawn) theme (MIT licence).
