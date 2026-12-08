/* Guided tour: dims the page, cuts a highlighted "hole" around one element at a time and shows a card
   with a title, text and Back / Next buttons. Keyboard: → / ← move (mirrored in right-to-left layouts),
   Esc closes, Tab stays inside the card. */

export interface TourStep {
  /** CSS selector or function returning the element to highlight; steps whose element is missing or hidden are skipped */
  target: string | (() => HTMLElement | null);
  title: string;
  text: string;
  /** runs before the element is measured, e.g. to switch to the right tab */
  before?: () => void;
}

export interface TourLabels {
  next: string;
  back: string;
  done: string;
  close: string;
  /** "Step {n} of {total}" with placeholders already understood by `stepOf` */
  stepOf: (n: number, total: number) => string;
}

export interface TourOptions {
  steps: TourStep[];
  labels: TourLabels;
  /** true = jump instead of animating (reduce-motion preference) */
  reduceMotion?: boolean;
  onEnd?: () => void;
}

export interface TourHandle {
  close(): void;
  /** index of the step currently shown, within the visible steps */
  readonly index: number;
  readonly count: number;
}

const resolve = (s: TourStep): HTMLElement | null =>
  typeof s.target === 'function' ? s.target() : document.querySelector<HTMLElement>(s.target);

/** An element counts as visible unless it or an ancestor carries the `hidden` attribute. */
const isShown = (el: HTMLElement | null): el is HTMLElement => !!el && !el.closest('[hidden]');

const raf = (fn: () => void): void => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => fn());
  else setTimeout(fn, 16);
};

let active: TourHandle | null = null;

export function startTour(opts: TourOptions): TourHandle {
  active?.close();
  // Decide up front which steps apply here (e.g. no view switcher outside the extension).
  const steps = opts.steps.filter(s => { s.before?.(); return isShown(resolve(s)); });
  const rtl = document.documentElement.dir === 'rtl';
  const previousFocus = document.activeElement as HTMLElement | null;

  const root = document.createElement('div');
  root.className = 'tour';
  root.innerHTML = `<div class="tour-hole"></div>
    <div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tourTitle" aria-describedby="tourText">
      <div class="tour-top"><span class="tour-step" aria-live="polite"></span><button type="button" class="ib tour-x">✕</button></div>
      <h3 id="tourTitle"></h3><p id="tourText"></p>
      <div class="tour-nav"><button type="button" class="btn tour-back"></button><button type="button" class="btn pri tour-next"></button></div>
    </div>`;
  const hole = root.querySelector<HTMLElement>('.tour-hole')!;
  const card = root.querySelector<HTMLElement>('.tour-card')!;
  const stepEl = root.querySelector<HTMLElement>('.tour-step')!;
  const titleEl = root.querySelector<HTMLElement>('#tourTitle')!;
  const textEl = root.querySelector<HTMLElement>('#tourText')!;
  const back = root.querySelector<HTMLButtonElement>('.tour-back')!;
  const next = root.querySelector<HTMLButtonElement>('.tour-next')!;
  const x = root.querySelector<HTMLButtonElement>('.tour-x')!;
  back.textContent = opts.labels.back;
  x.title = opts.labels.close;
  x.setAttribute('aria-label', opts.labels.close);

  let index = 0, target: HTMLElement | null = null, closed = false;

  /** Place the hole over the target and the card next to it (below, above, or centred as a last resort). */
  function position(): void {
    if (closed || !target) return;
    const r = target.getBoundingClientRect(), pad = 6, gap = 10, m = 8;
    const vw = window.innerWidth, vh = window.innerHeight;
    Object.assign(hole.style, {
      left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + 2 * pad}px`, height: `${r.height + 2 * pad}px`,
    });
    const cw = Math.min(340, vw - 2 * m), ch = card.offsetHeight || 160;
    card.style.width = `${cw}px`;
    let top: number;
    if (r.bottom + pad + gap + ch <= vh - m) top = r.bottom + pad + gap;
    else if (r.top - pad - gap - ch >= m) top = r.top - pad - gap - ch;
    else top = Math.max(m, vh - ch - m); // target fills the screen: keep the card at the bottom
    const preferred = rtl ? r.right - cw : r.left;
    const left = Math.min(Math.max(m, preferred), vw - cw - m);
    card.style.top = `${top}px`;
    card.style.left = `${left}px`;
  }

  function show(i: number): void {
    index = i;
    const step = steps[i];
    step.before?.();
    target = resolve(step);
    stepEl.textContent = opts.labels.stepOf(i + 1, steps.length);
    titleEl.textContent = step.title;
    textEl.textContent = step.text;
    back.hidden = i === 0;
    next.textContent = i === steps.length - 1 ? opts.labels.done : opts.labels.next;
    target?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: opts.reduceMotion ? 'auto' : 'smooth' });
    position();
    // Measure again once scrolling and the card's own layout have settled.
    raf(position);
    setTimeout(position, opts.reduceMotion ? 0 : 350);
    next.focus();
  }

  function close(): void {
    if (closed) return;
    closed = true;
    root.remove();
    window.removeEventListener('resize', position);
    document.removeEventListener('scroll', position, true);
    document.removeEventListener('keydown', onKey, true);
    if (active === handle) active = null;
    previousFocus?.focus?.();
    opts.onEnd?.();
  }

  function onKey(e: KeyboardEvent): void {
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight', backward = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === forward) { e.preventDefault(); next.click(); }
    else if (e.key === backward) { e.preventDefault(); if (index > 0) show(index - 1); }
    else if (e.key === 'Tab') {
      // keep focus inside the card
      const items = [...card.querySelectorAll<HTMLElement>('button')].filter(b => !b.hidden);
      const pos = items.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      items[(pos + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
    }
  }

  next.onclick = () => (index < steps.length - 1 ? show(index + 1) : close());
  back.onclick = () => { if (index > 0) show(index - 1); };
  x.onclick = close;

  const handle: TourHandle = {
    close,
    get index() { return index; },
    get count() { return steps.length; },
  };
  active = handle;

  if (!steps.length) { closed = true; opts.onEnd?.(); return handle; }
  document.body.appendChild(root);
  window.addEventListener('resize', position);
  document.addEventListener('scroll', position, true);
  document.addEventListener('keydown', onKey, true);
  show(0);
  return handle;
}
