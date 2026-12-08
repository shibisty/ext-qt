/* Applies accessibility preferences to <html>; the matching rules live at the end of css/app.css. */
import type { A11y } from './state';

/**
 * Text size becomes the `--fs` custom property (every font size in the CSS is multiplied by it).
 * Each switch becomes a data attribute so the CSS can react: data-contrast, data-motion, data-font,
 * data-focus, data-targets.
 */
export function applyA11y(a: A11y, root: HTMLElement = document.documentElement): void {
  root.style.setProperty('--fs', String(a.text || 1));
  const flags: [string, boolean][] = [
    ['contrast', a.contrast], ['motion', a.motion], ['font', a.font], ['focus', a.focus], ['targets', a.targets],
  ];
  for (const [name, on] of flags) {
    if (on) root.dataset[name] = '1';
    else delete root.dataset[name];
  }
}

/** Scroll behaviour that respects the "reduce motion" preference. */
export const scrollBehavior = (a: A11y): ScrollBehavior => (a.motion ? 'auto' : 'smooth');
