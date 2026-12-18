import { material } from './material';
import { spring, clamp } from './motion';
import { horizontalDrag, pressFeedback } from './gesture';
export { floatingBar } from './floating';
export { glassOpticsCacheStats as opticsStats } from '../optics-cache';

type Binding = { refresh(): void; destroy(): void };
const owners = new WeakSet<HTMLElement>();
const selector = 'button.lg-button,.lg-switch,.lg-segments,.lg-range,.lg-bar';
function decoration(className: string, parent: HTMLElement) {
  const span = document.createElement('span');
  span.className = className;
  span.setAttribute('aria-hidden', 'true');
  parent.append(span);
  return span;
}
function setVar(host: HTMLElement, name: string, value: string) {
  if (host.style.getPropertyValue(name) !== value) host.style.setProperty(name, value);
}

function action(host: HTMLElement): Binding {
  const scope = new AbortController();
  let lens: ReturnType<typeof material> | undefined;
  function refresh() {
    if (host.closest('.lg-bar')) {
      lens?.destroy();
      lens = undefined;
    } else if (lens) lens.refresh();
    else lens = material(host, 'button');
  }
  refresh();
  const press = spring(0, (n) => setVar(host, '--lg-press', String(1 - 0.1 * n)), 800, 40);
  pressFeedback(host, scope.signal, (down) => press.to(down ? 1 : 0));
  return {
    refresh,
    destroy() {
      scope.abort();
      press.stop();
      lens?.destroy();
      host.style.removeProperty('--lg-press');
    },
  };
}

function binary(host: HTMLElement): Binding {
  const input = host.querySelector<HTMLInputElement>('input[type="checkbox"]');
  if (!input) throw new Error('.lg-switch needs a native checkbox inside its label');
  const track = decoration('lg-track', host),
    knob = decoration('lg-switch-knob', track);
  const lens = material(knob, 'switch'),
    scope = new AbortController();
  const measureTravel = () =>
    Math.max(0, track.offsetWidth - track.offsetHeight - (knob.offsetWidth - knob.offsetHeight) * 0.65);
  let travel = measureTravel();
  const position = spring(input.checked ? travel : 0, (n) => {
    setVar(knob, '--lg-x', n + 'px');
    setVar(track, '--lg-mix', clamp(n / (travel || 1), 0, 1) * 100 + '%');
  });
  const press = spring(
    0,
    (n) => {
      setVar(knob, '--lg-zoom', String(0.65 + 0.25 * n));
      setVar(knob, '--lg-milk', String(1 - 0.9 * n));
      lens.intensity(0.4 + 0.5 * n);
    },
    2000,
    80
  );
  let origin = 0;
  function sync() {
    travel = measureTravel();
    position.to(input!.checked ? travel : 0);
  }
  const drag = horizontalDrag(
    track,
    scope.signal,
    {
      begin() {
        origin = position.value;
        press.to(1);
      },
      move(_x, dx, v) {
        position.jump(clamp(origin + dx, 0, travel), v);
      },
      finish(_x, dx) {
        if (!input.disabled && input.checked !== origin + dx > travel / 2) input.click();
      },
      reset() {
        press.to(0);
        sync();
      },
    },
    () => input.disabled
  );
  host.addEventListener('change', sync, { signal: scope.signal });
  input.addEventListener(
    'keydown',
    (e) => {
      if (e.key === ' ') press.to(1);
    },
    { signal: scope.signal }
  );
  input.addEventListener('keyup', () => press.to(0), { signal: scope.signal });
  // Native label activation can blur the checkbox between down and click.
  // The captured pointer owns its gesture until release/cancel or window blur.
  input.addEventListener(
    'blur',
    () => {
      if (!drag.active) press.to(0);
    },
    { signal: scope.signal }
  );
  const resize = new ResizeObserver(sync);
  resize.observe(track);
  return {
    refresh() {
      if (input.disabled && drag.active) drag.cancel();
      sync();
      lens.refresh();
    },
    destroy() {
      scope.abort();
      resize.disconnect();
      position.stop();
      press.stop();
      lens.destroy();
      track.remove();
    },
  };
}

function segments(host: HTMLElement): Binding {
  const scope = new AbortController();
  const lensHost = decoration('lg-segment-lens', host),
    lens = material(lensHost, 'segment');
  const radios = () =>
    Array.from(host.querySelectorAll<HTMLInputElement>(':scope > label > input[type="radio"]'));
  let base = 1,
    x = 0,
    width = 1,
    primed = false,
    pressedAt = 0;
  const paint = () => {
    lensHost.style.transform = 'translateX(' + x + 'px) scaleX(' + width / base + ')';
  };
  const left = spring(0, (n) => {
      x = n;
      paint();
    }),
    size = spring(1, (n) => {
      width = n;
      paint();
    });
  const press = spring(
    0,
    (n) => {
      setVar(lensHost, '--lg-raise', String(1 + 0.13 * n));
      lens.intensity(0.4 + 0.5 * n);
    },
    2000,
    80
  );
  function sync() {
    const selected = radios().find((r) => r.checked)?.parentElement;
    if (!selected || !selected.offsetWidth) {
      lensHost.hidden = true;
      primed = false;
      return;
    }
    lensHost.hidden = false;
    base = selected.offsetWidth;
    lensHost.style.width = base + 'px';
    if (!primed) {
      left.jump(selected.offsetLeft);
      size.jump(base);
      primed = true;
    } else {
      paint();
      left.to(selected.offsetLeft);
      size.to(base);
    }
  }
  const drag = horizontalDrag(
    host,
    scope.signal,
    {
      begin() {
        pressedAt = left.value;
        press.to(1);
      },
      move(_x, dx, v) {
        left.jump(clamp(pressedAt + dx, 0, Math.max(0, host.scrollWidth - width)), v);
      },
      finish() {
        const center = left.value + width / 2;
        const choice = radios()
          .filter((r) => !r.disabled)
          .reduce<HTMLInputElement | undefined>((best, r) => {
            const dist = (el: HTMLInputElement) =>
              Math.abs(el.parentElement!.offsetLeft + el.parentElement!.offsetWidth / 2 - center);
            return !best || dist(r) < dist(best) ? r : best;
          }, undefined);
        if (choice) {
          choice.click();
          choice.focus({ preventScroll: true });
        }
      },
      reset() {
        press.to(0);
        sync();
      },
    },
    (e) => !primed || !!(e.target as Element).closest('label')?.querySelector('input:disabled')
  );
  host.addEventListener('change', sync, { signal: scope.signal });
  host.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Home' && e.key !== 'End') return;
      const enabled = radios().filter((r) => !r.disabled),
        next = e.key === 'Home' ? enabled[0] : enabled.at(-1);
      if (next) {
        e.preventDefault();
        next.focus();
        next.click();
      }
    },
    { signal: scope.signal }
  );
  const resize = new ResizeObserver(() => {
    if (!drag.active) sync();
  });
  resize.observe(host);
  const observed = new Set<HTMLElement>();
  function refresh() {
    for (const label of observed) {
      if (label.parentElement !== host) {
        resize.unobserve(label);
        observed.delete(label);
      }
    }
    for (const radio of radios()) {
      const label = radio.parentElement!;
      if (!observed.has(label)) {
        resize.observe(label);
        observed.add(label);
      }
    }
    if (!drag.active) sync();
    lens.refresh();
  }
  refresh();
  return {
    refresh,
    destroy() {
      scope.abort();
      resize.disconnect();
      left.stop();
      size.stop();
      press.stop();
      lens.destroy();
      lensHost.remove();
    },
  };
}

function slider(host: HTMLElement): Binding {
  const input = host.querySelector<HTMLInputElement>('input[type="range"]');
  if (!input) throw new Error('.lg-range needs a native range input');
  const track = decoration('lg-range-track', host),
    knob = decoration('lg-range-knob', host);
  const lens = material(knob, 'slider'),
    scope = new AbortController();
  const press = spring(
    0,
    (n) => {
      setVar(knob, '--lg-zoom', String(0.6 + 0.4 * n));
      setVar(knob, '--lg-milk', String(1 - 0.9 * n));
      lens.intensity(0.4 + 0.5 * n);
    },
    2000,
    80
  );
  pressFeedback(host, scope.signal, (down) => press.to(down ? 1 : 0));
  function sync() {
    const min = Number(input!.min || 0),
      max = Number(input!.max || 100);
    const rtl = getComputedStyle(input!).direction === 'rtl';
    const ratio = max > min ? clamp((input!.valueAsNumber - min) / (max - min), 0, 1) : 0;
    setVar(host, '--lg-progress', String(rtl ? 1 - ratio : ratio));
    setVar(track, '--lg-fill', 100 * ratio + '%');
    setVar(track, '--lg-way', rtl ? 'left' : 'right');
  }
  input.addEventListener('input', sync, { signal: scope.signal });
  input.addEventListener('change', sync, { signal: scope.signal });
  sync();
  return {
    refresh() {
      sync();
      lens.refresh();
    },
    destroy() {
      scope.abort();
      press.stop();
      lens.destroy();
      track.remove();
      knob.remove();
      host.style.removeProperty('--lg-progress');
    },
  };
}

function toolbar(host: HTMLElement): Binding {
  const lens = material(host, 'bar'),
    scope = new AbortController();
  const prior = new Map<HTMLButtonElement, string | null>();
  const items = () =>
    [...host.querySelectorAll<HTMLButtonElement>('button')].filter(
      (b) => b.closest('.lg-bar') === host && !b.disabled && !b.hidden
    );
  function choose(button?: HTMLButtonElement) {
    for (const b of items()) {
      if (!prior.has(b)) prior.set(b, b.getAttribute('tabindex'));
      b.tabIndex = b === button ? 0 : -1;
    }
  }
  function refresh() {
    const list = items();
    choose(list.find((b) => b.tabIndex === 0) ?? list[0]);
    lens.refresh();
  }
  host.addEventListener(
    'focusin',
    (e) => {
      if (items().includes(e.target as HTMLButtonElement)) choose(e.target as HTMLButtonElement);
    },
    { signal: scope.signal }
  );
  host.addEventListener(
    'keydown',
    (e) => {
      const list = items(),
        at = list.indexOf(e.target as HTMLButtonElement);
      if (at < 0) return;
      const next =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? list.length - 1
            : e.key === 'ArrowRight'
              ? (at + 1) % list.length
              : e.key === 'ArrowLeft'
                ? (at + list.length - 1) % list.length
                : undefined;
      if (next !== undefined) {
        e.preventDefault();
        list[next].focus();
      }
    },
    { signal: scope.signal }
  );
  refresh();
  return {
    refresh,
    destroy() {
      scope.abort();
      lens.destroy();
      for (const [b, tab] of prior) {
        if (tab === null) b.removeAttribute('tabindex');
        else b.setAttribute('tabindex', tab);
      }
    },
  };
}

export function mount(root: Document | HTMLElement = document) {
  const bindings = new Map<HTMLElement, Binding>();
  function dispose(host: HTMLElement, binding: Binding) {
    binding.destroy();
    bindings.delete(host);
    owners.delete(host);
    delete host.dataset.lgEnhanced;
  }
  function refresh() {
    for (const [el, binding] of bindings) {
      if (!root.contains(el) || !el.matches(selector)) dispose(el, binding);
      else binding.refresh();
    }
    const list = Array.from(root.querySelectorAll<HTMLElement>(selector));
    if (root instanceof HTMLElement && root.matches(selector)) list.unshift(root);
    for (const el of list) {
      if (owners.has(el)) continue;
      const bind = el.matches('.lg-switch')
        ? binary
        : el.matches('.lg-segments')
          ? segments
          : el.matches('.lg-range')
            ? slider
            : el.matches('.lg-bar')
              ? toolbar
              : action;
      const binding = bind(el);
      owners.add(el);
      bindings.set(el, binding);
      el.dataset.lgEnhanced = '';
    }
  }
  const reset = () =>
    queueMicrotask(() => {
      for (const b of bindings.values()) b.refresh();
    });
  root.addEventListener('reset', reset, true);
  refresh();
  return {
    refresh,
    destroy() {
      root.removeEventListener('reset', reset, true);
      for (const [el, b] of bindings) dispose(el, b);
    },
  };
}
