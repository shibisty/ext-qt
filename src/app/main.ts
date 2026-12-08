/* UI controller shared by popup.html, sidebar.html and page.html (body[data-view] tells them apart). */
import { encode, type QRCode } from '../lib/qr-encode';
import { decode } from '../lib/qr-decode';
import { render, outerPath, innerPath, esc, PATTERNS, OUTER, INNER, type QRStyle, type OuterShape, type InnerShape, type Pattern } from '../lib/qr-render';
import { translate, loadDict, type Dict, type Params } from '../lib/i18n';
import { LOCALES, LOCALE_NAMES, resolveLocale, isRtl, htmlLang, type Locale } from '../lib/locales';
import { ext, hasExt, sidePanelClose } from './ext';
import {
  createDefault, PRESETS, STORAGE_KEY, fill, merge, clone, getP, setP, applyPreset, pushHistory,
  type AppState, type Theme, type Tab,
} from './state';
import { kindOf, wifiOf, contrastWarn, fileStamp } from './scan-utils';
import { applyA11y } from './a11y';
import { startTour, type TourStep } from './tour';
import { getOnboarding, setOnboarding, shouldWelcome } from './onboarding';

type View = 'popup' | 'sidebar' | 'page';
interface Saved { by: string; t: number; state: AppState }

const view = (document.body.dataset.view || 'page') as View;
const ME = Math.random().toString(36).slice(2);
const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document): T => r.querySelector<T>(s) as T;
const $$ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document): T[] => [...r.querySelectorAll<T>(s)];
const errText = (e: unknown) => String((e as Error)?.message || e);

/* ---------- state ---------- */
const DEFAULT = createDefault();
let state: AppState = clone(DEFAULT);

/* ---------- storage ---------- */
let saveT: ReturnType<typeof setTimeout> | undefined;
const payload = (): Saved => ({ by: ME, t: Date.now(), state });
async function loadState(): Promise<void> {
  let saved: Saved | null = null;
  try {
    if (hasExt) saved = (await ext!.storage.local.get(STORAGE_KEY))[STORAGE_KEY] as Saved | null;
    else saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Saved | null;
  } catch { /* ignore */ }
  if (saved && saved.state) state = merge(DEFAULT, saved.state);
}
function persistNow(): void {
  clearTimeout(saveT);
  try {
    if (hasExt) void ext!.storage.local.set({ [STORAGE_KEY]: payload() });
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(payload()));
  } catch { /* quota */ }
}
function persist(): void { clearTimeout(saveT); saveT = setTimeout(persistNow, 120); }
if (hasExt && ext!.storage.onChanged) ext!.storage.onChanged.addListener(ch => {
  const c = ch[STORAGE_KEY], nv = c?.newValue as Saved | undefined;
  if (!nv || nv.by === ME) return;
  state = merge(DEFAULT, nv.state); void applyAll();
});

/* ---------- i18n / theme ---------- */
let dict: Dict = {};
let locale: Locale = 'en';
const t = (k: string, p?: Params) => translate(dict, k, p);
const currentLocale = (): Locale => (state.lang === 'auto' ? resolveLocale(navigator.language) : state.lang);

/** Load the dictionary for the chosen language (once per change) and set <html lang/dir>. */
async function ensureLang(): Promise<void> {
  const want = currentLocale();
  if (want !== locale || !Object.keys(dict).length) {
    const d = await loadDict(want);
    if (want !== currentLocale()) return; // the user picked another language while this one loaded
    dict = d; locale = want;
  }
  document.documentElement.lang = htmlLang(locale);
  document.documentElement.dir = isRtl(locale) ? 'rtl' : 'ltr';
}

const setLabel = (e: Element, text: string) => { e.setAttribute('aria-label', text); };
/** Theme button icons (inline SVG renders the same on every OS, unlike ◐ ☀ ☾ glyphs). */
const THEME_ICONS: Record<Theme, string> = {
  auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
  light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>',
  dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z"/></svg>',
};
function applyI18n(): void {
  $$('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n!); });
  $$<HTMLInputElement>('[data-i18n-ph]').forEach(e => { e.placeholder = t(e.dataset.i18nPh!); });
  $$('[data-i18n-title]').forEach(e => { e.title = t(e.dataset.i18nTitle!); });
  $$('[data-i18n-aria]').forEach(e => setLabel(e, t(e.dataset.i18nAria!)));
  const btnLang = $('#btnLang');
  btnLang.textContent = locale.split('_')[0].toUpperCase(); btnLang.title = t('lang'); setLabel(btnLang, `${t('lang')}: ${LOCALE_NAMES[locale]}`);
  const btnTheme = $('#btnTheme'), themeText = `${t('theme')}: ${t('theme_' + state.theme)}`;
  btnTheme.innerHTML = THEME_ICONS[state.theme]; btnTheme.title = themeText; setLabel(btnTheme, themeText);
  $$('[data-grid] button').forEach(b => { b.title = t('shp_' + b.dataset.val); setLabel(b, b.title); });
  $$('[data-preset]').forEach(b => { b.title = t('preset_' + PRESETS[+b.dataset.preset!].id); setLabel(b, b.title); });
  const auto = $('#langSel').querySelector('option[value="auto"]'); if (auto) auto.textContent = t('langAuto');
  renderDialogMode();
}
function applyTheme(): void {
  // the theme is also bound in the settings dialog, so this runs on every state change
  if (state.theme === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = state.theme;
}
let toastT: ReturnType<typeof setTimeout> | undefined;
function toast(msg: string): void {
  const e = $('#toast'); e.textContent = msg; e.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1800);
}

/* ---------- build dynamic UI ---------- */
function fillHTML(p: string, types: string[]): string {
  return `<div class="fill" data-fillpath="${p}">
  <select data-bind="${p}.type">${types.map(x => `<option value="${x}" data-i18n="fill_${x}"></option>`).join('')}</select>
  <div class="fx solid"><input type="color" data-bind="${p}.color" data-i18n-aria="color"><input type="text" class="hex" dir="ltr" maxlength="7" data-bind="${p}.color" data-i18n-aria="hexColor"></div>
  <div class="fx gradient"><select data-bind="${p}.grad" data-i18n-aria="fill_gradient"><option value="linear" data-i18n="linear"></option><option value="radial" data-i18n="radial"></option></select>
    <input type="color" data-bind="${p}.c1" data-i18n-aria="gradStart" data-i18n-title="gradStart"><input type="color" data-bind="${p}.c2" data-i18n-aria="gradEnd" data-i18n-title="gradEnd"><label class="rng"><span data-i18n="angle"></span><input type="range" min="0" max="360" step="5" data-bind="${p}.angle"></label></div>
  <div class="fx image"><label class="btn"><span data-i18n="upload"></span><input type="file" accept="image/*" class="vh" data-file="${p}.img"></label><img class="thumb" data-src="${p}.img" alt=""><button type="button" class="btn ghost" data-clear="${p}.img" data-i18n-aria="remove" data-i18n-title="remove">✕</button></div></div>`;
}
$$('[data-fill]').forEach(e => { e.outerHTML = fillHTML(e.dataset.fill!, e.dataset.types!.split(',')); });

// "<div class=lbl><span>Caption</span><control-group>" is not a <label>: wire the caption up for screen readers.
$$('div.lbl > span[data-i18n]').forEach((caption, i) => {
  const group = caption.nextElementSibling as HTMLElement | null; if (!group) return;
  caption.id ||= `cap${i}`;
  group.setAttribute('role', 'group'); group.setAttribute('aria-labelledby', caption.id);
  group.querySelector(':scope > select')?.setAttribute('aria-labelledby', caption.id);
});

const SAMPLE = encode('QR Studio', { ecl: 'L' });
const thumbStyle = (o: Partial<QRStyle>): QRStyle => Object.assign({
  pattern: 'square', gap: 0, outer: 'square', inner: 'square', quiet: 0, data: { type: 'solid', color: 'currentColor' },
  cOuter: { type: 'inherit' }, cInner: { type: 'inherit' }, bg: { type: 'none' }, bgRadius: 0, logo: {}, frame: { style: 'none' },
} satisfies QRStyle, o);
function cornerThumb(kind: 'outer' | 'inner', val: string): string {
  const o = (kind === 'outer' ? val : 'square') as OuterShape, i = (kind === 'inner' ? val : 'square') as InnerShape;
  return `<svg viewBox="-.4 -.4 7.8 7.8"><path fill-rule="evenodd" fill="currentColor" d="${outerPath(o, 0, 0, 'tl')}"/><path fill="currentColor" d="${innerPath(i, 2, 2, 'tl')}"/></svg>`;
}
$$('[data-grid]').forEach(g => {
  const p = g.dataset.grid!, kind = p.split('.')[1] as 'pattern' | 'outer' | 'inner';
  const list: readonly string[] = { pattern: PATTERNS, outer: OUTER, inner: INNER }[kind];
  g.innerHTML = list.map(v => `<button data-val="${v}" type="button" aria-pressed="false">${kind === 'pattern' ? render(SAMPLE, thumbStyle({ pattern: v as Pattern })).svg : cornerThumb(kind, v)}</button>`).join('');
});
const presetBase = thumbStyle({
  data: fill({}), cOuter: fill({ type: 'inherit' }), cInner: fill({ type: 'inherit' }), bg: fill({ color: '#ffffff' }), quiet: 1,
  frame: { style: 'none', color: '#000', text: '', textColor: '#fff', width: 1 },
});
$('#presets').innerHTML = PRESETS.map((p, i) => `<button data-preset="${i}" type="button">${render(SAMPLE, merge(presetBase, p.s)).svg}</button>`).join('');
$$('[data-grid] svg, #presets svg').forEach(svg => svg.setAttribute('aria-hidden', 'true'));
$('#langSel').innerHTML = `<option value="auto"></option>` + [...LOCALES]
  .sort((a, b) => LOCALE_NAMES[a].localeCompare(LOCALE_NAMES[b]))
  .map(l => `<option value="${l}" lang="${htmlLang(l)}">${esc(LOCALE_NAMES[l])}</option>`).join('');

/* ---------- sync UI from state ---------- */
function showIf(expr: string): boolean {
  const [p, vals] = expr.split('='), v = getP(state, p);
  return vals === '*' ? !!v : vals.split('|').includes(String(v));
}
function syncUI(): void {
  $$<HTMLInputElement>('[data-bind]').forEach(el => {
    const v = getP(state, el.dataset.bind!);
    if (el.type === 'checkbox') el.checked = !!v;
    else if (document.activeElement !== el && String(el.value) !== String(v)) el.value = String(v);
  });
  $$('.fill').forEach(f => { f.dataset.type = String(getP(state, f.dataset.fillpath + '.type')); });
  $$('[data-grid]').forEach(g => $$('button', g).forEach(b => {
    const on = b.dataset.val === getP(state, g.dataset.grid!);
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  }));
  $$<HTMLImageElement>('img[data-src]').forEach(i => { const v = getP(state, i.dataset.src!) as string; if (v) i.src = v; else i.removeAttribute('src'); });
  $$('[data-showif]').forEach(e => { e.hidden = !showIf(e.dataset.showif!); });
  $$('.tabs button').forEach(b => {
    const on = b.dataset.tab === state.tab;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
  });
  $<HTMLSelectElement>('#langSel').value = state.lang;
  $$('.pane').forEach(p => p.classList.toggle('on', p.id === 'tab-' + state.tab));
}
async function applyAll(): Promise<void> {
  await ensureLang();
  applyTheme(); applyA11y(state.a11y); applyI18n(); syncUI(); renderPreview(); renderScan();
}
let rT: ReturnType<typeof setTimeout> | undefined;
function changed(): void { applyTheme(); applyA11y(state.a11y); syncUI(); clearTimeout(rT); rT = setTimeout(renderPreview, 30); persist(); }

document.addEventListener('input', e => {
  const el = e.target as HTMLInputElement, p = el.dataset && el.dataset.bind; if (!p) return;
  let v: string | number | boolean;
  if (el.type === 'checkbox') v = el.checked;
  else if (el.type === 'range' || el.type === 'number' || 'num' in el.dataset) v = parseFloat(el.value);
  else v = el.value;
  if (el.classList.contains('hex') && !/^#[0-9a-f]{6}$/i.test(String(v))) return;
  setP(state, p, v); changed();
});
document.addEventListener('click', e => {
  const b = (e.target as Element).closest('button'); if (!b) return;
  if (b.dataset.val && b.parentElement?.dataset.grid) { setP(state, b.parentElement.dataset.grid, b.dataset.val); changed(); }
  else if (b.dataset.preset) { state.style = applyPreset(state.style, PRESETS[+b.dataset.preset].s, clone(DEFAULT.style)); changed(); }
  else if (b.dataset.clear) { setP(state, b.dataset.clear, ''); changed(); }
  else if (b.dataset.tab) setTab(b.dataset.tab as Tab);
  else if (b.dataset.goto) void gotoView(b.dataset.goto as View);
});
document.addEventListener('change', async e => {
  const el = e.target as HTMLInputElement, path = el.dataset && el.dataset.file; if (!path) return;
  const file = el.files && el.files[0]; if (!file) return;
  try {
    setP(state, path, await readImage(file, path.includes('logo') ? 600 : 1400));
    if (path.endsWith('.img') && !path.includes('logo')) setP(state, path.replace('.img', '.type'), 'image');
    changed();
  } catch (err) { toast(errText(err)); }
  el.value = '';
});
function readImage(file: File, max: number): Promise<string> {
  return new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onerror = () => rej(new Error('read'));
    rd.onload = () => {
      const src = rd.result as string;
      if (file.type === 'image/svg+xml') return res(src);
      const img = new Image();
      img.onerror = () => rej(new Error('image'));
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.9));
      };
      img.src = src;
    };
    rd.readAsDataURL(file);
  });
}
const NEXT_THEME: Record<Theme, Theme> = { auto: 'light', light: 'dark', dark: 'auto' };
$('#btnTheme').onclick = () => { state.theme = NEXT_THEME[state.theme]; applyTheme(); applyI18n(); syncUI(); persist(); };
$('#btnLang').onclick = () => openSettings(false, '#langSel');
$('#btnA11y').onclick = () => openSettings(false);
$<HTMLSelectElement>('#langSel').onchange = e => {
  state.lang = (e.target as HTMLSelectElement).value as AppState['lang'];
  persist(); void applyAll();
};
function setTab(tab: Tab): void { state.tab = tab; if (tab !== 'scan') stopCam(); syncUI(); persist(); }
// Tabs follow the ARIA tabs pattern: arrow keys move between them (mirrored in right-to-left layouts).
$('.tabs').addEventListener('keydown', e => {
  const keys = document.documentElement.dir === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  if (!keys.includes(e.key) && e.key !== 'Home' && e.key !== 'End') return;
  const tabs = $$<HTMLButtonElement>('.tabs [role=tab]'), cur = tabs.findIndex(b => b.dataset.tab === state.tab);
  const i = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (cur + (e.key === keys[0] ? 1 : -1) + tabs.length) % tabs.length;
  e.preventDefault(); setTab(tabs[i].dataset.tab as Tab); tabs[i].focus();
});

/* ---------- generator ---------- */
let last: { qr: QRCode; w: number; h: number } | null = null;
function renderPreview(): void {
  const box = $('#preview'), meta = $('#meta'), s = state.style, text = state.text;
  if (!text) { box.innerHTML = `<div class="msg">${t('empty')}</div>`; setLabel(box, t('empty')); meta.textContent = ''; last = null; return; }
  let qr: QRCode;
  try { qr = encode(text, { ecl: s.logo.img ? 'H' : state.ecl, boost: !s.logo.img }); }
  catch { box.innerHTML = `<div class="msg">${t('tooLong')}</div>`; setLabel(box, t('tooLong')); meta.textContent = ''; last = null; return; }
  const r = render(qr, s);
  box.innerHTML = r.svg;
  const svg = box.firstChild as SVGElement;
  svg.style.setProperty('--ar', String(r.w / r.h)); svg.setAttribute('aria-hidden', 'true');
  setLabel(box, t('previewLabel', { text: text.length > 200 ? text.slice(0, 200) + '…' : text }));
  last = { qr, w: r.w, h: r.h };
  const warn = contrastWarn(s);
  meta.textContent = `v${qr.version} · ${qr.size}×${qr.size} · ECC ${qr.ecl}` + (s.logo.img && s.logo.size > 0.26 ? ' · ' + t('logoWarn') : '') + (warn ? ' · ' + t(warn) : '');
}
function svgFor(px: number): string { return render(last!.qr, state.style, { px }).svg; }
async function pngBlob(px: number): Promise<Blob> {
  const svg = svgFor(px), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), img = new Image();
  img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * last!.h / last!.w);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('png'))), 'image/png'));
}
function download(blob: Blob, name: string): void {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
$('#dlPng').onclick = async () => { if (!last) return; download(await pngBlob(state.outSize), fileStamp() + '.png'); toast(t('saved')); };
$('#dlSvg').onclick = () => { if (!last) return; download(new Blob([svgFor(state.outSize)], { type: 'image/svg+xml' }), fileStamp() + '.svg'); toast(t('saved')); };
$('#cpImg').onclick = async () => {
  if (!last) return;
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': await pngBlob(Math.min(state.outSize, 1024)) })]); toast(t('copied')); }
  catch (e) { toast(errText(e)); }
};
$('#useTab').onclick = async () => {
  try {
    let tabs = await ext!.tabs.query({ currentWindow: true });
    tabs = tabs.filter(x => /^https?:/i.test(x.url || ''));
    const pick = view === 'page' ? tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0] : (tabs.find(x => x.active) || tabs[0]);
    if (!pick?.url) throw new Error('no tab');
    state.text = pick.url; changed();
  } catch { toast(t('noTabUrl')); }
};
if (!hasExt || !ext!.tabs) $('#useTab').hidden = true;

/* ---------- scanner ---------- */
let BD: BarcodeDetector | null = null;
if ('BarcodeDetector' in globalThis) {
  try {
    BarcodeDetector.getSupportedFormats().then(f => { if (f.includes('qr_code')) BD = new BarcodeDetector({ formats: ['qr_code'] }); }).catch(() => {});
  } catch { /* none */ }
}
async function decodeCanvas(c: HTMLCanvasElement): Promise<string[]> {
  if (BD) { try { const r = await BD.detect(c); if (r.length) return r.map(x => x.rawValue); } catch { /* fallback */ } }
  const id = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
  await new Promise(r => setTimeout(r, 0));
  const r = decode(id); return r != null ? [r] : [];
}
function thumbOf(c: HTMLCanvasElement): string {
  const k = Math.min(1, 240 / c.width), o = document.createElement('canvas');
  o.width = Math.max(1, (c.width * k) | 0); o.height = Math.max(1, (c.height * k) | 0);
  o.getContext('2d')!.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', 0.7);
}
function setResults(list: string[], thumb: string): void {
  const sc = state.scan;
  sc.history = pushHistory(sc.history, list); sc.last = { text: list[0], n: list.length }; sc.thumb = thumb || '';
  persist(); renderScan();
}
function renderScan(): void {
  const sc = state.scan, res = $('#scanRes'), hist = $('#scanHist');
  const lastScan = sc.last;
  if (lastScan) {
    const k = kindOf(lastScan.text), w = k === 'wifi' ? wifiOf(lastScan.text) : null;
    res.innerHTML = `<div class="card2"><h4><span>${t('result')} <span class="tag">${t('type_' + k)}</span>${lastScan.n > 1 ? ' · ' + t('multi', { n: lastScan.n }) : ''}</span></h4>
      ${w ? `<div class="kv"><b>${t('ssid')}</b><span>${esc(w.S)}</span><b>${t('password')}</b><span>${esc(w.P)}</span><b>${t('security')}</b><span>${esc(w.T)}</span></div>` : ''}
      <div class="res" id="resText" dir="auto">${esc(lastScan.text)}</div>
      <div class="row" style="margin-top:8px"><button class="btn pri" id="rCopy">${t('copyText')}</button>${k === 'url' ? `<button class="btn" id="rOpen">${t('openLink')}</button>` : ''}<button class="btn" id="rGen">${t('toGen')}</button></div>
      ${sc.thumb ? `<img class="sthumb" src="${esc(sc.thumb)}" alt="">` : ''}</div>`;
    $('#rCopy').onclick = async () => { try { await navigator.clipboard.writeText(lastScan.text); toast(t('copied')); } catch (e) { toast(String(e)); } };
    const open = document.querySelector<HTMLElement>('#rOpen');
    if (open) open.onclick = () => { if (hasExt && ext!.tabs) void ext!.tabs.create({ url: lastScan.text }); else window.open(lastScan.text, '_blank', 'noopener'); };
    $('#rGen').onclick = () => { state.text = lastScan.text; setTab('gen'); changed(); };
  } else res.innerHTML = '';
  hist.innerHTML = `<div class="card2"><h4><span>${t('history')}</span>${sc.history.length ? `<button class="btn ghost" id="hClear">${t('clear')}</button>` : ''}</h4>
    ${sc.history.length ? `<div class="hist">${sc.history.map((h, i) => `<div data-h="${i}"><button type="button" class="hrow" dir="auto">${esc(h.text)}</button><button type="button" class="btn ghost" data-hd="${i}" title="${t('remove')}" aria-label="${t('remove')}">✕</button></div>`).join('')}</div>` : `<div class="hint">${t('noHistory')}</div>`}</div>`;
  const hc = document.querySelector<HTMLElement>('#hClear');
  if (hc) hc.onclick = () => { sc.history = []; sc.last = null; sc.thumb = ''; persist(); renderScan(); };
  $$('[data-h]', hist).forEach(d => d.onclick = e => {
    const i = +d.dataset.h!;
    if ((e.target as HTMLElement).dataset.hd != null) sc.history.splice(i, 1);
    else { sc.last = { text: sc.history[i].text, n: 1 }; sc.thumb = ''; }
    persist(); renderScan();
  });
}
function scanMsg(html: string): void { $('#scanMsg').innerHTML = html ? `<div class="msgbox">${html}</div>` : ''; }
async function scanImageEl(img: HTMLImageElement): Promise<void> {
  scanMsg(t('scanning'));
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const k = Math.min(1, 2200 / Math.max(iw, ih)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  const list = await decodeCanvas(c);
  if (list.length) { scanMsg(''); setResults(list, thumbOf(c)); } else scanMsg(t('notFound'));
}
async function scanBlob(blob: Blob): Promise<void> {
  const url = URL.createObjectURL(blob), img = new Image(); img.src = url;
  try { await img.decode(); await scanImageEl(img); } catch { scanMsg(t('notFound')); } finally { URL.revokeObjectURL(url); }
}
$<HTMLInputElement>('#imgFile').onchange = e => {
  const input = e.target as HTMLInputElement, f = input.files?.[0];
  if (f) void scanBlob(f); input.value = '';
};
document.addEventListener('paste', e => {
  if (state.tab !== 'scan' || !e.clipboardData) return;
  for (const it of e.clipboardData.items) if (it.type.startsWith('image/')) { const f = it.getAsFile(); if (f) void scanBlob(f); e.preventDefault(); break; }
});
const drop = $('#drop');
// The drop zone doubles as a button that opens the file picker (mouse and keyboard).
drop.onclick = () => $('#imgFile').click();
drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#imgFile').click(); } };
(['dragenter', 'dragover'] as const).forEach(ev => document.addEventListener(ev, e => { if (state.tab === 'scan') { e.preventDefault(); drop.classList.add('over'); } }));
(['dragleave', 'drop'] as const).forEach(ev => document.addEventListener(ev, e => {
  drop.classList.remove('over');
  if (ev === 'drop' && state.tab === 'scan') { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (f && f.type.startsWith('image/')) void scanBlob(f); }
}));
if (view === 'page' || !hasExt || !ext!.tabs || !ext!.tabs.captureVisibleTab) $('#tabBtn').hidden = true;
$('#tabBtn').onclick = async () => {
  try {
    const url = await ext!.tabs.captureVisibleTab(ext!.windows.WINDOW_ID_CURRENT, { format: 'png' });
    const img = new Image(); img.src = url; await img.decode(); await scanImageEl(img);
  } catch { scanMsg(t('tabShotFail')); }
};

/* ---------- camera ---------- */
let stream: MediaStream | null = null, camLoop: ReturnType<typeof setTimeout> | undefined, camCanvas: HTMLCanvasElement | null = null;
function stopCam(): void {
  clearTimeout(camLoop); camLoop = undefined;
  if (stream) { stream.getTracks().forEach(x => x.stop()); stream = null; }
  $('#camBox').hidden = true; $('#camRow').hidden = true; $('#camBtn').classList.add('pri');
}
async function startCam(): Promise<void> {
  stopCam(); scanMsg('');
  try {
    const v: MediaTrackConstraints = { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } };
    if (state.scan.cam) v.deviceId = { ideal: state.scan.cam };
    stream = await navigator.mediaDevices.getUserMedia({ video: v, audio: false });
    const video = $<HTMLVideoElement>('#video'); video.srcObject = stream; await video.play();
    $('#camBox').hidden = false; $('#camRow').hidden = false; $('#camBtn').classList.remove('pri');
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    const cur = stream.getVideoTracks()[0].getSettings().deviceId;
    $('#camSel').innerHTML = devs.map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === cur ? 'selected' : ''}>${esc(d.label || t('camSelect') + ' ' + (i + 1))}</option>`).join('');
    const canvas = camCanvas = camCanvas || document.createElement('canvas');
    const tick = async (): Promise<void> => {
      if (!stream) return;
      const k = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * k); canvas.height = Math.round(video.videoHeight * k);
      if (canvas.width) {
        canvas.getContext('2d', { willReadFrequently: true })!.drawImage(video, 0, 0, canvas.width, canvas.height);
        const list = await decodeCanvas(canvas);
        if (list.length && stream) { const th = thumbOf(canvas); stopCam(); setResults(list, th); if (navigator.vibrate) navigator.vibrate(60); return; }
      }
      camLoop = setTimeout(tick, 120);
    };
    void tick();
  } catch (e) {
    stopCam();
    const err = e as DOMException | undefined;
    const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    scanMsg((denied ? t('camDenied') : t('camErr') + ': ' + esc(err?.message || e)) + (view !== 'page' && hasExt ? ` <button class="btn" id="camPage">${t('openInPage')}</button>` : ''));
    const b = document.querySelector<HTMLElement>('#camPage'); if (b) b.onclick = () => void openPage('#cam');
  }
}
$('#camBtn').onclick = () => void startCam(); $('#camStop').onclick = stopCam;
$<HTMLSelectElement>('#camSel').onchange = e => { state.scan.cam = (e.target as HTMLSelectElement).value; persist(); void startCam(); };

/* ---------- view switching ---------- */
async function openPage(hash = ''): Promise<void> { await ext!.tabs.create({ url: ext!.runtime.getURL('page.html') + hash }); }
async function closeSelf(): Promise<void> {
  try {
    if (view === 'page') { const tab = await ext!.tabs.getCurrent(); if (tab?.id != null) void ext!.tabs.remove(tab.id); }
    else {
      const close = view === 'sidebar' ? sidePanelClose() : undefined;
      if (close) { const w = await ext!.windows.getCurrent(); void close({ windowId: w.id! }); }
      window.close();
    }
  } catch { /* ignore */ }
}
async function gotoView(target: View): Promise<void> {
  if (target === view || !hasExt) return;
  const e = ext!;
  persistNow(); stopCam();
  try {
    if (target === 'page') await openPage();
    else if (target === 'sidebar') {
      if (e.sidePanel) { const w = await e.windows.getCurrent(); await e.sidePanel.open({ windowId: w.id! }); }
      else if (e.sidebarAction) await e.sidebarAction.open();
      else throw new Error('no sidebar');
    } else {
      if (!e.action || !e.action.openPopup) throw new Error('no popup');
      await e.action.openPopup();
    }
  } catch { toast(t('switchFail')); return; }
  setTimeout(() => void closeSelf(), 150);
}
$$<HTMLButtonElement>('[data-goto]').forEach(b => {
  const g = b.dataset.goto as View;
  if (g === view) { b.classList.add('on'); b.disabled = true; }
  if (!hasExt || (g === 'sidebar' && !(ext!.sidePanel || ext!.sidebarAction)) || (g === 'popup' && !(ext!.action && ext!.action.openPopup))) b.hidden = true;
});
window.addEventListener('pagehide', () => { persistNow(); stopCam(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) persistNow(); });

/* ---------- settings dialog / first-run welcome ---------- */
const dlg = $<HTMLDialogElement>('#dlgSettings');
let welcomeMode = false;
/** Same dialog, two faces: "Settings" (Tour / Done) and, after installation, "Welcome" (Skip / Take the tour). */
function renderDialogMode(): void {
  $('#dlgTitle').textContent = t(welcomeMode ? 'welcomeTitle' : 'settings');
  $('#dlgIntro').hidden = !welcomeMode;
  const done = $('#dlgDone'), tour = $('#dlgTour');
  done.textContent = t(welcomeMode ? 'skip' : 'done');
  done.classList.toggle('pri', !welcomeMode); tour.classList.toggle('pri', welcomeMode);
}
function openSettings(welcome: boolean, focus?: string): void {
  welcomeMode = welcome;
  renderDialogMode(); syncUI();
  if (!dlg.open) {
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  }
  (focus ? $(focus) : dlg.querySelector<HTMLElement>('select'))?.focus();
}
function onDialogClosed(): void {
  if (!welcomeMode) return;
  welcomeMode = false;
  void setOnboarding('done');
}
function closeSettings(): void {
  if (!dlg.open) return;
  if (typeof dlg.close === 'function') dlg.close(); // fires "close"
  else { dlg.removeAttribute('open'); onDialogClosed(); }
}
dlg.addEventListener('close', onDialogClosed);
dlg.querySelectorAll<HTMLButtonElement>('button[value]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); closeSettings(); }));
$('#dlgTour').onclick = () => { closeSettings(); startAppTour(); };

/* ---------- guided tour ---------- */
function startAppTour(): void {
  const startTab = state.tab;
  const onGen = () => { if (state.tab !== 'gen') setTab('gen'); };
  const step = (target: TourStep['target'], key: string, before: () => void = onGen): TourStep =>
    ({ target, title: t(key + 'T'), text: t(key), before });
  startTour({
    steps: [
      step('#text', 'tourContent'),
      step('#presets', 'tourPresets', () => { onGen(); const d = $('#presets').closest('details'); if (d) d.open = true; }),
      step('#tab-gen details.card:nth-of-type(2)', 'tourStyle'),
      step('#preview', 'tourPreview'),
      step('#tab-gen .actions', 'tourExport'),
      step('.scanbar', 'tourScan', () => { if (state.tab !== 'scan') setTab('scan'); }),
      step(() => ($$('[data-goto]').some(b => !b.hidden) ? $('.views') : null), 'tourViews'),
      step('#btnA11y', 'tourSettings'),
    ],
    labels: { next: t('tourNext'), back: t('tourBack'), done: t('done'), close: t('close'), stepOf: (n, total) => t('tourStep', { n, total }) },
    reduceMotion: state.a11y.motion,
    onEnd: () => { if (state.tab !== startTab) setTab(startTab); },
  });
}

/* ---------- init ---------- */
void (async () => {
  await loadState();
  if (location.hash === '#cam') state.tab = 'scan';
  await applyAll();
  if (location.hash === '#cam') void startCam();
  if (shouldWelcome(await getOnboarding(), location.search)) {
    if (location.search) history.replaceState(null, '', location.pathname + location.hash);
    openSettings(true);
  }
})();
