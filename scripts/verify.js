// Checks the red-first Valentine Sale collection in a real browser and prints a pass/fail report.
//
//   VERIFY_BASE_URL=http://127.0.0.1:9292 npm run verify
//
// test-data/expected-order.csv is the answer key: the 200 handles in the order a shopper should see them.
const fs = require('fs');
const path = require('path');
const { launchBrowser, openCollection } = require('./storefront');

const PAGE_SIZE = 20;
const PAGES = 10;

// expected-order.csv has the columns position,handle,title,group (titles contain no commas).
const expected = fs
  .readFileSync(path.join(__dirname, '..', 'test-data', 'expected-order.csv'), 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((line) => {
    const [, handle, , group] = line.split(',');
    return { handle, group };
  });
const expectedHandles = expected.map((e) => e.handle);
const redCount = expected.filter((e) => e.group === 'red').length;

// ---- tiny test helpers -------------------------------------------------------------------------

const results = []; // true = pass, false = fail; skips are not counted
function check(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `\n        ${detail}` : ''}`);
}
function skip(name, why) {
  console.log(`SKIP  ${name}\n        ${why}`);
}
function firstDifference(actual, wanted) {
  const i = wanted.findIndex((handle, index) => actual[index] !== handle);
  return i === -1 ? '' : `first difference at position ${i + 1}: got ${actual[i]}, expected ${wanted[i]}`;
}
const same = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);

// ---- reading the page --------------------------------------------------------------------------

// The cards a shopper can see right now, in order, and whether each one is flagged as a priority (red) product.
const visibleCards = (page) =>
  page.$$eval('#product-grid > li:not(.color-priority-hidden)', (items) =>
    items.map((li) => ({
      handle: new URL(li.querySelector('a[href*="/products/"]').href).pathname.split('/products/')[1],
      red: li.dataset.colorPriority === 'true',
    })),
  );
const visibleHandles = async (page) => (await visibleCards(page)).map((card) => card.handle);

// After Dawn's filters re-render the grid, wait until it holds `count` cards in total (all pages).
const waitForGridSize = (page, count) =>
  page.waitForFunction((n) => document.querySelectorAll('#product-grid > li').length === n, count);

// Colour values of a product from the store's own data (products.json), lower-cased.
const colours = (product) =>
  product.options.filter((o) => /colou?r/i.test(o.name)).flatMap((o) => o.values.map((v) => v.toLowerCase()));

// ---- the checks --------------------------------------------------------------------------------

async function checkAllPages(page) {
  const seen = [];
  const flags = [];
  for (let n = 1; n <= PAGES; n++) {
    await openCollection(page, `pg=${n}`);
    await page.waitForSelector('color-priority-pagination .pagination__item--current');
    const cards = await visibleCards(page);
    check(`?pg=${n}: exactly ${PAGE_SIZE} items`, cards.length === PAGE_SIZE, `got ${cards.length}`);
    const current = await page.getAttribute('color-priority-pagination [aria-current="page"]', 'aria-label');
    check(`?pg=${n}: page ${n} is marked as the current page`, current.includes(String(n)), `aria-label was "${current}"`);
    seen.push(...cards.map((c) => c.handle));
    flags.push(...cards.map((c) => c.red));
  }

  check(`200 unique handles across ${PAGES} pages`, seen.length === 200 && new Set(seen).size === 200, `${seen.length} cards, ${new Set(seen).size} unique`);
  check('order matches test-data/expected-order.csv exactly', same(seen, expectedHandles), firstDifference(seen, expectedHandles));
  check(
    `the ${redCount} red products are flagged, and only those`,
    flags.every((isRed, i) => isRed === (expected[i].group === 'red')),
    'data-color-priority does not match the red group in expected-order.csv',
  );
  return seen;
}

async function checkDecoys(page, seen) {
  const catalogue = await page.evaluate(async () => (await fetch('/collections/valentine-sale/products.json?limit=250')).json());
  const decoys = catalogue.products.filter((p) => colours(p).includes('redwood')).map((p) => p.handle);
  check('store has the 2 "Redwood" decoys', decoys.length === 2, `found ${decoys.length}`);
  check(
    `Redwood decoys are in the non-red group (after position ${redCount})`,
    decoys.every((h) => seen.indexOf(h) >= redCount),
    `positions: ${decoys.map((h) => seen.indexOf(h) + 1).join(', ')}`,
  );
  return catalogue.products;
}

// Sort still works: Z-A reverses each group, and red still comes first.
async function checkSort(page) {
  const redHandles = expectedHandles.slice(0, redCount);
  const otherHandles = expectedHandles.slice(redCount);
  const zToA = [...redHandles].reverse().concat([...otherHandles].reverse());

  await openCollection(page);
  await page.locator('select[name="sort_by"]:visible').first().selectOption('title-descending');
  await page.waitForFunction((first) => document.querySelector('#product-grid > li:not(.color-priority-hidden) a[href*="/products/"]')?.href.includes(first), zToA[0]);

  const shown = await visibleHandles(page);
  check('sort Z-A: red products still first, each group reversed', same(shown, zToA.slice(0, PAGE_SIZE)), firstDifference(shown, zToA.slice(0, PAGE_SIZE)));
  const url = new URL(page.url());
  check('sort Z-A: URL has sort_by and no pg', url.searchParams.get('sort_by') === 'title-descending' && !url.searchParams.has('pg'), url.search);
}

// Colour filter: Dawn re-renders the grid with AJAX; our pager must start over at page 1 and keep working.
async function checkColourFilter(page, products) {
  await openCollection(page);
  const checkbox = page.locator('#FacetFiltersForm input[name="filter.v.option.color"][value="Red"]');
  if ((await checkbox.count()) === 0) {
    skip('colour filter', 'This store has no "Color" storefront filter. Add it in the Search & Discovery app, then run again.');
    return;
  }

  // Products that really have a plain "Red" variant (Dark Red and Redwood do not).
  const byHandle = new Map(products.map((p) => [p.handle, p]));
  const redFiltered = expectedHandles.filter((h) => colours(byHandle.get(h)).includes('red'));

  // Open the filter group that holds the Red checkbox (found by its input, not by its label text).
  const group = page.locator('#FacetFiltersForm details.js-filter', { has: page.locator('input[name="filter.v.option.color"][value="Red"]') });
  await group.locator('summary').click();
  // The input itself is visually hidden, so click its label like a shopper would.
  await checkbox.locator('xpath=..').click();
  await waitForGridSize(page, redFiltered.length);
  // Dawn lays an invisible overlay over the page while a dropdown is open; close it like a shopper would.
  await group.locator('summary').click();

  let shown = await visibleHandles(page);
  check(`colour filter Red: ${redFiltered.length} products, first page correct`, same(shown, redFiltered.slice(0, PAGE_SIZE)), firstDifference(shown, redFiltered.slice(0, PAGE_SIZE)));

  await page.locator('color-priority-pagination a[data-page="2"]').first().click();
  shown = await visibleHandles(page);
  check('colour filter Red: page 2 has the rest', same(shown, redFiltered.slice(PAGE_SIZE)), firstDifference(shown, redFiltered.slice(PAGE_SIZE)));
  check('colour filter Red: URL keeps the filter and gets pg=2', page.url().includes('filter.v.option.color=Red') && page.url().includes('pg=2'), page.url());

  await page.goBack();
  shown = await visibleHandles(page);
  check('browser Back returns to page 1 of the filtered list', same(shown, redFiltered.slice(0, PAGE_SIZE)), page.url());
  await page.goForward();

  // Changing the sort while on page 2 must jump back to page 1.
  await page.locator('select[name="sort_by"]:visible').first().selectOption('title-descending');
  const lastRed = redFiltered[redFiltered.length - 1];
  await page.waitForFunction((last) => document.querySelector('#product-grid > li:not(.color-priority-hidden) a[href*="/products/"]')?.href.includes(last), lastRed);
  check('changing sort on page 2 goes back to page 1', !page.url().includes('pg='), page.url());
}

// The pager can have up to 9 items (previous, 1, ..., n-1, n, n+1, ..., 10, next). On a phone they must stay
// on one line and must not push the page sideways. Steps through all 10 pages with the "next" arrow.
async function checkPagerFitsNarrowScreens(browser) {
  for (const width of [390, 320]) {
    const page = await (await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true })).newPage();
    await openCollection(page);
    const wrapped = [];
    const sideways = [];
    for (let n = 1; n <= PAGES; n++) {
      const pager = await page.evaluate(() => {
        const items = [...document.querySelectorAll('color-priority-pagination .pagination__list > li')];
        return { rows: new Set(items.map((li) => li.offsetTop)).size, sideways: document.documentElement.scrollWidth > window.innerWidth };
      });
      if (pager.rows > 1) wrapped.push(n);
      if (pager.sideways) sideways.push(n);
      // In this markup the class "pagination__item--prev" is the arrow that goes to the NEXT page (as in Dawn).
      if (n < PAGES) await page.locator('color-priority-pagination a.pagination__item--prev').click();
    }
    check(`${width}px wide: pager stays on one line on all ${PAGES} pages`, wrapped.length === 0, `wrapped on pages ${wrapped.join(', ')}`);
    check(`${width}px wide: no sideways scrolling on any page`, sideways.length === 0, `overflow on pages ${sideways.join(', ')}`);
    await page.context().close();
  }
}

(async () => {
  const browser = await launchBrowser();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));

  try {
    const seen = await checkAllPages(page);
    const products = await checkDecoys(page, seen);
    await checkSort(page);
    await checkColourFilter(page, products);
    await checkPagerFitsNarrowScreens(browser);
    check('no JavaScript errors on the page', problems.length === 0, problems.join(' | '));
  } finally {
    await browser.close();
  }

  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed${failed ? `, ${failed} FAILED` : ''}`);
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(`\nverify could not finish: ${error.message}`);
  process.exit(1);
});
