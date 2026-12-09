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

## Files

| File | What it does |
|---|---|
| [snippets/color-priority-match.liquid](snippets/color-priority-match.liquid) | Says whether a product is in the priority colour group |
| [sections/main-collection-product-grid.liquid](sections/main-collection-product-grid.liquid) | Dawn's grid, changed to load up to 250 products and print them red first, plus a few CSS rules that keep the pager on one line on phones |
| [assets/color-priority-pagination.js](assets/color-priority-pagination.js) | The `<color-priority-pagination>` element: page switching, pager, URL and Back button |
| [templates/collection.json](templates/collection.json) | Products per page set to 20 |
| [scripts/generate-products.js](scripts/generate-products.js) | Builds the test data (fixed seed, so the output is always the same) |
| [test-data/](test-data/) | Import CSVs and `expected-order.csv`, the answer key for the tests |
| [scripts/verify.js](scripts/verify.js) | Automated browser check |
| [scripts/screenshots.js](scripts/screenshots.js) | Takes the screenshots below |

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

### 1. Test data

1. Shopify admin, **Products**, **Import**, and upload `test-data/valentine-products.csv`.
   Use `valentine-products-no-images.csv` if you do not want images fetched from placehold.co.
2. **Products**, **Collections**, **Create collection**: title `Valentine Sale`, type **Automated**,
   condition **Product tag** *is equal to* `valentine-sale`.
3. Set the collection's sort order to **Product title A-Z**. The handle must be `valentine-sale`.

To rebuild the CSVs: `node scripts/generate-products.js`.

### 2. Theme

Install the [Shopify CLI](https://shopify.dev/docs/api/shopify-cli), then from this folder:

```sh
shopify theme dev --store <your-store>.myshopify.com                        # local preview
shopify theme push --store <your-store>.myshopify.com --unpublished         # upload as a new, unpublished theme
```

`--unpublished` makes a new theme that is not live, so the storefront shoppers see does not change.
A password-protected store also needs its storefront password for `theme dev`
(`--store-password` or the `SHOPIFY_FLAG_STORE_PASSWORD` environment variable).

## Run the verification

You need Node 22.9 or newer and Chrome (or the Playwright browser).

```sh
npm install
cp .env.example .env     # then edit .env: store URL, preview theme id, storefront password
npm run verify
```

`.env` is ignored by git. For a local dev server use `VERIFY_BASE_URL=http://127.0.0.1:9292`.
For an uploaded theme use the store URL and set `VERIFY_PREVIEW_THEME_ID`.

The script opens `?pg=1` to `?pg=10` and prints a PASS / FAIL report. It checks:

- exactly 20 products on every page, with the correct page marked as current
- 200 different products across the 10 pages
- the order equals `test-data/expected-order.csv` exactly
- only the 35 red products are flagged as priority products
- the `Redwood` decoys come after the red group
- sorting Z-A keeps red first, and each group is reversed
- the Color = Red filter shows 31 products over 2 pages, Back works, and changing the sort returns to page 1
- on a 390px and a 320px wide phone the pager stays on one line on all 10 pages, with no sideways scrolling
- no JavaScript errors

Last run against the uploaded theme: **37 of 37 checks passed**.

## Screenshots

Taken with `npm run screenshots` into [docs/screenshots/](docs/screenshots/).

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

`shopify theme check` reports 35,035 issues, and **this work adds 0 new ones**: the count was 35,035 before the
changes and 35,035 after, compared issue by issue. All of them come from stock Dawn, not from the files in this
project:

- 35,006 `MatchingTranslations` errors in `locales/*.schema.json` (keys missing from the non-English files)
- 29 more in stock Dawn files (27 warnings and 2 errors, mostly `UnusedDocParam`)

`.theme-check.yml` makes Theme Check skip `node_modules`, `scripts`, `test-data` and `docs`.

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
