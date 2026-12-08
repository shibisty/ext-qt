/* Playwright fixtures: a fresh Chromium profile with dist/chrome loaded as an unpacked extension.
   Run `npm run build:chrome` first. Set CHROME_PATH to use a specific Chromium / Chrome for Testing binary
   (branded Google Chrome ignores --load-extension). */
import { test as base, chromium, type BrowserContext, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

export const DIST = fileURLToPath(new URL('../dist/chrome', import.meta.url));

export async function launch(): Promise<BrowserContext> {
  return chromium.launchPersistentContext('', {
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chromium' }),
    headless: true,
    viewport: { width: 1280, height: 800 },
    args: [`--disable-extensions-except=${DIST}`, `--load-extension=${DIST}`],
  });
}

export async function extensionId(ctx: BrowserContext): Promise<string> {
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');
  return new URL(sw.url()).host;
}

/** The tab the background script opens on install (page.html?welcome, then the query is removed). */
export async function welcomeTab(ctx: BrowserContext, id: string): Promise<Page> {
  const isWelcome = (p: Page) => p.url().startsWith(`chrome-extension://${id}/page.html`);
  return ctx.pages().find(isWelcome) ?? ctx.waitForEvent('page', { predicate: isWelcome });
}

export const test = base.extend<{ ctx: BrowserContext; id: string }>({
  ctx: async ({}, use) => { const ctx = await launch(); await use(ctx); await ctx.close(); },
  id: async ({ ctx }, use) => { await use(await extensionId(ctx)); },
});
export { expect } from '@playwright/test';
