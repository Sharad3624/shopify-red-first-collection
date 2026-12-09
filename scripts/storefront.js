// Shared by verify.js and screenshots.js: where the storefront is and how to open the collection page.
//
//   VERIFY_BASE_URL          required, e.g. http://127.0.0.1:9292 (shopify theme dev) or https://<store>.myshopify.com
//   VERIFY_PREVIEW_THEME_ID  optional, to look at a pushed unpublished theme instead of the live one
//   STOREFRONT_PASSWORD      only if the store is password protected and you are not using `shopify theme dev`
//
// `npm run` loads these from a local .env file, which git ignores.
const { chromium } = require('playwright');

const BASE_URL = (process.env.VERIFY_BASE_URL || '').replace(/\/$/, '');
const PASSWORD = process.env.STOREFRONT_PASSWORD || '';
const PREVIEW_THEME_ID = process.env.VERIFY_PREVIEW_THEME_ID || '';

if (!BASE_URL) {
  console.error('Set VERIFY_BASE_URL first, e.g.  VERIFY_BASE_URL=http://127.0.0.1:9292 npm run verify');
  process.exit(1);
}

// Playwright's own Chromium is not available on every OS version, so fall back to an installed Google Chrome.
async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch {
    return chromium.launch({ channel: 'chrome' });
  }
}

// Opens /collections/valentine-sale with an optional query string such as "pg=2" and waits for the grid.
async function openCollection(page, query = '') {
  const params = new URLSearchParams(query);
  if (PREVIEW_THEME_ID) params.set('preview_theme_id', PREVIEW_THEME_ID);
  const url = `${BASE_URL}/collections/valentine-sale${params.size ? `?${params}` : ''}`;

  await page.goto(url);
  if (page.url().includes('/password')) {
    if (!PASSWORD) throw new Error('The store asks for a password. Set STOREFRONT_PASSWORD (for example in .env).');
    // Same request the password form sends; the browser keeps the cookie it gets back.
    await page
      .context()
      .request.post(`${BASE_URL}/password`, { form: { form_type: 'storefront_password', utf8: '✓', password: PASSWORD } });
    await page.goto(url);
  }

  await page.waitForSelector('#product-grid');
  await page.waitForLoadState('load');
  // Two Shopify overlays sit over the bottom of the page and block clicks: the cookie banner and the
  // "preview bar" that unpublished themes get. Neither is part of the theme, so hide them for the tests.
  await page.addStyleTag({ content: '#PBarNextFrameWrapper, #shopify-pc__banner { display: none !important; }' });
}

module.exports = { launchBrowser, openCollection };
