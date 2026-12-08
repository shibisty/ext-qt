/* Regenerates the README screenshots (docs/screenshots/*.png) from the real extension in Chromium.
   Usage: npm run screenshots   (builds dist/chrome first)
   Needs a Chromium that can load unpacked extensions: `npx playwright install chromium`, or set CHROME_PATH
   to a Chrome for Testing / Chromium binary (branded Google Chrome ignores --load-extension). */
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = root + 'dist/chrome';
const out = root + 'docs/screenshots/';
mkdirSync(out, { recursive: true });

const PAGE = { width: 1280, height: 800 }, POPUP = { width: 420, height: 590 };

const ctx = await chromium.launchPersistentContext('', {
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chromium' }),
  headless: true, viewport: PAGE, locale: 'en-US', colorScheme: 'light',
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--lang=en-US'],
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker');
const id = new URL(sw.url()).host;
const url = view => `chrome-extension://${id}/${view}.html`;
const shot = async (page, name) => { await page.waitForTimeout(450); await page.screenshot({ path: out + name }); console.log('  ' + name); };

/** Put the app into a known state through its own UI. */
async function setText(page, text) {
  await page.locator('[data-tab="gen"]').click();
  await page.locator('#text').fill(text);
}
const preset = (page, id) => page.locator(`[data-preset="${id}"]`).click();

// 1. Welcome dialog: the page the background script opens right after installation.
const page = ctx.pages().find(p => p.url().startsWith(url('page'))) ?? await ctx.waitForEvent('page');
await page.waitForSelector('#dlgSettings[open]');
await shot(page, 'welcome.png');

// 2. Tour, step "Live preview".
await page.locator('#dlgTour').click();
for (let i = 0; i < 3; i++) await page.locator('.tour-next').click();
await shot(page, 'tour.png');
await page.keyboard.press('Escape');

// 3. Generator on the full page with a styled preset.
await setText(page, 'https://example.com/menu');
await preset(page, 4); // "Scan me"
await page.locator('#tab-gen details.card:nth-of-type(2) > summary').click(); // open "Dots"
await shot(page, 'generator.png');

// 4. Scanner: scan an image made by the generator itself (Wi-Fi network card).
const wifi = 'WIFI:T:WPA;S:Cafe Guest;P:latte-2024;;';
await setText(page, wifi);
await preset(page, 0);
await page.waitForTimeout(200);
const png = await page.locator('#preview').screenshot();
await page.locator('[data-tab="scan"]').click();
await page.locator('#imgFile').setInputFiles({ name: 'wifi.png', mimeType: 'image/png', buffer: png });
await page.locator('#resText').waitFor();
await shot(page, 'scan.png');
await page.locator('[data-tab="gen"]').click();

// 5. Popup.
const popup = await ctx.newPage();
await popup.setViewportSize(POPUP);
await popup.goto(url('popup'));
await popup.waitForSelector('#preview svg');
await setText(popup, 'https://example.com');
await preset(popup, 7); // "Neon"
await shot(popup, 'popup.png');

// 6. Accessibility: dark theme, high contrast, larger text and buttons.
await popup.locator('#btnA11y').click();
await popup.locator('[data-bind="theme"]').selectOption('dark');
await popup.locator('[data-bind="a11y.text"]').selectOption('1.15');
for (const k of ['contrast', 'focus', 'targets']) await popup.locator(`[data-bind="a11y.${k}"]`).check();
await popup.locator('#dlgDone').click();
await popup.evaluate(() => { document.querySelector('main').scrollTop = 0; });
await popup.locator('#btnLang').focus();
await popup.keyboard.press('Tab'); // keyboard focus, so the strong focus outline shows on the settings button
await shot(popup, 'accessibility.png');
await popup.locator('#btnA11y').click();

// 7. Right-to-left: the popup in Arabic (settings are shared, so reset the look first).
for (const k of ['contrast', 'focus', 'targets']) await popup.locator(`[data-bind="a11y.${k}"]`).uncheck();
await popup.locator('[data-bind="a11y.text"]').selectOption('1');
await popup.locator('[data-bind="theme"]').selectOption('light');
await popup.locator('#langSel').selectOption('ar');
await popup.locator('#dlgDone').click();
await preset(popup, 5); // "Ocean"
await shot(popup, 'arabic.png');

await ctx.close();
console.log(`Saved to ${out}`);
