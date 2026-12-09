// Generates Shopify product-import CSVs + the expected red-first order.
// Re-run (same output every time): node scripts/generate-products.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const SEED = 20260214;
const OUT = path.join(__dirname, '..', 'test-data');
const SIZES = ['S', 'M', 'L'];
const OTHERS = ['Black', 'White', 'Pink', 'Blue', 'Navy', 'Green', 'Beige', 'Grey', 'Purple'];
const HEX = {
  Red: 'D62828', 'Dark Red': '8B0000', Redwood: 'A45A52', Black: '111111', White: 'FFFFFF', Pink: 'F4A6C0',
  Blue: '1E6FD9', Navy: '14213D', Green: '2E8B57', Beige: 'D9C5A0', Grey: '8D8D8D', Purple: '7B3FA0',
};
const GARMENTS = [
  'Scarf', 'Beanie', 'Mittens', 'Pyjama Set', 'Camisole', 'Hoodie', 'Cardigan', 'Joggers', 'Tee', 'Sweater',
  'Robe', 'Slippers', 'Socks', 'Tote Bag', 'Gloves', 'Dress', 'Blouse', 'Leggings', 'Bomber Jacket', 'Turtleneck',
  'Skirt', 'Lounge Set', 'Wrap', 'Poncho', 'Sweatshirt',
];
const QUALIFIERS = ['Sweetheart', 'Cupid', 'Love Letter', 'Date Night', 'Romantic', 'Be Mine', 'Forever Yours', 'XOXO'];

// Exact match on purpose: the "Redwood" decoys must NOT count as red.
const isRed = (c) => c === 'Red' || c === 'Dark Red';

// mulberry32: tiny seeded PRNG so the file is reproducible.
const rng = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const rand = rng(SEED);

// 35 red (28 Red + 4 Dark Red + 3 Red/Black), 2 Redwood decoys, 163 others spread over 9 colours.
const colors = [
  ...Array(28).fill(['Red']),
  ...Array(4).fill(['Dark Red']),
  ...Array(3).fill(['Red', 'Black']),
  ...Array(2).fill(['Redwood']),
  ...Array.from({ length: 163 }, (_, k) => [OTHERS[k % OTHERS.length]]),
];
for (let i = colors.length - 1; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  [colors[i], colors[j]] = [colors[j], colors[i]];
}

const products = colors.map((cs, i) => {
  const n = String(i + 1).padStart(3, '0');
  const name = `${QUALIFIERS[Math.floor(i / 25)]} ${GARMENTS[i % 25]}`;
  const title = `Product ${n} – ${name}`;
  return {
    n,
    name,
    title,
    handle: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    colors: cs,
    price: (15 + Math.floor(rand() * 106)).toFixed(2), // 15–120
    red: cs.some(isRed),
  };
});

// Light backgrounds get dark text so the number stays readable.
const lum = (h) => 0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4), 16);
const img = (color, n) => {
  const bg = HEX[color];
  return `https://placehold.co/800x800/${bg}/${lum(bg) > 160 ? '333333' : 'ffffff'}.png?text=${n}`;
};

const HEAD = [
  'Handle', 'Title', 'Body (HTML)', 'Vendor', 'Type', 'Tags', 'Published', 'Option1 Name', 'Option1 Value',
  'Option2 Name', 'Option2 Value', 'Variant SKU', 'Variant Price', 'Variant Inventory Tracker',
  'Variant Inventory Qty', 'Variant Inventory Policy', 'Variant Fulfillment Service', 'Variant Requires Shipping',
  'Variant Taxable', 'Image Src', 'Image Position', 'Status',
];
const IMAGE_COLS = ['Image Src', 'Image Position'];

// Shopify format: product-level fields only on a product's first row; one row per variant after that.
// Each colour's image rides on that colour's first (size S) row.
const rows = products.flatMap((p) =>
  p.colors.flatMap((color, ci) =>
    SIZES.map((size, si) => {
      const r = {
        Handle: p.handle,
        'Option1 Value': color,
        'Option2 Value': size,
        'Variant SKU': `VAL-${p.n}-${color.replace(/ /g, '').toUpperCase()}-${size}`,
        'Variant Price': p.price,
        'Variant Inventory Tracker': 'shopify',
        'Variant Inventory Qty': 10,
        'Variant Inventory Policy': 'deny',
        'Variant Fulfillment Service': 'manual',
        'Variant Requires Shipping': 'TRUE',
        'Variant Taxable': 'TRUE',
      };
      if (ci === 0 && si === 0) {
        Object.assign(r, {
          Title: p.title,
          'Body (HTML)': `<p>${p.name}: a Valentine's Day pick for gifting or treating yourself.</p>`,
          Vendor: 'Valentine Co',
          Type: 'Apparel',
          Tags: ['valentine-sale', ...p.colors].join(', '),
          Published: 'TRUE',
          'Option1 Name': 'Color',
          'Option2 Name': 'Size',
          Status: 'active',
        });
      }
      if (si === 0) Object.assign(r, { 'Image Src': img(color, p.n), 'Image Position': ci + 1 });
      return r;
    })
  )
);

const esc = (v) => {
  v = String(v ?? '');
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
};
const toCsv = (head, objs) => [head, ...objs.map((o) => head.map((h) => o[h]))].map((r) => r.map(esc).join(',')).join('\n') + '\n';

const ordered = [...products.filter((p) => p.red), ...products.filter((p) => !p.red)];
const expected = ordered.map((p, i) => ({ position: i + 1, handle: p.handle, title: p.title, group: p.red ? 'red' : 'other' }));

// Self-check: fail loudly if the data stops matching the brief.
assert.equal(products.length, 200);
assert.equal(new Set(products.map((p) => p.handle)).size, 200);
assert.equal(products.filter((p) => p.red).length, 35);
assert.equal(products.filter((p) => p.colors.length === 2).length, 3);
assert.equal(products.filter((p) => p.colors.includes('Redwood')).length, 2);
assert.ok(products.filter((p) => p.colors.includes('Redwood')).every((p) => !p.red));
assert.ok(expected.slice(0, 35).every((e) => e.group === 'red'));

fs.mkdirSync(OUT, { recursive: true });
const noImg = HEAD.filter((h) => !IMAGE_COLS.includes(h));
fs.writeFileSync(path.join(OUT, 'valentine-products.csv'), toCsv(HEAD, rows));
fs.writeFileSync(path.join(OUT, 'valentine-products-no-images.csv'), toCsv(noImg, rows));
fs.writeFileSync(path.join(OUT, 'expected-order.csv'), toCsv(['position', 'handle', 'title', 'group'], expected));
console.log(`${products.length} products, ${rows.length} variant rows, ${products.filter((p) => p.red).length} red -> ${OUT}`);
