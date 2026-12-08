// @vitest-environment jsdom
/* Smoke test: boot the real UI on page.html (no extension APIs -> localStorage path). */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const html = readFileSync(join(__dirname, '../src/page.html'), 'utf8');
const flush = () => new Promise(r => setTimeout(r, 0));
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

describe('app (page view)', () => {
  beforeAll(async () => {
    localStorage.clear();
    document.documentElement.innerHTML = html.replace(/^<!doctype html>\s*<html[^>]*>/i, '').replace(/<\/html>\s*$/, '').replace(/<script[^>]*><\/script>/g, '');
    document.body.dataset.view = 'page';
    await import('../src/app/main');
    await flush();
  });

  it('renders the default QR preview and metadata', () => {
    expect($('#preview').querySelector('svg')).not.toBeNull();
    expect($('#meta').textContent).toMatch(/^v\d+ · \d+×\d+ · ECC [LMQH]/);
  });
  it('fills in translated labels', () => {
    expect($('[data-tab="gen"]').textContent).toBe('Generate');
    expect($('#btnLang').textContent).toBe('EN');
  });
  it('builds pattern, corner and preset pickers', () => {
    expect(document.querySelectorAll('[data-grid="style.pattern"] button').length).toBe(8);
    expect(document.querySelectorAll('#presets button').length).toBe(8);
    expect(document.querySelectorAll('.fill').length).toBe(4);
  });
  it('re-renders when the content changes and persists state', async () => {
    vi.useFakeTimers();
    const ta = $<HTMLTextAreaElement>('#text');
    ta.value = 'hi there';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(200);
    vi.useRealTimers();
    const saved = JSON.parse(localStorage.getItem('qrstudio.v1')!);
    expect(saved.state.text).toBe('hi there');
    expect($('#meta').textContent).toContain('v1');
  });
  it('shows a message for empty content', () => {
    vi.useFakeTimers();
    const ta = $<HTMLTextAreaElement>('#text');
    ta.value = '';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(50);
    vi.useRealTimers();
    expect($('#preview').textContent).toBe('Enter some content to build a QR code');
  });
  it('labels the preview and pickers for screen readers', () => {
    vi.useFakeTimers();
    const ta = $<HTMLTextAreaElement>('#text');
    ta.value = 'hi there'; ta.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(50);
    vi.useRealTimers();
    expect($('#preview').getAttribute('aria-label')).toBe('QR code: hi there');
    expect($('#preview svg').getAttribute('aria-hidden')).toBe('true');
    const sq = $('[data-grid="style.pattern"] [data-val="dots"]');
    expect(sq.getAttribute('aria-label')).toBe('Dots');
    expect(sq.getAttribute('aria-pressed')).toBe('false');
    expect($('[data-preset="3"]').getAttribute('aria-label')).toBe('Sunset');
    expect($('#btnA11y').getAttribute('aria-label')).toBe('Settings and accessibility');
    expect($('[data-tab="gen"]').getAttribute('aria-selected')).toBe('true');
    expect($('[data-tab="scan"]').tabIndex).toBe(-1);
    // the image upload inputs are focusable (visually hidden, not [hidden])
    document.querySelectorAll<HTMLInputElement>('input[type=file]').forEach(i => expect(i.hidden).toBe(false));
  });
  it('moves between tabs with the arrow keys', () => {
    $('[data-tab="gen"]').focus();
    $('.tabs').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect($('#tab-scan').classList.contains('on')).toBe(true);
    expect(document.activeElement).toBe($('[data-tab="scan"]'));
    $('.tabs').dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect($('#tab-gen').classList.contains('on')).toBe(true);
  });
  it('opens settings from the language button and applies accessibility switches at once', () => {
    $('#btnLang').click();
    const dlg = $<HTMLDialogElement>('#dlgSettings');
    expect(dlg.open).toBe(true);
    expect($('#dlgTitle').textContent).toBe('Settings');
    expect($('#dlgIntro').hidden).toBe(true);
    expect(document.activeElement).toBe($('#langSel'));
    expect($('#langSel').querySelectorAll('option')).toHaveLength(53); // auto + 52 languages
    const contrast = $<HTMLInputElement>('[data-bind="a11y.contrast"]');
    contrast.checked = true; contrast.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.documentElement.dataset.contrast).toBe('1');
    const size = $<HTMLSelectElement>('[data-bind="a11y.text"]');
    size.value = '1.3'; size.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.documentElement.style.getPropertyValue('--fs')).toBe('1.3');
  });
  it('switches language from the settings dialog (lazy-loaded dictionary)', async () => {
    const sel = $<HTMLSelectElement>('#langSel');
    sel.value = 'ru'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect($('[data-tab="gen"]').textContent).toBe('Генерация'));
    expect(document.documentElement.lang).toBe('ru');
    expect($('#dlgTitle').textContent).toBe('Настройки');
    expect($('#btnLang').textContent).toBe('RU');
    sel.value = 'ar'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(document.documentElement.dir).toBe('rtl'));
    sel.value = 'ru'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(document.documentElement.dir).toBe('ltr'));
    await vi.waitFor(() => expect(JSON.parse(localStorage.getItem('qrstudio.v1')!).state.lang).toBe('ru'));
  });
  it('starts the tour from settings; steps that need the extension are skipped', () => {
    $('#dlgTour').click();
    expect($<HTMLDialogElement>('#dlgSettings').open).toBe(false);
    expect(document.querySelector('.tour')).not.toBeNull();
    expect($('.tour-step').textContent).toBe('Шаг 1 из 7'); // no view switcher outside the extension
    expect($('#tourTitle').textContent).toBe('Что закодировать');
    for (let i = 0; i < 5; i++) $('.tour-next').click();
    expect($('#tab-scan').classList.contains('on')).toBe(true); // the scan step switched tabs
    $('.tour-next').click(); $('.tour-next').click();
    expect(document.querySelector('.tour')).toBeNull();
    expect($('#tab-gen').classList.contains('on')).toBe(true); // back where it started
  });
  it('switches tabs', () => {
    $<HTMLButtonElement>('[data-tab="scan"]').click();
    expect($('#tab-scan').classList.contains('on')).toBe(true);
    expect($('#scanHist').textContent).toContain('Пока ничего не сканировали');
  });
  it('applies a preset', () => {
    $<HTMLButtonElement>('[data-tab="gen"]').click();
    $<HTMLButtonElement>('#presets [data-preset="0"]').click();
    expect($('[data-grid="style.pattern"] button.on').dataset.val).toBe('square');
  });
  it('hides extension-only controls outside the extension', () => {
    expect($('#useTab').hidden).toBe(true);
    expect($('#tabBtn').hidden).toBe(true);
    document.querySelectorAll<HTMLElement>('[data-goto]').forEach(b => expect(b.hidden).toBe(true));
  });
});
