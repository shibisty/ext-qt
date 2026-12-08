import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { en, translate, format, loadDict } from '../src/lib/i18n';
import { LOCALES, LOCALE_NAMES, STORE_ONLY_LOCALES, resolveLocale, isRtl, htmlLang, isLocale } from '../src/lib/locales';
import { FILL_TYPES, FRAMES, LOGO_SHAPES, PATTERNS, OUTER, INNER } from '../src/lib/qr-render';
import { PRESETS } from '../src/app/state';
import { CONTENT_KINDS } from '../src/app/scan-utils';
import { ONBOARDING_KEY } from '../src/app/onboarding';

const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'src');
const EN = en as Record<string, string>;
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as Record<string, unknown>;

describe('UI dictionaries', () => {
  const others = LOCALES.filter(l => l !== 'en');

  it('there is one JSON file per UI language and no strays', () => {
    const files = readdirSync(join(SRC, 'locales')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
    expect(files).toEqual([...others].sort());
  });

  it.each(others)('%s: same keys as English, non-empty, same {placeholders}', code => {
    const dict = readJson(join(SRC, 'locales', `${code}.json`)) as Record<string, string>;
    expect(Object.keys(dict).sort()).toEqual(Object.keys(EN).sort());
    for (const [k, v] of Object.entries(dict)) {
      expect(typeof v, `${code}.${k}`).toBe('string');
      expect(v.trim(), `${code}.${k}`).not.toBe('');
      expect(placeholders(v), `${code}.${k}`).toEqual(placeholders(EN[k]));
    }
  });

  it('loadDict returns English for en and the JSON for others', async () => {
    expect(await loadDict('en')).toBe(en);
    expect((await loadDict('ru')).tabGen).toBe('Генерация');
  });

  it('every data-i18n key used in the HTML pages exists', () => {
    for (const f of readdirSync(SRC).filter(f => f.endsWith('.html'))) {
      const html = readFileSync(join(SRC, f), 'utf8');
      for (const [, key] of html.matchAll(/data-i18n(?:-ph|-title|-aria)?="(\w+)"/g)) expect(EN, `${f}: ${key}`).toHaveProperty(key);
    }
  });

  it('every literal t("…") / step("…") key in the app exists', () => {
    const code = readFileSync(join(SRC, 'app/main.ts'), 'utf8');
    const keys = [...code.matchAll(/\bt\('(\w+)'[),]/g)].map(m => m[1]);
    expect(keys.length).toBeGreaterThan(30);
    for (const k of keys) expect(EN, k).toHaveProperty(k);
    const steps = [...code.matchAll(/step\([^,]+, '(\w+)'/g)].map(m => m[1]);
    expect(steps.length).toBe(8);
    for (const k of steps) { expect(EN).toHaveProperty(k); expect(EN).toHaveProperty(k + 'T'); }
  });

  it('dynamic key families are complete', () => {
    for (const x of ['auto', 'light', 'dark']) expect(EN).toHaveProperty('theme_' + x);
    for (const x of FILL_TYPES) expect(EN).toHaveProperty('fill_' + x);
    for (const x of FRAMES) expect(EN).toHaveProperty('frame_' + x);
    for (const x of LOGO_SHAPES) expect(EN).toHaveProperty('shape_' + x);
    for (const x of [...PATTERNS, ...OUTER, ...INNER]) expect(EN).toHaveProperty('shp_' + x);
    for (const p of PRESETS) expect(EN).toHaveProperty('preset_' + p.id);
    for (const k of CONTENT_KINDS) expect(EN).toHaveProperty('type_' + k);
  });
});

describe('translate / format', () => {
  it('falls back to English, then to the key', () => {
    expect(translate({ tabGen: 'X' }, 'tabGen')).toBe('X');
    expect(translate({}, 'tabGen')).toBe('Generate');
    expect(translate({}, 'no_such_key')).toBe('no_such_key');
  });
  it('fills {placeholders}', () => {
    expect(translate({}, 'tourStep', { n: 2, total: 8 })).toBe('Step 2 of 8');
    expect(format('{a} and {b}', { a: 1 })).toBe('1 and {b}');
  });
});

describe('locales', () => {
  it.each([
    ['ru-RU', 'ru'], ['RU', 'ru'], ['uk', 'uk'], ['de-AT', 'de'], ['en-GB', 'en'], ['en', 'en'],
    ['pt-BR', 'pt_BR'], ['pt-PT', 'pt_PT'], ['pt', 'pt_PT'], ['es', 'es'], ['es-ES', 'es'], ['es-MX', 'es_419'], ['es-419', 'es_419'],
    ['zh-CN', 'zh_CN'], ['zh', 'zh_CN'], ['zh-TW', 'zh_TW'], ['zh-HK', 'zh_TW'], ['zh-Hant', 'zh_TW'], ['zh-Hans-HK', 'zh_CN'],
    ['iw', 'he'], ['in', 'id'], ['tl', 'fil'], ['nb-NO', 'no'], ['nn', 'no'], ['fr_CA', 'fr'], ['xx', 'en'], ['', 'en'], [undefined, 'en'],
  ] as const)('%s -> %s', (tag, want) => expect(resolveLocale(tag)).toBe(want));

  it('only Arabic, Persian and Hebrew are right-to-left', () => {
    expect(LOCALES.filter(isRtl).sort()).toEqual(['ar', 'fa', 'he']);
  });
  it('every locale has a native name; html lang uses hyphens', () => {
    for (const l of LOCALES) expect(LOCALE_NAMES[l]).toBeTruthy();
    expect(new Set(Object.values(LOCALE_NAMES)).size).toBe(LOCALES.length);
    expect(htmlLang('pt_BR')).toBe('pt-BR');
    expect(isLocale('es_419')).toBe(true);
    expect(isLocale('en_GB')).toBe(false);
  });
});

describe('store locales (public/_locales)', () => {
  const dir = join(ROOT, 'public/_locales');
  const all = [...LOCALES, ...STORE_ONLY_LOCALES];

  it('has exactly the 54 codes the Chrome Web Store recognises', () => {
    expect(all).toHaveLength(54);
    expect(readdirSync(dir).sort()).toEqual([...all].sort());
  });
  it.each(all)('%s: name ≤ 75 chars, description ≤ 132 chars, title present', code => {
    const p = join(dir, code, 'messages.json');
    expect(existsSync(p)).toBe(true);
    const m = readJson(p) as Record<string, { message: string }>;
    expect(Object.keys(m).sort()).toEqual(['actionTitle', 'extDescription', 'extName']);
    expect(m.extName.message.length).toBeLessThanOrEqual(75);
    expect(m.extName.message).toMatch(/^QR Studio/);
    expect(m.extDescription.message.length).toBeLessThanOrEqual(132);
    expect(m.extDescription.message.trim()).not.toBe('');
    expect(m.actionTitle.message).toBe('QR Studio');
  });
});

describe('onboarding', () => {
  it('background.ts uses the same storage key as the app', () => {
    const bg = readFileSync(join(SRC, 'background.ts'), 'utf8');
    expect(bg).toContain(`'${ONBOARDING_KEY}'`);
    expect(bg).not.toMatch(/^import /m); // must stay a single standalone file
  });
});
