/* End-to-end checks on the real extension (dist/chrome) in Chromium: first-run welcome, settings shared
   between views, the tour, languages and right-to-left layout, and scanning a real image. */
import { test, expect, welcomeTab } from './fixtures';
import { deflateSync, crc32 } from 'node:zlib';
import { encode } from '../src/lib/qr-encode';

/** Minimal PNG writer for a black-on-white QR matrix (no image library needed). */
function qrPng(text: string, scale = 8, quiet = 4): Buffer {
  const m = encode(text).modules, n = m.length, side = (n + 2 * quiet) * scale;
  const raw = Buffer.alloc((side + 1) * side, 255);
  for (let y = 0; y < side; y++) {
    raw[y * (side + 1)] = 0; // filter: none
    for (let x = 0; x < side; x++) {
      const mx = Math.floor(x / scale) - quiet, my = Math.floor(y / scale) - quiet;
      if (mx >= 0 && my >= 0 && mx < n && my < n && m[my][mx]) raw[y * (side + 1) + 1 + x] = 0;
    }
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(side, 0); ihdr.writeUInt32BE(side, 4); ihdr[8] = 8; ihdr[9] = 0; // 8-bit grey
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('installation opens the welcome page once; Skip finishes onboarding', async ({ ctx, id }) => {
  const page = await welcomeTab(ctx, id);
  const dlg = page.locator('#dlgSettings');
  await expect(dlg).toBeVisible();
  await expect(page.locator('#dlgTitle')).toHaveText('Welcome to QR Studio');
  await expect(page).toHaveURL(`chrome-extension://${id}/page.html`); // ?welcome removed
  await expect(page.locator('#langSel')).toBeFocused();
  await page.locator('#dlgDone').click();
  await expect(dlg).toBeHidden();
  await page.reload();
  await page.waitForSelector('#preview svg');
  await expect(dlg).toBeHidden();
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.waitForSelector('#preview svg');
  await expect(popup.locator('#dlgSettings')).toBeHidden();
});

test('Esc on the welcome dialog also counts as done', async ({ ctx, id }) => {
  const page = await welcomeTab(ctx, id);
  await expect(page.locator('#dlgSettings')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#dlgSettings')).toBeHidden();
  // the flag is written asynchronously after the dialog closes
  await expect.poll(async () => (await page.evaluate(() => chrome.storage.local.get('qrstudio.onboarding')))['qrstudio.onboarding']).toBe('done');
});

test('accessibility settings apply at once and reach other open views', async ({ ctx, id }) => {
  const page = await welcomeTab(ctx, id);
  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 420, height: 590 });
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.locator('#dlgDone').click(); // the popup also shows the pending welcome; dismiss it there
  await expect(page.locator('#dlgSettings')).toBeVisible();
  await page.locator('[data-bind="a11y.contrast"]').check();
  await page.locator('[data-bind="a11y.targets"]').check();
  await page.locator('[data-bind="a11y.text"]').selectOption('1.5');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-contrast', '1');
  await expect(html).toHaveAttribute('data-targets', '1');
  const btn = await page.locator('#btnTheme').boundingBox();
  expect(btn!.height).toBeGreaterThanOrEqual(40);
  // synced through chrome.storage to the popup that is already open
  await expect(popup.locator('html')).toHaveAttribute('data-contrast', '1');
  await expect(popup.locator('html')).toHaveCSS('--fs', '1.5');
  const fontSize = await popup.locator('body').evaluate(b => parseFloat(getComputedStyle(b).fontSize));
  expect(fontSize).toBeCloseTo(19.5, 1);
});

test('the tour walks every step in the extension, highlighting each target on screen', async ({ ctx, id }) => {
  for (const [view, size] of [['page', { width: 1280, height: 800 }], ['popup', { width: 420, height: 590 }]] as const) {
    const page = await ctx.newPage();
    await page.setViewportSize(size);
    await page.goto(`chrome-extension://${id}/${view}.html`);
    await page.waitForSelector('#preview svg');
    if (await page.locator('#dlgSettings').isVisible()) await page.locator('#dlgDone').click();
    await page.locator('#btnA11y').click();
    await page.locator('#dlgTour').click();
    const titles: string[] = [];
    for (let i = 0; i < 8; i++) {
      await expect(page.locator('.tour-step')).toHaveText(`Step ${i + 1} of 8`);
      titles.push(await page.locator('#tourTitle').innerText());
      await page.waitForTimeout(400); // smooth scrolling
      const hole = (await page.locator('.tour-hole').boundingBox())!, card = (await page.locator('.tour-card').boundingBox())!;
      expect(hole.width, `${view} step ${i + 1}`).toBeGreaterThan(10);
      expect(hole.y + hole.height).toBeGreaterThan(0);
      expect(hole.y).toBeLessThan(size.height);
      expect(card.x).toBeGreaterThanOrEqual(0);
      expect(card.x + card.width).toBeLessThanOrEqual(size.width);
      expect(card.y).toBeGreaterThanOrEqual(0);
      expect(card.y + card.height).toBeLessThanOrEqual(size.height);
      await page.keyboard.press('ArrowRight');
    }
    await expect(page.locator('.tour')).toHaveCount(0);
    expect(titles[5]).toBe('Scan codes');
    expect(titles[6]).toBe('Popup, sidebar or page');
    await expect(page.locator('#tab-gen')).toHaveClass(/on/);
    await page.close();
  }
});

test('language: picked in settings, persisted, Arabic switches to right-to-left', async ({ ctx, id }) => {
  const page = await welcomeTab(ctx, id);
  await page.locator('#langSel').selectOption('ru');
  await expect(page.locator('#dlgTitle')).toHaveText('Добро пожаловать в QR Studio');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await page.locator('#langSel').selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#btnLang')).toHaveText('AR');
  await page.locator('#dlgDone').click();
  // tools sit on the left in right-to-left layout
  const tools = (await page.locator('.tools').boundingBox())!, brand = (await page.locator('.brand').boundingBox())!;
  expect(tools.x).toBeLessThan(brand.x);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.locator('#btnLang').click();
  await page.locator('#langSel').selectOption('auto');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en'); // the test browser runs in English
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('scanning an image file with the keyboard-reachable picker', async ({ ctx, id }) => {
  const page = await welcomeTab(ctx, id);
  await page.locator('#dlgDone').click();
  await page.locator('[data-tab="scan"]').click();
  await page.locator('#imgFile').setInputFiles({ name: 'wifi.png', mimeType: 'image/png', buffer: qrPng('WIFI:T:WPA;S:Cafe Guest;P:latte-2024;;') });
  await expect(page.locator('#resText')).toHaveText('WIFI:T:WPA;S:Cafe Guest;P:latte-2024;;');
  await expect(page.locator('.kv')).toContainText('Cafe Guest');
  // the drop zone opens the same picker from the keyboard (Enter and Space). Count clicks on the file input:
  // headless Chromium does not reliably report the native file dialog itself.
  await page.evaluate(() => {
    const w = window as unknown as { picks: number };
    w.picks = 0;
    document.querySelector('#imgFile')!.addEventListener('click', e => { w.picks++; e.preventDefault(); });
  });
  await page.locator('#drop').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => (window as unknown as { picks: number }).picks)).toBe(2);
});
