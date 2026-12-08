# QR Studio

A QR code generator and scanner for Chrome and Firefox. Style the code (dot and corner shapes, colors and
gradients, logo, background, frame with a caption), export it as PNG or SVG, and read QR codes from the camera,
an image or a screenshot of the current tab. Works as a popup, in the browser sidebar or as a full page, in
52 languages, with accessibility settings offered right after installation.

Everything runs locally: no network requests, no analytics, no data collection.

![Generator on the full page](docs/screenshots/generator.png)

## Features

**Generate**
- Any text: links, Wi-Fi credentials, contacts, plain text. Versions 1–40, error correction L/M/Q/H
  (switches to H automatically when a logo is added).
- 8 style presets; 8 dot shapes, 6 corner frame and 5 corner center shapes; dot spacing.
- Fills for dots, corners and background: solid color, linear or radial gradient, or an image.
- Logo with size, padding, shape, backing plate and optional clearing of the dots underneath.
- Frames: border, rounded border, label above or below, speech bubble, or your own frame image.
- Live preview with version, size, error-correction level and warnings for low contrast or risky logos.
- Export PNG (512–4096 px) or SVG, or copy the image to the clipboard.

**Scan**
- Camera (with camera picker), image file, paste (Ctrl+V), drag and drop, or a screenshot of the current tab.
- Uses the browser's `BarcodeDetector` when available, otherwise a built-in decoder.
- Recognises links, Wi-Fi (network, password and security are shown separately), email, phone, SMS,
  location and contact cards. Results can be copied, opened or sent back to the generator. Scan history (25 items).

**Three views of the same tool**: popup, side panel (Chrome) / sidebar (Firefox) and full page. State is
shared, so switching views keeps your work.

| Popup | Scanner |
| --- | --- |
| <img src="docs/screenshots/popup.png" width="300" alt="Popup with the Neon preset"> | <img src="docs/screenshots/scan.png" width="480" alt="Scanner showing a decoded Wi-Fi network"> |

## First run, accessibility and the tour

Right after installation the extension opens a welcome page. You choose the language and theme and set up
accessibility before using it, then you can take a short guided tour or skip it. It is shown only once (not on
updates); the same settings and the tour are always available from the ⚙ button.

![Welcome dialog after installation](docs/screenshots/welcome.png)

Accessibility settings (applied immediately and shared by the popup, sidebar and page):

- **Text size**: 100 %, 115 %, 130 % or 150 %.
- **High contrast**: darker text and borders, thicker outlines; separate light and dark palettes.
- **Reduce motion**: no transitions or animated scrolling. On by default when the OS asks for reduced motion.
- **Easy-to-read font**: Atkinson Hyperlegible or Verdana, with wider letter and word spacing.
- **Strong focus outline**: an amber ring with a dark halo, visible on any background.
- **Larger buttons**: click and touch targets of at least 40 px.

High contrast is also on by default when the OS requests more contrast or forced colors.

Always on, regardless of settings: every control works from the keyboard (tabs use the arrow keys, the
drop zone and file pickers are focusable), icon buttons and color pickers have accessible names, the preview
is announced as "QR code: …", status messages and scan results are announced by screen readers, and dialogs
keep focus inside until closed.

The tour highlights each part of the screen in turn: content, presets, style sections, preview, export,
scanner, view switcher and settings. Use → / ← (mirrored in right-to-left languages) or the buttons,
Esc to leave. Steps that do not apply in the current view are skipped.

| Tour | High contrast, dark theme, larger buttons |
| --- | --- |
| <img src="docs/screenshots/tour.png" width="480" alt="Tour step highlighting the live preview"> | <img src="docs/screenshots/accessibility.png" width="300" alt="Popup with high contrast, larger buttons and the strong focus outline"> |

## Languages

52 interface languages: Amharic, Arabic, Bengali, Bulgarian, Catalan, Chinese (Simplified and Traditional),
Croatian, Czech, Danish, Dutch, English, Estonian, Filipino, Finnish, French, German, Greek, Gujarati, Hebrew,
Hindi, Hungarian, Indonesian, Italian, Japanese, Kannada, Korean, Latvian, Lithuanian, Malay, Malayalam, Marathi,
Norwegian, Persian, Polish, Portuguese (Brazil and Portugal), Romanian, Russian, Serbian, Slovak, Slovenian,
Spanish (Spain and Latin America), Swahili, Swedish, Tamil, Telugu, Thai, Turkish, Ukrainian, Vietnamese.

By default the extension follows the browser language and falls back to English; any language can be picked
in settings. Arabic, Persian and Hebrew switch the layout to right-to-left. The store listing (name and
description) is localized in all 54 locales the Chrome Web Store recognises (the 52 above plus en_GB and en_US).

Translations other than English, Russian and Ukrainian were machine-made and have not yet been reviewed by
native speakers. Corrections are welcome.

<img src="docs/screenshots/arabic.png" width="300" alt="Popup in Arabic, right-to-left layout">

## Install from source

```
npm install
npm run build
```

- **Chrome**: open `chrome://extensions`, turn on Developer mode, "Load unpacked" → `dist/chrome/`.
- **Firefox**: open `about:debugging#/runtime/this-firefox`, "Load Temporary Add-on" → `dist/firefox/manifest.json`.

Store packages are written to `dist/qr-studio-chrome.zip` and `dist/qr-studio-firefox.zip`. The bundle is not
minified, so store reviewers can read it directly. Requires Node 22.12+.

## Development

```
npm run build            typecheck + dist/chrome/ + dist/firefox/ + store zips
npm run build:chrome     Chrome only
npm run build:firefox    Firefox only
npm run dev:chrome       rebuild dist/chrome/ on change (no zip)
npm run dev:firefox      rebuild dist/firefox/ on change (no zip)
npm run typecheck        tsc --noEmit
npm test                 unit tests (Vitest)
npm run test:watch
npm run coverage         coverage report in coverage/
npm run e2e              build, then end-to-end tests in Chromium (Playwright)
npm run screenshots      build, then regenerate docs/screenshots/*.png
```

`e2e` and `screenshots` load the real extension into Chromium. Install the browser once with
`npx playwright install chromium`, or point `CHROME_PATH` at a Chromium / Chrome for Testing binary
(branded Google Chrome no longer loads unpacked extensions from the command line).

**Tests.** Unit tests cover the encoder against values from the QR specification, decoder round trips
(all masks, large versions, damaged and inverted codes), Reed-Solomon, the SVG renderer for every style
combination, state handling, the tour, accessibility settings, every dictionary (same keys and placeholders
as English), the store locales (name ≤ 75, description ≤ 132 characters), manifests and the zip writer. A jsdom
smoke test boots the whole UI. The e2e tests run the built extension: welcome page after install, settings
reaching an already open popup, all tour steps in the page and popup views, language switching including
right-to-left, and scanning a real PNG.

### Project layout

```
src/
  popup.html, sidebar.html, page.html   three views of the same UI (body[data-view])
  background.ts      on install: opens page.html?welcome (no imports, builds to one file)
  app/main.ts        UI controller: DOM, storage sync, settings dialog, camera, view switching
  app/state.ts       state shape, defaults, presets, accessibility defaults, merge helpers  (pure)
  app/a11y.ts        applies accessibility settings to <html> (data attributes + --fs)
  app/tour.ts        guided tour (highlight, card, keyboard)
  app/onboarding.ts  first-run flag shared with the background script
  app/scan-utils.ts  content-type detection, Wi-Fi parsing, contrast check               (pure)
  app/ext.ts         browser/chrome API shim
  lib/qr-encode.ts   QR encoder (v1–40, ECC L/M/Q/H)                                    (pure)
  lib/qr-decode.ts   QR decoder (binarize, finders, homography, Reed-Solomon)
  lib/qr-render.ts   styled SVG renderer
  lib/i18n.ts        English strings (the reference), lookup with fallback, lazy loading
  lib/locales.ts     supported languages, native names, browser-tag mapping, right-to-left
  locales/*.json     the other 51 languages, one lazily loaded chunk each
  css/app.css        styles, including the accessibility, dialog and tour rules
public/
  icons/             copied as-is
  _locales/          store name and description, 54 locales
manifests/
  manifest.base.json     fields common to both browsers
  manifest.chrome.json   Chrome only (side panel, service worker)
  manifest.firefox.json  Firefox only (sidebar, event page, gecko id)
build/               Vite plugin: merged manifest.json, checks referenced files, writes the store zip
scripts/             screenshots.mjs
tests/               Vitest unit tests
e2e/                 Playwright tests against the built extension
docs/screenshots/    images used in this README
```

### Adding or fixing a translation

UI strings live in `src/lib/i18n.ts` (English) and `src/locales/<code>.json`. Every file must have exactly the
English keys and keep `{placeholders}`; `npm test` checks this. A new language also needs an entry in
`src/lib/locales.ts` and a `public/_locales/<code>/messages.json` for the store listing.

## License

MIT, see [LICENSE](LICENSE).
