// @vitest-environment jsdom
/* First run: the page opened by the background script with ?welcome shows the welcome dialog once. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const html = readFileSync(join(__dirname, '../src/page.html'), 'utf8');
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

describe('welcome dialog', () => {
  beforeAll(async () => {
    localStorage.clear();
    history.replaceState(null, '', '/page.html?welcome');
    document.documentElement.innerHTML = html.replace(/^<!doctype html>\s*<html[^>]*>/i, '').replace(/<\/html>\s*$/, '').replace(/<script[^>]*><\/script>/g, '');
    document.body.dataset.view = 'page';
    await import('../src/app/main');
    await vi.waitFor(() => expect($<HTMLDialogElement>('#dlgSettings').open).toBe(true));
  });

  it('opens in welcome mode and cleans the URL', () => {
    expect($('#dlgTitle').textContent).toBe('Welcome to QR Studio');
    expect($('#dlgIntro').hidden).toBe(false);
    expect($('#dlgDone').textContent).toBe('Skip');
    expect($('#dlgTour').classList.contains('pri')).toBe(true);
    expect(location.search).toBe('');
  });
  it('"Skip" closes it and remembers that onboarding is done', () => {
    $('#dlgDone').click();
    expect($<HTMLDialogElement>('#dlgSettings').open).toBe(false);
    expect(localStorage.getItem('qrstudio.onboarding')).toBe('done');
  });
  it('reopened later it is the normal settings dialog', () => {
    $('#btnA11y').click();
    expect($('#dlgTitle').textContent).toBe('Settings');
    expect($('#dlgDone').textContent).toBe('Done');
  });
});
