// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { applyA11y, scrollBehavior } from '../src/app/a11y';
import { shouldWelcome } from '../src/app/onboarding';

describe('applyA11y', () => {
  it('sets --fs and one data attribute per switch, and removes them again', () => {
    const root = document.createElement('div');
    applyA11y({ text: 1.3, contrast: true, motion: true, font: true, focus: true, targets: true }, root);
    expect(root.style.getPropertyValue('--fs')).toBe('1.3');
    expect(Object.keys(root.dataset).sort()).toEqual(['contrast', 'focus', 'font', 'motion', 'targets']);
    applyA11y({ text: 1, contrast: false, motion: false, font: false, focus: false, targets: false }, root);
    expect(root.style.getPropertyValue('--fs')).toBe('1');
    expect(Object.keys(root.dataset)).toEqual([]);
  });
  it('maps reduce-motion to instant scrolling', () => {
    const a = { text: 1, contrast: false, motion: true, font: false, focus: false, targets: false };
    expect(scrollBehavior(a)).toBe('auto');
    expect(scrollBehavior({ ...a, motion: false })).toBe('smooth');
  });
});

describe('shouldWelcome', () => {
  it('shows after install, or with ?welcome until finished', () => {
    expect(shouldWelcome('pending', '')).toBe(true);
    expect(shouldWelcome(undefined, '?welcome')).toBe(true);
    expect(shouldWelcome('done', '?welcome')).toBe(false);
    expect(shouldWelcome(undefined, '')).toBe(false);
    expect(shouldWelcome('done', '')).toBe(false);
  });
});
