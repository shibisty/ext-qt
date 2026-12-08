/* Supported UI languages and mapping from browser language tags (BCP-47) to them. */

/** UI languages, using the folder names Chrome uses in `_locales/` (underscore, not hyphen). */
export const LOCALES = [
  'ar', 'am', 'bg', 'bn', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'es_419', 'et', 'fa', 'fi', 'fil', 'fr', 'gu',
  'he', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'kn', 'ko', 'lt', 'lv', 'ml', 'mr', 'ms', 'nl', 'no', 'pl', 'pt_BR',
  'pt_PT', 'ro', 'ru', 'sk', 'sl', 'sr', 'sv', 'sw', 'ta', 'te', 'th', 'tr', 'uk', 'vi', 'zh_CN', 'zh_TW',
] as const;
export type Locale = (typeof LOCALES)[number];

/**
 * Extra `_locales/` folders that only exist so the stores list them; the UI shows them as plain English.
 * Chrome Web Store recognises 54 codes: the 52 UI languages plus these two.
 */
export const STORE_ONLY_LOCALES = ['en_GB', 'en_US'] as const;

/** Each language's name for itself, shown in the language picker. */
export const LOCALE_NAMES: Record<Locale, string> = {
  ar: 'العربية', am: 'አማርኛ', bg: 'Български', bn: 'বাংলা', ca: 'Català', cs: 'Čeština', da: 'Dansk', de: 'Deutsch',
  el: 'Ελληνικά', en: 'English', es: 'Español (España)', es_419: 'Español (Latinoamérica)', et: 'Eesti', fa: 'فارسی',
  fi: 'Suomi', fil: 'Filipino', fr: 'Français', gu: 'ગુજરાતી', he: 'עברית', hi: 'हिन्दी', hr: 'Hrvatski', hu: 'Magyar',
  id: 'Bahasa Indonesia', it: 'Italiano', ja: '日本語', kn: 'ಕನ್ನಡ', ko: '한국어', lt: 'Lietuvių', lv: 'Latviešu',
  ml: 'മലയാളം', mr: 'मराठी', ms: 'Bahasa Melayu', nl: 'Nederlands', no: 'Norsk', pl: 'Polski',
  pt_BR: 'Português (Brasil)', pt_PT: 'Português (Portugal)', ro: 'Română', ru: 'Русский', sk: 'Slovenčina',
  sl: 'Slovenščina', sr: 'Српски', sv: 'Svenska', sw: 'Kiswahili', ta: 'தமிழ்', te: 'తెలుగు', th: 'ไทย', tr: 'Türkçe',
  uk: 'Українська', vi: 'Tiếng Việt', zh_CN: '中文（简体）', zh_TW: '中文（繁體）',
};

const RTL: ReadonlySet<Locale> = new Set<Locale>(['ar', 'fa', 'he']);
export const isRtl = (l: Locale): boolean => RTL.has(l);
export const isLocale = (x: unknown): x is Locale => typeof x === 'string' && (LOCALES as readonly string[]).includes(x);

/** Value for `<html lang>`: BCP-47 uses hyphens. */
export const htmlLang = (l: Locale): string => l.replace('_', '-');

/**
 * Map a browser tag such as `pt-PT`, `zh-Hant-HK` or `es-MX` to a supported locale; English when nothing fits.
 * Handles legacy codes (iw, in, tl), Norwegian Bokmål/Nynorsk and the regional families Chrome distinguishes.
 */
export function resolveLocale(tag: string | null | undefined): Locale {
  const parts = String(tag || '').trim().replace(/_/g, '-').toLowerCase().split('-').filter(Boolean);
  if (!parts.length) return 'en';
  const alias: Record<string, string> = { iw: 'he', in: 'id', tl: 'fil', nb: 'no', nn: 'no', ji: 'yi' };
  const base = alias[parts[0]] ?? parts[0];
  const rest = parts.slice(1);
  const region = rest.find(p => /^([a-z]{2}|\d{3})$/.test(p));
  const script = rest.find(p => /^[a-z]{4}$/.test(p));
  switch (base) {
    case 'zh': {
      const traditional = script === 'hant' || (!script && ['tw', 'hk', 'mo'].includes(region ?? ''));
      return traditional ? 'zh_TW' : 'zh_CN';
    }
    case 'pt': return region === 'br' ? 'pt_BR' : 'pt_PT';
    case 'es': return !region || region === 'es' ? 'es' : 'es_419';
    case 'en': return 'en';
    default: return isLocale(base) ? base : 'en';
  }
}
