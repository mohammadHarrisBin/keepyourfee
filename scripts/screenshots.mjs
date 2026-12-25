// Renders real screenshots of the running app (desktop + phone) and a 1280x640
// banner built from them. Output PNGs go to ./shots, which the CI workflow turns
// into the webp files under docs/.
//
// Local use:
//   npm run build && npm run preview &
//   npm i --no-save playwright && npx playwright install chromium
//   node scripts/screenshots.mjs
import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const OUT = process.env.SHOT_DIR || 'shots';
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();

async function revealAll(page) {
  await page.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    const step = Math.max(200, Math.round(innerHeight * 0.45));
    for (let y = 0; y <= h; y += step) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 110));
    }
    scrollTo(0, h);
    await new Promise((r) => setTimeout(r, 200));
  });
}

async function instantScroll(page, sel, offset, wait = 750) {
  await page.evaluate(
    ({ s, o }) => {
      const el = document.querySelector(s);
      if (!el) return;
      scrollTo(0, Math.max(0, Math.round(el.getBoundingClientRect().top + scrollY - o)));
    },
    { s: sel, o: offset },
  );
  await page.waitForTimeout(wait);
}

async function shot(page, name) {
  await page.waitForTimeout(320);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('shot', name);
}

/* ------------------------------ Desktop ------------------------------ */
const desktop = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: 'dark',
  locale: 'en-GB',
});
const page = await desktop.newPage();
page.on('pageerror', (e) => console.error('pageerror:', e.message));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  document.documentElement.style.scrollBehavior = 'auto';
});
await page.waitForTimeout(900);

// Load the example ledger through the real empty-state button.
await page.locator('.empty-state button', { hasText: 'Load example ledger' }).click();
await page.waitForTimeout(1700);
await revealAll(page);
await page.evaluate(() => scrollTo(0, 0));
await page.waitForTimeout(800);
await shot(page, 'desktop-hero');

await instantScroll(page, '#challenge .sec-head', 92, 1000);
await shot(page, 'desktop-challenge');

// Pick the 50K challenge and keep the fee, then catch the toast.
await page.locator('.tier', { hasText: '50K' }).first().click();
await page.waitForTimeout(250);
await page.locator('.checkout .btn-lime').click();
await page.waitForTimeout(750);
await shot(page, 'desktop-kept');
await page.waitForTimeout(3200);

await instantScroll(page, '#jar .sec-head', 92, 800);
await shot(page, 'desktop-jar');
await page.locator('#jar .jar-grid').screenshot({ path: `${OUT}/el-jar.png` });

await instantScroll(page, '#dashboard .sec-head', 92, 800);
await shot(page, 'desktop-dashboard');
await instantScroll(page, '#dashboard .chart-card', 88, 800);
await shot(page, 'desktop-chart');
// The sticky header would land in the middle of a tall element screenshot.
await page.evaluate(() => {
  const h = document.querySelector('.site-header');
  if (h) h.style.visibility = 'hidden';
});
await page.waitForTimeout(200);
await page.locator('#dashboard').screenshot({ path: `${OUT}/el-dashboard.png` });
await page.evaluate(() => {
  const h = document.querySelector('.site-header');
  if (h) h.style.visibility = '';
});

await instantScroll(page, '#share .sec-head', 92, 900);
await shot(page, 'desktop-share');
await page.locator('#share .share-grid').screenshot({ path: `${OUT}/el-share.png` });

await instantScroll(page, '#truth .sec-head', 92, 800);
await shot(page, 'desktop-truth');

// Paper trading terminal: fake demo login, start the challenge shown in checkout, place one simulated order.
await instantScroll(page, '#terminal .sec-head', 92, 600);
await page.locator('.term-auth input[type=email]').fill('demo@keepyourfee.test');
await page.locator('.term-auth input[type=password]').fill('demo');
await page.locator('.term-auth .btn-lime').click();
await page.waitForSelector('.term-start');
await page.waitForTimeout(400);
await page.locator('.term-start .btn-lime').click();
await page.waitForSelector('.term-stats');
await page.waitForTimeout(1200);
await page.locator('.term-trade input[type=number]').fill('0.5');
await page.locator('.term-trade .btn-lime').click();
await page.waitForTimeout(2400);
await instantScroll(page, '.term-stats', 92, 600);
await shot(page, 'desktop-terminal');

// Shared-link view of the real share URL format.
const totals = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('keepyourfee:v1') || '{}');
  let saved = 0;
  let burned = 0;
  let k = 0;
  let b = 0;
  for (const e of s.entries || []) {
    if (e.kind === 'keep') {
      saved += e.amount;
      k += 1;
    } else {
      burned += e.amount;
      b += 1;
    }
  }
  return { saved, burned, k, b };
});
const payload = await page.evaluate(
  (t) =>
    btoa(JSON.stringify({ v: 1, s: t.saved, k: t.k, b: t.burned }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, ''),
  totals,
);
await page.goto(`${BASE}?share=${payload}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1400);
await page.evaluate(() => scrollTo(0, 0));
await shot(page, 'desktop-shared');
await desktop.close();

/* ------------------------------- Phone ------------------------------- */
const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  colorScheme: 'dark',
  locale: 'en-GB',
  isMobile: true,
  hasTouch: true,
});
const mp = await mobile.newPage();
mp.on('pageerror', (e) => console.error('mobile pageerror:', e.message));

await mp.goto(BASE, { waitUntil: 'networkidle' });
await mp.evaluate(() => document.fonts.ready);
await mp.evaluate(() => {
  document.documentElement.style.scrollBehavior = 'auto';
});
await mp.waitForTimeout(800);
const demoBtn = mp.locator('.empty-state button', { hasText: 'Load example ledger' });
await demoBtn.scrollIntoViewIfNeeded();
await mp.waitForTimeout(250);
await demoBtn.click();
await mp.waitForTimeout(1700);
await revealAll(mp);
await mp.evaluate(() => scrollTo(0, 0));
await mp.waitForTimeout(800);
await shot(mp, 'mobile-hero');
await instantScroll(mp, '#challenge .sec-head', 78, 800);
await shot(mp, 'mobile-challenge');
await instantScroll(mp, '#jar .sec-head', 78, 800);
await shot(mp, 'mobile-jar');
await instantScroll(mp, '#dashboard .sec-head', 78, 800);
await shot(mp, 'mobile-dashboard');
await instantScroll(mp, '#dashboard .chart-card', 76, 800);
await shot(mp, 'mobile-chart');
await instantScroll(mp, '#share .sec-head', 78, 800);
await shot(mp, 'mobile-share');
await instantScroll(mp, '#truth .sec-head', 78, 800);
await shot(mp, 'mobile-truth');
await instantScroll(mp, '#terminal .sec-head', 78, 800);
await mp.locator('.term-auth input[type=email]').fill('demo@keepyourfee.test');
await mp.locator('.term-auth input[type=password]').fill('demo');
await mp.locator('.term-auth .btn-lime').click();
await mp.waitForSelector('.term-start');
await mp.waitForTimeout(400);
await mp.locator('.term-start .btn-lime').click();
await mp.waitForSelector('.term-stats');
await mp.waitForTimeout(1200);
await mp.locator('.term-trade input[type=number]').fill('0.5');
await mp.locator('.term-trade .btn-lime').click();
await mp.waitForTimeout(2400);
await instantScroll(mp, '.term-stats', 76, 600);
await shot(mp, 'mobile-terminal');
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
console.log('mobile horizontal overflow px:', overflow);
await mobile.close();

/* ------------------------------- Banner ------------------------------ */
const dataUri = async (path, mime) => `data:${mime};base64,${(await readFile(path)).toString('base64')}`;
let html = await readFile('scripts/banner.html', 'utf8');
const replacements = {
  '{{FONT_ANTON}}': await dataUri('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2', 'font/woff2'),
  '{{FONT_BARLOW_500}}': await dataUri('node_modules/@fontsource/barlow/files/barlow-latin-500-normal.woff2', 'font/woff2'),
  '{{FONT_BARLOW_600}}': await dataUri('node_modules/@fontsource/barlow/files/barlow-latin-600-normal.woff2', 'font/woff2'),
  '{{FONT_MONO}}': await dataUri('node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2', 'font/woff2'),
  '{{IMG_DESKTOP}}': await dataUri(`${OUT}/desktop-kept.png`, 'image/png'),
  '{{IMG_PHONE}}': await dataUri(`${OUT}/mobile-hero.png`, 'image/png'),
};
for (const [key, value] of Object.entries(replacements)) html = html.split(key).join(value);

const bannerCtx = await browser.newContext({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 1 });
const bannerPage = await bannerCtx.newPage();
await bannerPage.setContent(html, { waitUntil: 'load' });
await bannerPage.evaluate(() => document.fonts.ready);
await bannerPage.waitForTimeout(500);
await bannerPage.screenshot({ path: `${OUT}/banner.png` });
console.log('shot banner (1280x640)');
await bannerCtx.close();

await browser.close();
console.log('done. totals:', totals);
