import { clamp } from './motion';

export function localX(element: HTMLElement, clientX: number) {
  const rect = element.getBoundingClientRect();
  return (clientX - rect.left) * (element.offsetWidth / Math.max(1, rect.width)) + element.scrollLeft;
}

type Drag = {
  begin(x: number): void;
  move(x: number, dx: number, velocity: number): void;
  finish(x: number, dx: number): void;
  reset(): void;
};

// Leave a below-threshold click to the native label/button. Capture only an actual
// drag, commit it once on release and consume that pointer's synthesized click.
export function horizontalDrag(
  host: HTMLElement,
  signal: AbortSignal,
  drag: Drag,
  disabled: (e: PointerEvent) => boolean
) {
  let session: AbortController | undefined,
    pointer: number | undefined,
    moved = false,
    eatClick = false;
  let start = 0,
    last = 0,
    lastTime = 0,
    startClient = 0;
  function end() {
    const old = pointer;
    pointer = undefined;
    session?.abort();
    session = undefined;
    if (old !== undefined && host.hasPointerCapture(old)) host.releasePointerCapture(old);
    drag.reset();
  }
  const cancel = () => {
    // A canceled drag can still be followed by a captured click (e.g. host
    // cancellation while the mouse is down). Preserve the native input value.
    if (pointer !== undefined) eatClick = true;
    end();
  };
  host.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0 || disabled(e) || session) return;
      eatClick = false;
      moved = false;
      pointer = e.pointerId;
      startClient = e.clientX;
      start = last = localX(host, e.clientX);
      lastTime = e.timeStamp;
      drag.begin(start);
      session = new AbortController();
      const options = { signal: session.signal, capture: true };
      window.addEventListener(
        'pointermove',
        (event) => {
          if (event.pointerId !== pointer) return;
          const x = localX(host, event.clientX);
          if (!moved && Math.abs(event.clientX - startClient) < 4) return;
          if (!moved) {
            moved = true;
            host.setPointerCapture(event.pointerId);
          }
          const dt = event.timeStamp - lastTime;
          const velocity = dt >= 1 && dt <= 80 ? clamp(((x - last) * 1000) / dt, -2400, 2400) : 0;
          last = x;
          lastTime = event.timeStamp;
          drag.move(x, x - start, velocity);
        },
        options
      );
      window.addEventListener(
        'pointerup',
        (event) => {
          if (event.pointerId !== pointer) return;
          const x = localX(host, event.clientX);
          if (moved) {
            eatClick = true;
            drag.finish(x, x - start);
          }
          end();
        },
        options
      );
      window.addEventListener(
        'pointercancel',
        (e) => {
          if (e.pointerId === pointer) cancel();
        },
        options
      );
      host.addEventListener(
        'lostpointercapture',
        (e) => {
          if (e.pointerId === pointer && moved) cancel();
        },
        options
      );
      window.addEventListener('blur', cancel, { signal: session.signal });
    },
    { signal }
  );
  host.addEventListener(
    'click',
    (e) => {
      if (eatClick && e.detail > 0) {
        eatClick = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    { signal, capture: true }
  );
  signal.addEventListener('abort', cancel, { once: true });
  return {
    cancel,
    get active() {
      return pointer !== undefined;
    },
  };
}

export function pressFeedback(host: HTMLElement, signal: AbortSignal, active: (pressed: boolean) => void) {
  let pointer: number | undefined, session: AbortController | undefined;
  function release() {
    pointer = undefined;
    session?.abort();
    session = undefined;
    active(false);
  }
  host.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button || host.matches(':disabled') || host.querySelector('input:disabled'))
        return;
      release();
      pointer = e.pointerId;
      active(true);
      session = new AbortController();
      const options = { signal: session.signal, capture: true };
      const finish = (e: PointerEvent) => {
        if (e.pointerId === pointer) release();
      };
      window.addEventListener('pointerup', finish, options);
      window.addEventListener('pointercancel', finish, options);
      window.addEventListener('blur', release, { signal: session.signal });
    },
    { signal }
  );
  host.addEventListener(
    'keydown',
    (e) => {
      if (!e.repeat && [' ', 'Enter'].includes(e.key) && !host.matches(':disabled')) active(true);
    },
    { signal }
  );
  host.addEventListener(
    'keyup',
    (e) => {
      if ([' ', 'Enter'].includes(e.key)) release();
    },
    { signal }
  );
  host.addEventListener('focusout', release, { signal });
  signal.addEventListener('abort', release, { once: true });
}
