// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startTour, type TourStep } from '../src/app/tour';

const labels = { next: 'Next', back: 'Back', done: 'Done', close: 'Close', stepOf: (n: number, t: number) => `${n}/${t}` };
const key = (k: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
const card = () => document.querySelector<HTMLElement>('.tour-card');

function page(): TourStep[] {
  document.body.innerHTML = `<button id="a">A</button><div hidden><button id="b">B</button></div><button id="c">C</button><input id="before">`;
  return [
    { target: '#a', title: 'Ta', text: 'xa' },
    { target: '#b', title: 'Tb', text: 'xb' },              // inside [hidden]: skipped
    { target: () => null, title: 'Tn', text: 'xn' },        // missing: skipped
    { target: '#c', title: 'Tc', text: 'xc' },
  ];
}

afterEach(() => { document.querySelector('.tour')?.remove(); document.documentElement.dir = ''; });

describe('tour', () => {
  it('skips hidden and missing targets and walks the rest', () => {
    const end = vi.fn();
    const h = startTour({ steps: page(), labels, onEnd: end, reduceMotion: true });
    expect(h.count).toBe(2);
    expect(card()!.getAttribute('role')).toBe('dialog');
    expect(card()!.getAttribute('aria-modal')).toBe('true');
    expect(document.querySelector('#tourTitle')!.textContent).toBe('Ta');
    expect(document.querySelector('.tour-step')!.textContent).toBe('1/2');
    expect(document.querySelector<HTMLButtonElement>('.tour-back')!.hidden).toBe(true);
    expect(document.activeElement).toBe(document.querySelector('.tour-next'));
    document.querySelector<HTMLButtonElement>('.tour-next')!.click();
    expect(document.querySelector('#tourTitle')!.textContent).toBe('Tc');
    expect(document.querySelector('.tour-next')!.textContent).toBe('Done');
    document.querySelector<HTMLButtonElement>('.tour-back')!.click();
    expect(h.index).toBe(0);
    key('ArrowRight'); key('ArrowRight');
    expect(document.querySelector('.tour')).toBeNull();
    expect(end).toHaveBeenCalledOnce();
  });

  it('Esc closes and restores focus; runs `before` hooks', () => {
    const steps = page();
    const before = vi.fn();
    steps[0].before = before;
    document.querySelector<HTMLInputElement>('#before')!.focus();
    startTour({ steps, labels, reduceMotion: true });
    expect(before).toHaveBeenCalled();
    key('Escape');
    expect(document.querySelector('.tour')).toBeNull();
    expect(document.activeElement!.id).toBe('before');
  });

  it('keeps Tab inside the card', () => {
    startTour({ steps: page(), labels, reduceMotion: true });
    document.querySelector<HTMLButtonElement>('.tour-next')!.click(); // step 2: Back is visible
    const order: string[] = [];
    for (let i = 0; i < 4; i++) { key('Tab'); order.push((document.activeElement as HTMLElement).className); }
    expect(order.every(c => card()!.contains(document.querySelector('.' + c.split(' ').pop())))).toBe(true);
    expect(new Set(order).size).toBe(3); // ✕, Back, Next
  });

  it('mirrors arrow keys in right-to-left layouts', () => {
    document.documentElement.dir = 'rtl';
    const h = startTour({ steps: page(), labels, reduceMotion: true });
    key('ArrowLeft');
    expect(h.index).toBe(1);
    key('ArrowRight');
    expect(h.index).toBe(0);
  });

  it('a second tour replaces the first; an empty tour ends at once', () => {
    startTour({ steps: page(), labels });
    startTour({ steps: page(), labels });
    expect(document.querySelectorAll('.tour')).toHaveLength(1);
    const end = vi.fn();
    document.querySelector('.tour')!.remove();
    startTour({ steps: [{ target: '#nope', title: '', text: '' }], labels, onEnd: end });
    expect(end).toHaveBeenCalledOnce();
    expect(document.querySelector('.tour')).toBeNull();
  });
});
