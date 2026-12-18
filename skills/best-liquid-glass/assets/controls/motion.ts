// Analytic spring from AgentViewer's glass-elasticity.ts. Distances are CSS pixels,
// velocities are units/second. The same solver drives normalized press and color channels.
type SpringAxis = { value: number; velocity: number };
type SpringParameters = { stiffness: number; damping: number; mass?: number };
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
/** Exact damped oscillator step. Retargeting preserves velocity, so a quick
 * press/release/reversal never starts a separate, uninterruptible animation. */
export function stepGlassSpring(
  axis: SpringAxis,
  target: number,
  seconds: number,
  parameters: SpringParameters
): SpringAxis {
  const dt = clamp(Number.isFinite(seconds) ? seconds : 0, 0, 0.064);
  if (!dt) return axis;
  const mass = Math.max(0.01, parameters.mass ?? 1),
    stiffness = Math.max(0.01, parameters.stiffness),
    damping = Math.max(0, parameters.damping);
  const a = damping / (2 * mass),
    frequency = stiffness / mass,
    delta = frequency - a * a;
  const y = axis.value - target,
    v = axis.velocity;
  let displacement: number, velocity: number;
  if (Math.abs(delta) < 0.0001) {
    const c = v + a * y,
      decay = Math.exp(-a * dt);
    displacement = decay * (y + c * dt);
    velocity = decay * (c - a * (y + c * dt));
  } else if (delta > 0) {
    const w = Math.sqrt(delta),
      c = (v + a * y) / w,
      cosine = Math.cos(w * dt),
      sine = Math.sin(w * dt),
      decay = Math.exp(-a * dt);
    displacement = decay * (y * cosine + c * sine);
    velocity = decay * ((-a * y + w * c) * cosine + (-a * c - w * y) * sine);
  } else {
    const root = Math.sqrt(-delta),
      r1 = -a + root,
      r2 = -a - root;
    const c1 = (v - r2 * y) / (r1 - r2),
      c2 = y - c1;
    displacement = c1 * Math.exp(r1 * dt) + c2 * Math.exp(r2 * dt);
    velocity = r1 * c1 * Math.exp(r1 * dt) + r2 * c2 * Math.exp(r2 * dt);
  }
  return { value: target + displacement, velocity };
}

const reduced = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ||
  ['off', 'reduced'].includes(document.documentElement.dataset.motion ?? '');

export function spring(value: number, paint: (n: number) => void, stiffness = 1000, damping = 80) {
  let axis: SpringAxis = { value, velocity: 0 },
    target = value,
    frame = 0,
    previous = 0;
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function jump(next: number, velocity = 0) {
    stop();
    target = next;
    axis = { value: next, velocity };
    paint(next);
  }
  function step(now: number) {
    frame = 0;
    if (reduced()) {
      jump(target);
      return;
    }
    axis = stepGlassSpring(axis, target, (now - previous) / 1000, { stiffness, damping });
    previous = now;
    if (Math.abs(axis.value - target) < 0.001 && Math.abs(axis.velocity) < 0.03) {
      jump(target);
      return;
    }
    paint(axis.value);
    frame = requestAnimationFrame(step);
  }
  function to(next: number) {
    if (reduced()) {
      jump(next);
      return;
    }
    if (next === target && (frame || (axis.value === next && !axis.velocity))) return;
    target = next;
    if (!frame) {
      previous = performance.now();
      frame = requestAnimationFrame(step);
    }
  }
  paint(value);
  return {
    to,
    jump,
    stop,
    get value() {
      return axis.value;
    },
  };
}
