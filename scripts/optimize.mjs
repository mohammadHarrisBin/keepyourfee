// Converts the Playwright PNGs in ./shots into the webp files under docs/.
// Run with: npm install --no-save sharp && node scripts/optimize.mjs
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

await mkdir('docs/screenshots', { recursive: true });

async function out(src, dest, width, quality) {
  let img = sharp(src);
  if (width) img = img.resize({ width, withoutEnlargement: true });
  await img.webp({ quality, effort: 6 }).toFile(dest);
  console.log('webp', dest);
}

await out('shots/banner.png', 'docs/banner.webp', null, 72);
await out('shots/desktop-hero.png', 'docs/screenshots/desktop-hero.webp', 1200, 68);
await out('shots/desktop-kept.png', 'docs/screenshots/desktop-challenge.webp', 1200, 68);
await out('shots/desktop-jar.png', 'docs/screenshots/desktop-jar.webp', 1200, 68);
await out('shots/el-dashboard.png', 'docs/screenshots/desktop-dashboard.webp', 1000, 66);
await out('shots/el-share.png', 'docs/screenshots/desktop-share.webp', 1000, 68);
await out('shots/desktop-terminal.png', 'docs/screenshots/desktop-terminal.webp', 1200, 68);
for (const n of ['mobile-hero', 'mobile-challenge', 'mobile-jar', 'mobile-terminal', 'mobile-dashboard', 'mobile-chart', 'mobile-share']) {
  await out(`shots/${n}.png`, `docs/screenshots/${n}.webp`, 390, 72);
}
