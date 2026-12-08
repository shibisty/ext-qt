/* UI strings. `en` is the reference dictionary bundled with the app; every other language lives in
   src/locales/<code>.json, is loaded on demand and must have exactly the same keys (checked by tests). */
import { type Locale } from './locales';

export const en = {
  tabGen: 'Generate', tabScan: 'Scan', viewPopup: 'Popup', viewSidebar: 'Sidebar', viewPage: 'Full page',
  theme: 'Theme', theme_auto: 'Auto', theme_light: 'Light', theme_dark: 'Dark', lang: 'Language', langAuto: 'Automatic (browser language)',
  content: 'Content', contentPh: 'Text, link, Wi-Fi, anything…', useTab: 'Current tab URL', noTabUrl: 'Could not read the tab URL',
  presets: 'Style presets', secDots: 'Dots', secCorners: 'Corners', secLogo: 'Logo', secBg: 'Background', secFrame: 'Border & frame', secAdv: 'Advanced',
  pattern: 'Dot shape', spacing: 'Dot spacing', dotsFill: 'Dots fill (small)', cornerOuter: 'Corner frame shape', cornerInner: 'Corner center shape',
  cOuterFill: 'Corner frame fill (large)', cInnerFill: 'Corner center fill (large)', bgFill: 'Fill behind dots', bgRadius: 'Corner radius',
  quiet: 'Margin (modules)', ecl: 'Error correction', eclHint: 'With a logo, level H is used automatically.', outSize: 'Export size',
  dlPng: 'PNG', dlSvg: 'SVG', copyImg: 'Copy', copied: 'Copied', saved: 'Saved',
  fill_solid: 'Solid color', fill_gradient: 'Gradient', fill_image: 'Image', fill_inherit: 'Same as dots', fill_none: 'Transparent',
  linear: 'Linear', radial: 'Radial', angle: 'Angle', upload: 'Upload…',
  logoUpload: 'Choose logo', logoRemove: 'Remove', logoSize: 'Logo size', logoMargin: 'Padding', logoShape: 'Logo shape', logoBack: 'Plate behind logo', logoBackColor: 'Plate color', logoClear: 'Clear dots under logo',
  shape_square: 'Square', shape_rounded: 'Rounded', shape_circle: 'Circle',
  frame_none: 'None', frame_border: 'Border', frame_rounded: 'Rounded border', frame_bottom: 'Label below', frame_top: 'Label above', frame_bubble: 'Speech bubble',
  frameColor: 'Frame color', frameText: 'Label text', frameTextColor: 'Text color', frameWidth: 'Frame width', customFrame: 'Custom frame / background image', customPad: 'Space around code',
  empty: 'Enter some content to build a QR code', tooLong: 'Content is too long for a QR code', logoWarn: 'Large logo may hurt scanning — test it',
  scanCamera: 'Camera', scanStop: 'Stop', scanImage: 'Image', scanTab: 'Screenshot of tab', scanDrop: 'Drop, paste (Ctrl+V) or choose an image with a QR code',
  scanning: 'Looking for a QR code…', notFound: 'No QR code found in this image', result: 'Result', copyText: 'Copy', openLink: 'Open link', toGen: 'To generator',
  history: 'History', clear: 'Clear', noHistory: 'Nothing scanned yet',
  camDenied: 'Camera access was blocked. Popups and side panels often cannot ask for it — grant it once on the full page.', camErr: 'Could not start the camera', openInPage: 'Open full page', camSelect: 'Camera',
  tabShotFail: 'Could not capture the tab. Click the extension icon on that tab first.', switchFail: 'Could not switch the view here',
  type_url: 'Link', type_wifi: 'Wi-Fi', type_mailto: 'Email', type_tel: 'Phone', type_sms: 'SMS', type_geo: 'Location', type_vcard: 'Contact', type_email: 'Email', type_text: 'Text',
  lowContrast: 'Low contrast — may not scan', checkScan: 'Image fill — test scanning', ssid: 'Network', password: 'Password', security: 'Security', remove: 'Remove', multi: 'Codes found: {n}',

  // settings, accessibility, first-run welcome
  settings: 'Settings', settingsBtn: 'Settings and accessibility',
  welcomeTitle: 'Welcome to QR Studio', welcomeText: 'Pick a language and how the interface should look. You can change this later with the ⚙ button.',
  a11y: 'Accessibility', a11yText: 'Text size', a11yContrast: 'High contrast', a11yMotion: 'Reduce motion', a11yFont: 'Easy-to-read font',
  a11yFocus: 'Strong focus outline', a11yTargets: 'Larger buttons',
  tourStart: 'Take the tour', skip: 'Skip', done: 'Done', close: 'Close',

  // guided tour
  tourNext: 'Next', tourBack: 'Back', tourStep: 'Step {n} of {total}',
  tourContentT: 'What to encode', tourContent: 'Type text, a link, Wi-Fi details or anything else. The “Current tab URL” button fills in the page you are on.',
  tourPresetsT: 'Style presets', tourPresets: 'Start from a ready-made look. Your logo and margin stay as they are.',
  tourStyleT: 'Fine-tune the style', tourStyle: 'Open these sections to change dot and corner shapes, colors and gradients, add a logo, background or frame.',
  tourPreviewT: 'Live preview', tourPreview: 'The code updates as you type. Below it: QR version, size and error-correction level, plus warnings if it may not scan.',
  tourExportT: 'Save or copy', tourExport: 'Download PNG or SVG in the chosen size, or copy the image to the clipboard.',
  tourScanT: 'Scan codes', tourScan: 'Read a QR code with the camera, from an image file, a pasted or dropped picture, or a screenshot of the current tab.',
  tourViewsT: 'Popup, sidebar or page', tourViews: 'Open the same tool as a popup, in the browser sidebar or as a full page. Your work moves with you.',
  tourSettingsT: 'Settings', tourSettings: 'Change language, theme and accessibility here, or replay this tour.',

  // names of dot and corner shapes, preset names
  shp_square: 'Square', shp_rounded: 'Rounded', shp_dots: 'Dots', shp_dotsm: 'Small dots', shp_diamond: 'Diamonds', shp_vbars: 'Vertical bars',
  shp_hbars: 'Horizontal bars', shp_classy: 'Classy', shp_rsm: 'Slightly rounded', shp_circle: 'Circle', shp_leaf: 'Leaf', shp_leafi: 'Leaf (mirrored)', shp_dot: 'Dot',
  preset_classic: 'Classic', preset_soft: 'Soft', preset_lilac: 'Lilac', preset_sunset: 'Sunset', preset_scanme: 'Scan me', preset_ocean: 'Ocean',
  preset_bars: 'Bars', preset_neon: 'Neon',

  // labels for screen readers
  previewLabel: 'QR code: {text}', view: 'View', color: 'Color', gradStart: 'Start color', gradEnd: 'End color', hexColor: 'Hex color code'
};

export type I18nKey = keyof typeof en;
export type Dict = Partial<Record<I18nKey, string>>;
export type Params = Record<string, string | number>;

/** Replace `{name}` placeholders; unknown names are left as-is. */
export function format(s: string, params?: Params): string {
  return params ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : s;
}

/** Look up `key` in `dict`, falling back to English, then to the key itself. */
export function translate(dict: Dict, key: string, params?: Params): string {
  const s = (dict as Record<string, string | undefined>)[key] ?? (en as Record<string, string | undefined>)[key] ?? key;
  return format(s, params);
}

// Vite turns every JSON file into its own lazily loaded chunk, so a popup only downloads the language it shows.
const loaders = import.meta.glob<Dict>('../locales/*.json', { import: 'default' });

/** Load the dictionary for a locale (English is built in). Falls back to English if the file is missing. */
export async function loadDict(locale: Locale): Promise<Dict> {
  if (locale === 'en') return en;
  const load = loaders[`../locales/${locale}.json`];
  return load ? await load() : en;
}
