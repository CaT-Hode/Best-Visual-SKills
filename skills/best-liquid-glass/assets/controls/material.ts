import { glassOpticsKey, readGlassRadii, requestGlassOptics, type GlassOpticsLease } from '../optics-cache';
import { glassCaptureOverscan } from '../ray-optics';

// Compact DOM adapter over the same RG displacement and specular maps as AgentViewer.
const presets = {
  button: { bezel: 12, thickness: 44, index: 1.5, strength: 0.7, profile: 'convex', shine: 0.14 },
  switch: { bezel: 8.075, thickness: 19.975, index: 1.5, strength: 1, profile: 'lip', shine: 0.18 },
  slider: { bezel: 9.6, thickness: 48, index: 1.45, strength: 1, profile: 'convex', shine: 0.16 },
  segment: { bezel: 9.6, thickness: 48, index: 1.45, strength: 1, profile: 'convex', shine: 0.1 },
  bar: { bezel: 20, thickness: 70, index: 1.5, strength: 0.82, profile: 'convex', shine: 0.2 },
} as const;
type Variant = keyof typeof presets;
const ns = 'http://www.w3.org/2000/svg';
let sequence = 0;
function svg(name: string, attrs: Record<string, string | number> = {}) {
  const node = document.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

export function material(host: HTMLElement, kind: Variant) {
  const preset = presets[kind],
    surface = document.createElement('span'),
    edge = document.createElement('span');
  surface.className = 'lg-material';
  surface.setAttribute('aria-hidden', 'true');
  edge.className = 'lg-sample';
  surface.append(edge);
  host.prepend(surface);
  const id = 'lg-optic-' + ++sequence;
  const media = matchMedia(
    '(prefers-contrast: more), (forced-colors: active), (prefers-reduced-transparency: reduce)'
  );
  let lease: GlassOpticsLease | undefined,
    request: AbortController | undefined,
    key = '',
    frame = 0,
    disposed = false;
  let displacement: Element | undefined,
    amplitude = 0,
    level = 1;

  function intensity(value: number) {
    level = value;
    if (displacement) displacement.setAttribute('scale', String(amplitude * level));
  }
  function flat() {
    request?.abort();
    request = undefined;
    key = '';
    displacement = undefined;
    edge.style.removeProperty('--lg-filter');
    surface.querySelector('svg')?.remove();
    lease?.release();
    lease = undefined;
    host.dataset.lgOptics = 'flat';
  }
  function measure() {
    frame = 0;
    const prefs = document.documentElement.dataset;
    if (
      media.matches ||
      prefs.glass === 'off' ||
      prefs.contrast === 'high' ||
      prefs.reduceTransparency === 'true' ||
      !CSS.supports('backdrop-filter', 'url("#glass")')
    ) {
      flat();
      return;
    }
    const style = getComputedStyle(host);
    const width = style.boxSizing === 'border-box' ? parseFloat(style.width) : host.offsetWidth;
    const height = style.boxSizing === 'border-box' ? parseFloat(style.height) : host.offsetHeight;
    if (!(width > 0 && height > 0) || !host.getClientRects().length) return;
    const bezelWidth = Math.min(preset.bezel, width / 2, height / 2);
    const blur = kind === 'bar' && host.hasAttribute('data-lg-soft') ? 2 : 0;
    const overscan = glassCaptureOverscan(
      bezelWidth,
      preset.thickness,
      preset.index,
      preset.profile,
      preset.strength,
      blur
    );
    const options = {
      width,
      height,
      radii: readGlassRadii(style, width, height),
      density: Math.min(2, devicePixelRatio || 1),
      bezelWidth,
      glassThickness: preset.thickness,
      refractiveIndex: preset.index,
      strength: 1,
      profile: preset.profile,
      concave: false,
      overscan,
    };
    const nextKey = glassOpticsKey(options);
    if (nextKey === key) return;
    key = nextKey;
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    if (!lease) host.dataset.lgOptics = 'pending';
    void requestGlassOptics(options, signal).then(async (next) => {
      if (!next) {
        if (!disposed && !signal.aborted) flat();
        return;
      }
      const o = next.optics;
      try {
        await Promise.all(
          [o.map, o.highlight].map((url) => {
            const img = new Image();
            img.src = url;
            return img.decode();
          })
        );
      } catch {
        next.release();
        if (!disposed && !signal.aborted) flat();
        return;
      }
      if (disposed || signal.aborted) {
        next.release();
        return;
      }
      const size = { x: 0, y: 0, width: o.width + 2 * o.overscan, height: o.height + 2 * o.overscan };
      const defs = svg('svg', { width: 0, height: 0, 'aria-hidden': 'true', focusable: 'false' }),
        group = svg('defs');
      const filter = svg('filter', {
        ...size,
        id,
        filterUnits: 'userSpaceOnUse',
        primitiveUnits: 'userSpaceOnUse',
        'color-interpolation-filters': 'sRGB',
      });
      if (blur)
        filter.append(svg('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: blur, result: 'soft' }));
      filter.append(svg('feImage', { ...size, href: o.map, preserveAspectRatio: 'none', result: 'field' }));
      displacement = svg('feDisplacementMap', {
        in: blur ? 'soft' : 'SourceGraphic',
        in2: 'field',
        xChannelSelector: 'R',
        yChannelSelector: 'G',
        result: 'bent',
      });
      amplitude = o.maximumDisplacement * preset.strength;
      intensity(level);
      filter.append(
        displacement,
        svg('feImage', { ...size, href: o.highlight, preserveAspectRatio: 'none', result: 'light' })
      );
      const alpha = svg('feComponentTransfer', { in: 'light', result: 'rim' });
      alpha.append(svg('feFuncA', { type: 'linear', slope: preset.shine }));
      filter.append(alpha, svg('feBlend', { in: 'rim', in2: 'bent', mode: 'normal' }));
      group.append(filter);
      defs.append(group);
      const oldDefs = surface.querySelector('svg');
      if (oldDefs) oldDefs.replaceWith(defs);
      else surface.prepend(defs);
      edge.style.inset = -o.overscan + 'px';
      edge.style.setProperty('--lg-filter', 'url("#' + id + '")');
      host.dataset.lgOptics = 'ready';
      lease?.release();
      lease = next;
    });
  }
  function refresh() {
    if (!disposed && !frame) frame = requestAnimationFrame(measure);
  }
  const resize = new ResizeObserver(refresh);
  resize.observe(host);
  const config = new MutationObserver(refresh);
  config.observe(host, { attributes: true, attributeFilter: ['class', 'data-lg-soft'] });
  config.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-glass', 'data-theme', 'data-contrast', 'data-reduce-transparency'],
  });
  media.addEventListener('change', refresh);
  window.addEventListener('resize', refresh);
  refresh();
  return {
    intensity,
    refresh,
    destroy() {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      config.disconnect();
      media.removeEventListener('change', refresh);
      window.removeEventListener('resize', refresh);
      flat();
      surface.remove();
      delete host.dataset.lgOptics;
    },
  };
}
