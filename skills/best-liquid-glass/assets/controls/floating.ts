export type Anchor = Element | Range | DOMRectReadOnly;
type Options = {
  trigger?: HTMLElement;
  obstacles?: () => readonly (Element | DOMRectReadOnly)[];
  gap?: number;
};
const boxOf = (a: Anchor) => ('getBoundingClientRect' in a ? a.getBoundingClientRect() : a);

// The shell owns viewport coordinates and input lock. Only its inner toolbar
// animates on entry/exit; the optical field and the foreground have fixed sizes.
export function floatingBar(shell: HTMLElement, { trigger, obstacles = () => [], gap = 8 }: Options = {}) {
  const bar = shell.querySelector<HTMLElement>('.lg-bar');
  if (!bar) throw new Error('Place .lg-bar inside the floating shell');
  const scope = new AbortController(),
    on = { signal: scope.signal };
  const previous = {
    controls: trigger?.getAttribute('aria-controls'),
    expanded: trigger?.getAttribute('aria-expanded'),
  };
  if (trigger && shell.id) trigger.setAttribute('aria-controls', shell.id);
  let anchor: Anchor | undefined,
    open = false,
    ignoreFocus = false,
    frame = 0,
    enter = 0,
    exit = 0,
    leave = 0;
  const resize = new ResizeObserver(refresh);
  function place() {
    frame = 0;
    if (!open || !anchor) return;
    const rect = boxOf(anchor),
      w = shell.offsetWidth,
      h = shell.offsetHeight,
      inset = 8;
    const vw = document.documentElement.clientWidth,
      vh = document.documentElement.clientHeight;
    const visible = rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw;
    const cx = Math.max(inset, Math.min(vw - inset - w, (rect.left + rect.right - w) / 2));
    const cy = Math.max(inset, Math.min(vh - inset - h, (rect.top + rect.bottom - h) / 2));
    const candidates = [
      [cx, rect.top - gap - h],
      [cx, rect.bottom + gap],
      [rect.right + gap, cy],
      [rect.left - gap - w, cy],
    ];
    const blockers = obstacles()
      .filter((o) => !(o instanceof Element && (shell.contains(o) || o.contains(shell))))
      .map(boxOf);
    const location =
      visible &&
      (rect.width || rect.height) &&
      candidates.find(
        ([x, y]) =>
          x >= inset &&
          x + w <= vw - inset &&
          y >= inset &&
          y + h <= vh - inset &&
          blockers.every(
            (b) => x + w + gap <= b.left || x >= b.right + gap || y + h + gap <= b.top || y >= b.bottom + gap
          )
      );
    shell.toggleAttribute('data-lg-occluded', !location);
    shell.inert = !location;
    shell.setAttribute('aria-hidden', String(!location));
    if (location) {
      shell.style.left = location[0] + 'px';
      shell.style.top = location[1] + 'px';
    }
  }
  function refresh() {
    if (open && !frame) frame = requestAnimationFrame(place);
  }
  function show(next: Anchor = trigger!) {
    if (!next) return;
    clearTimeout(leave);
    clearTimeout(exit);
    const wasOpen = open;
    open = true;
    anchor = next;
    resize.disconnect();
    resize.observe(bar!);
    if (next instanceof Element) resize.observe(next);
    shell.hidden = false;
    trigger?.setAttribute('aria-expanded', 'true');
    if (!wasOpen) {
      shell.dataset.lgState = 'enter';
      place();
      enter = requestAnimationFrame(() => {
        enter = 0;
        if (open) shell.dataset.lgState = 'open';
      });
    } else refresh();
  }
  function hide() {
    clearTimeout(leave);
    clearTimeout(exit);
    cancelAnimationFrame(enter);
    cancelAnimationFrame(frame);
    frame = enter = 0;
    open = false;
    resize.disconnect();
    shell.inert = true;
    shell.setAttribute('aria-hidden', 'true');
    trigger?.setAttribute('aria-expanded', 'false');
    shell.dataset.lgState = 'exit';
    const ms = parseFloat(getComputedStyle(shell).getPropertyValue('--lg-exit-ms')) || 0;
    if (!ms) shell.hidden = true;
    else
      exit = window.setTimeout(() => {
        if (!open) shell.hidden = true;
      }, ms);
  }
  function escape() {
    const restore = trigger && shell.contains(document.activeElement);
    hide();
    if (restore) {
      ignoreFocus = true;
      trigger.focus({ preventScroll: true });
      ignoreFocus = false;
    }
  }
  function later() {
    clearTimeout(leave);
    leave = window.setTimeout(() => {
      if (!shell.matches(':hover,:focus-within') && !trigger?.matches(':hover,:focus-within')) hide();
    }, 130);
  }
  if (trigger) {
    trigger.addEventListener('pointerenter', () => show(trigger), on);
    trigger.addEventListener(
      'focusin',
      () => {
        if (!ignoreFocus) show(trigger);
      },
      on
    );
    trigger.addEventListener('click', () => show(trigger), on);
    trigger.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          show(trigger);
          if (!shell.inert) bar.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
        }
      },
      on
    );
    for (const el of [shell, trigger]) {
      el.addEventListener('pointerleave', later, on);
      el.addEventListener('focusout', later, on);
    }
    shell.addEventListener('pointerenter', () => clearTimeout(leave), on);
    shell.addEventListener('focusin', () => clearTimeout(leave), on);
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        open &&
        e.key === 'Escape' &&
        (!trigger ||
          shell.contains(e.target as Node) ||
          trigger.contains(e.target as Node) ||
          trigger.matches(':hover'))
      ) {
        e.preventDefault();
        escape();
      }
    },
    on
  );
  window.addEventListener('scroll', refresh, { ...on, capture: true, passive: true });
  window.addEventListener('resize', refresh, on);
  shell.hidden = true;
  shell.inert = true;
  shell.setAttribute('aria-hidden', 'true');
  trigger?.setAttribute('aria-expanded', 'false');
  return {
    show,
    hide,
    refresh,
    destroy() {
      scope.abort();
      hide();
      clearTimeout(exit);
      shell.hidden = true;
      resize.disconnect();
      delete shell.dataset.lgState;
      delete shell.dataset.lgOccluded;
      shell.style.removeProperty('left');
      shell.style.removeProperty('top');
      if (trigger)
        for (const [key, value] of [
          ['aria-controls', previous.controls],
          ['aria-expanded', previous.expanded],
        ] as const) {
          if (value == null) trigger.removeAttribute(key);
          else trigger.setAttribute(key, value);
        }
    },
  };
}
