// Takes the README screenshots: desktop (1440px) and mobile (390px), pages 1, 2 and 10, plus page 1 with a colour filter.
//
//   VERIFY_BASE_URL=http://127.0.0.1:9292 npm run screenshots
const fs = require('fs');
const path = require('path');
const { launchBrowser, openCollection } = require('./storefront');

const OUT_DIR = path.join(__dirname, '..', 'docs', 'screenshots');
const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};
const SHOTS = [
  { name: 'page-1', query: 'pg=1' },
  { name: 'page-2', query: 'pg=2' },
  { name: 'page-10', query: 'pg=10' },
  { name: 'page-1-filtered', query: 'filter.v.option.color=Red' },
];

// Lazy images below the fold would be blank in a full-page picture, so load them all first.
async function loadAllImages(page) {
  await page.$$eval('img[loading="lazy"]', (images) => images.forEach((image) => (image.loading = 'eager')));
  await page.waitForFunction(() => [...document.images].every((image) => image.complete));
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await launchBrowser();

  for (const [device, viewport] of Object.entries(VIEWPORTS)) {
    // reducedMotion switches off Dawn's scroll-reveal fade, which would leave lower rows half transparent.
    const page = await (await browser.newContext({ viewport, isMobile: device === 'mobile', hasTouch: device === 'mobile', reducedMotion: 'reduce' })).newPage();
    for (const { name, query } of SHOTS) {
      await openCollection(page, query);
      // The filtered shot only makes sense if the store really filtered something.
      if (name.endsWith('filtered') && (await page.locator('#product-grid > li').count()) === 200) {
        console.log(`skipped ${device}-${name}: the store has no Color filter (add it in Search & Discovery)`);
        continue;
      }
      await loadAllImages(page);
      const file = path.join(OUT_DIR, `${device}-${name}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log(`saved ${path.relative(process.cwd(), file)}`);
    }
  }
  await browser.close();
})().catch((error) => {
  console.error(`screenshots failed: ${error.message}`);
  process.exit(1);
});
