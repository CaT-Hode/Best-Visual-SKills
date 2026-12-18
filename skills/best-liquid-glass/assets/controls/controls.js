/* best-liquid-glass · editable sources: controls.ts, gesture.ts, motion.ts, floating.ts, material.ts and ../optics-*.ts */
var LiquidGlassControls = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // controls/controls.ts
  var controls_exports = {};
  __export(controls_exports, {
    floatingBar: () => floatingBar,
    mount: () => mount,
    opticsStats: () => glassOpticsCacheStats
  });

  // ray-optics.ts
  var unit = (value) => Math.max(0, Math.min(1, value));
  function glassSurfaceHeight(position, profile) {
    const u = unit(position), circle = (x) => Math.sqrt(Math.max(0, 1 - (1 - x) ** 2));
    const squircle = (x) => Math.pow(Math.max(0, 1 - (1 - x) ** 4), 0.25);
    if (profile === "circle") return circle(u);
    if (profile === "concave") return 1 - circle(u);
    if (profile === "lip") {
      const blend = u ** 3 * (u * (6 * u - 15) + 10);
      return squircle(2 * u) * (1 - blend) + (1.1 - circle(u)) * blend;
    }
    return squircle(u);
  }
  function traceGlassRay(position, bezelWidth, thickness, refractiveIndex, profile) {
    if (!(bezelWidth > 0) || position < 0 || position >= 1 || !(refractiveIndex > 1)) return 0;
    const h = glassSurfaceHeight(position, profile), slope = (glassSurfaceHeight(position + 1e-4, profile) - h) / 1e-4;
    const normalLength = Math.hypot(slope, 1), nx = -slope / normalLength, ny = -1 / normalLength;
    const eta = 1 / refractiveIndex, transmission = Math.sqrt(Math.max(0, 1 - eta * eta * (1 - ny * ny)));
    const x = -(eta * ny + transmission) * nx, y = eta - (eta * ny + transmission) * ny;
    return y ? x / y * (thickness + h * bezelWidth) : 0;
  }
  var radialCache = /* @__PURE__ */ new Map();
  function glassRadialDisplacements(bezelWidth, thickness, index, profile) {
    const key = `${bezelWidth}:${thickness}:${index}:${profile}`, cached = radialCache.get(key);
    if (cached) {
      radialCache.delete(key);
      radialCache.set(key, cached);
      return cached;
    }
    const rays = Object.freeze(Array.from({ length: 128 }, (_, sample) => traceGlassRay(sample / 128, bezelWidth, thickness, index, profile)));
    radialCache.set(key, rays);
    if (radialCache.size > 64) radialCache.delete(radialCache.keys().next().value);
    return rays;
  }
  function glassCaptureOverscan(bezelWidth, thickness, index, profile, refraction, blur) {
    const maximum = Math.max(0, ...glassRadialDisplacements(bezelWidth, thickness, index, profile).map(Math.abs));
    const shift = maximum * Math.min(1, maximum / 100) * 127 / 255 * refraction;
    return Math.ceil(shift + 3 * blur + 1);
  }

  // optics-model.ts
  var radiusValue = (value, dimension) => Math.max(0, value.endsWith("%") ? Number.parseFloat(value) * dimension / 100 : Number.parseFloat(value) || 0);
  function glassOpticsKey(options) {
    const { width, height, radii, density, bezelWidth, strength, profile, concave, overscan } = options;
    return JSON.stringify([width, height, radii.topLeft.x, radii.topLeft.y, radii.topRight.x, radii.topRight.y, radii.bottomRight.x, radii.bottomRight.y, radii.bottomLeft.x, radii.bottomLeft.y, density, bezelWidth, options.glassThickness ?? 70, options.refractiveIndex ?? 1.5, strength, profile, concave, overscan]);
  }
  function readGlassRadii(style, width, height) {
    const read = (value) => {
      const parts = value.trim().split(/\s+/);
      return { x: radiusValue(parts[0], width), y: radiusValue(parts[1] ?? parts[0], height) };
    };
    return normalizeGlassRadii({ topLeft: read(style.borderTopLeftRadius), topRight: read(style.borderTopRightRadius), bottomRight: read(style.borderBottomRightRadius), bottomLeft: read(style.borderBottomLeftRadius) }, width, height);
  }
  function normalizeGlassRadii(radii, width, height) {
    const { topLeft: tl, topRight: tr, bottomRight: br, bottomLeft: bl } = radii;
    const factor = Math.min(1, width / Math.max(1, tl.x + tr.x), width / Math.max(1, bl.x + br.x), height / Math.max(1, tl.y + bl.y), height / Math.max(1, tr.y + br.y));
    return Object.fromEntries(Object.entries(radii).map(([key, radius]) => [key, { x: radius.x * factor, y: radius.y * factor }]));
  }

  // optics-cache.ts
  var opticsWorkerURL;
  function workerURL() {
    return opticsWorkerURL ??= URL.createObjectURL(new Blob(['(()=>{var gt=a=>Math.max(0,Math.min(1,a));function Z(a,t){let s=gt(a),o=e=>Math.sqrt(Math.max(0,1-(1-e)**2)),r=e=>Math.pow(Math.max(0,1-(1-e)**4),.25);if(t==="circle")return o(s);if(t==="concave")return 1-o(s);if(t==="lip"){let e=s**3*(s*(6*s-15)+10);return r(2*s)*(1-e)+(1.1-o(s))*e}return r(s)}function _(a,t,s,o,r){if(!(t>0)||a<0||a>=1||!(o>1))return 0;let e=Z(a,r),n=(Z(a+1e-4,r)-e)/1e-4,m=Math.hypot(n,1),c=-n/m,h=-1/m,i=1/o,u=Math.sqrt(Math.max(0,1-i*i*(1-h*h))),p=-(i*h+u)*c,f=i-(i*h+u)*h;return f?p/f*(s+e*t):0}var y=new Map;function Q(a,t,s,o){let r=`${a}:${t}:${s}:${o}`,e=y.get(r);if(e)return y.delete(r),y.set(r,e),e;let n=Object.freeze(Array.from({length:128},(m,c)=>_(c/128,a,t,s,o)));return y.set(r,n),y.size>64&&y.delete(y.keys().next().value),n}var ft=(a,t,s)=>Math.max(t,Math.min(s,a));function xt(a,t,s){let{topLeft:o,topRight:r,bottomRight:e,bottomLeft:n}=a,m=Math.min(1,t/Math.max(1,o.x+r.x),t/Math.max(1,n.x+e.x),s/Math.max(1,o.y+n.y),s/Math.max(1,r.y+e.y));return Object.fromEntries(Object.entries(a).map(([c,h])=>[c,{x:h.x*m,y:h.y*m}]))}function yt(a,t,s,o){return xt(Object.fromEntries(Object.entries(a).map(([r,e])=>[r,{x:Math.max(0,e.x-t),y:Math.max(0,e.y-t)}])),s,o)}function X(a,t,s,o,r){let{topLeft:e,topRight:n,bottomRight:m,bottomLeft:c}=r,h=(i,u,p)=>i.x&&i.y?`A${i.x},${i.y} 0 0 1 ${u},${p}`:`L${u},${p}`;return`M${a+e.x},${t}H${a+s-n.x}${h(n,a+s,t+n.y)}V${t+o-m.y}${h(m,a+s-m.x,t+o)}H${a+c.x}${h(c,a,t+o-c.y)}V${t+e.y}${h(e,a+e.x,t)}Z`}function Rt(a,t,s){let{width:o,height:r,radii:e}=s,n,m=0,c=0;-a>o/2-e.topLeft.x&&-t>r/2-e.topLeft.y?(n=e.topLeft,m=c=-1):a>o/2-e.topRight.x&&-t>r/2-e.topRight.y?(n=e.topRight,m=1,c=-1):a>o/2-e.bottomRight.x&&t>r/2-e.bottomRight.y?(n=e.bottomRight,m=c=1):-a>o/2-e.bottomLeft.x&&t>r/2-e.bottomLeft.y&&(n=e.bottomLeft,m=-1,c=1);let h=Math.abs(a)-o/2,i=Math.abs(t)-r/2;if(n&&n.x>0&&n.y>0){let u=a*m-(o/2-n.x),p=t*c-(r/2-n.y);if(Math.abs(n.x-n.y)<.001){let l=Math.hypot(u,p);return{depth:n.x-l,nx:u/l*m,ny:p/l*c}}let f=Math.hypot(u/n.x,p/n.y),$=u/(n.x*n.x),O=p/(n.y*n.y),w=Math.hypot($,O);return{depth:-f*(f-1)/w,nx:$/w*m,ny:O/w*c}}return h>i?{depth:-h,nx:Math.sign(a),ny:0}:{depth:-i,nx:0,ny:Math.sign(t)}}async function tt(a,t){let{width:s,height:o,radii:r,density:e,bezelWidth:n,strength:m,profile:c,concave:h,overscan:i}=a,u=s+i*2,p=o+i*2,f=Q(n,a.glassThickness??70,a.refractiveIndex??1.5,h?"concave":c),$=Math.max(0,...f.map(Math.abs)),O=$*m,w=c==="lens"?24:0,l=new OffscreenCanvas(Math.ceil(u*e),Math.ceil(p*e)),R=l.getContext("2d"),M=R.createImageData(l.width,l.height),v=R.createImageData(l.width,l.height),g=c==="lens"?R.createImageData(l.width,l.height):void 0,et=new Uint32Array(new Uint8Array([128,128,0,255]).buffer)[0];new Uint32Array(M.data.buffer).fill(et);let B=(x,d)=>Math.round(ft(128+x/d*127,0,255)),at=i+s/2,nt=i+o/2,q=Math.max(s,o)/2,st=Math.max(r.topLeft.x,r.bottomLeft.x),rt=Math.max(r.topRight.x,r.bottomRight.x),ot=Math.max(r.topLeft.y,r.topRight.y),it=Math.max(r.bottomLeft.y,r.bottomRight.y),S=Math.max(n,2),ct=Math.ceil((i+Math.max(S,st))*e),z=Math.floor((i+s-Math.max(S,rt))*e),C=performance.now();for(let x=0;x<l.height;x++){if(x%8===0&&performance.now()-C>=6){if(await new Promise(d=>setTimeout(d,0)),t())return;C=performance.now()}for(let d=0;d<l.width;d++){let U=(x+.5)/e-i;if(!g&&U>=Math.max(S,ot)&&U<=o-Math.max(S,it)&&d>=ct&&d<z){d=z-1;continue}let b=(x*l.width+d)*4,V=(d+.5)/e-at,N=(x+.5)/e-nt,{depth:G,nx:F,ny:J}=Rt(V,N,a),K=0,Y=0;if(G>0&&G<n){let D=f[Math.min(127,Math.floor(G/n*128))];K=-F*D,Y=-J*D}if(M.data[b]=B(K,100),M.data[b+1]=B(Y,100),M.data[b+2]=0,M.data[b+3]=255,g&&(g.data[b]=B(-V,q),g.data[b+1]=B(-N,q),g.data[b+2]=0,g.data[b+3]=255),G>=0&&G<2){let k=Math.abs(F*.5-J*Math.sqrt(3)/2)*Math.sqrt(Math.max(0,1-(1-G)**2));v.data[b]=v.data[b+1]=v.data[b+2]=Math.round(255*k),v.data[b+3]=Math.round(255*k*k)}}}if(t())return;R.putImageData(M,0,0);let lt=await l.convertToBlob({type:"image/png"});if(t())return;R.putImageData(v,0,0);let mt=await l.convertToBlob({type:"image/png"});if(t())return;let I;if(g&&(R.putImageData(g,0,0),I=await l.convertToBlob({type:"image/png"})),t())return;let P=Math.max(0,s-n*2),W=Math.max(0,o-n*2),T=yt(r,n,P,W),ht=X(i,i,s,o,r),ut=P&&W?X(i+n,i+n,P,W,T):"",pt=`<svg xmlns="http://www.w3.org/2000/svg" width="${u}" height="${p}" viewBox="0 0 ${u} ${p}"><path fill="white" fill-rule="evenodd" d="${ht}${ut}"/></svg>`,{topLeft:E,topRight:j,bottomRight:A,bottomLeft:H}=T,bt={width:s,height:o,overscan:i,edgeScale:O,centerScale:w,maximumDisplacement:$,map:lt,centerMap:I,highlight:mt,ring:`url("data:image/svg+xml,${encodeURIComponent(pt)}")`,centerClip:`inset(${i+n}px round ${E.x}px ${j.x}px ${A.x}px ${H.x}px / ${E.y}px ${j.y}px ${A.y}px ${H.y}px)`},dt=l.width*l.height;return l.width=l.height=0,{optics:bt,pixels:dt,pngEncodes:g?3:2}}var L;self.onmessage=async({data:a})=>{if(a.type==="cancel"){L?.id===a.id&&(L.cancelled=!0);return}let t={id:a.id,cancelled:!1};L=t;try{let s=await tt(a.options,()=>t.cancelled);self.postMessage({id:t.id,result:t.cancelled?void 0:s})}catch(s){self.postMessage({id:t.id,error:s instanceof Error?s.message:String(s)})}finally{L===t&&(L=void 0)}};})();\n'], { type: "text/javascript" }));
  }
  addEventListener("pagehide", (e) => {
    if (!e.persisted && opticsWorkerURL) URL.revokeObjectURL(opticsWorkerURL);
  });
  var GLASS_OPTICS_CACHE_LIMITS = { entries: 64, decodedBytes: 64 * 1024 * 1024, encodedBytes: 8 * 1024 * 1024, pending: 12 };
  var cache = /* @__PURE__ */ new Map();
  var pending = /* @__PURE__ */ new Map();
  var counters = { hits: 0, builds: 0, evictions: 0, encodedBytes: 0, decodedBytes: 0, generatedPixels: 0, pngEncodes: 0, canceled: 0, fallbacks: 0 };
  var worker;
  var unavailable = false;
  var serial = 0;
  var running;
  var watchdog;
  function glassOpticsCacheStats() {
    return { ...counters, entries: cache.size, pending: pending.size, running: !!running, workerAvailable: !unavailable };
  }
  function discard(key, asset) {
    cache.delete(key);
    for (const url of [asset.optics.map, asset.optics.highlight, asset.optics.centerMap]) if (url) URL.revokeObjectURL(url);
    counters.decodedBytes -= asset.decodedBytes;
    counters.encodedBytes -= asset.encodedBytes;
    counters.evictions++;
  }
  function makeRoom(decodedBytes = 0, encodedBytes = 0, entries = 0) {
    for (const [key, asset] of cache) {
      if (cache.size + entries <= GLASS_OPTICS_CACHE_LIMITS.entries && counters.decodedBytes + decodedBytes <= GLASS_OPTICS_CACHE_LIMITS.decodedBytes && counters.encodedBytes + encodedBytes <= GLASS_OPTICS_CACHE_LIMITS.encodedBytes) break;
      if (!asset.references) discard(key, asset);
    }
    return cache.size + entries <= GLASS_OPTICS_CACHE_LIMITS.entries && counters.decodedBytes + decodedBytes <= GLASS_OPTICS_CACHE_LIMITS.decodedBytes && counters.encodedBytes + encodedBytes <= GLASS_OPTICS_CACHE_LIMITS.encodedBytes;
  }
  function lease(asset) {
    asset.references++;
    let released = false;
    return { optics: asset.optics, release() {
      if (!released) {
        released = true;
        asset.references--;
        makeRoom();
      }
    } };
  }
  function finish(job, asset) {
    if (pending.get(job.key) === job) pending.delete(job.key);
    if (running === job) {
      running = void 0;
      clearTimeout(watchdog);
      watchdog = void 0;
    }
    for (const consumer of job.consumers) consumer.complete(asset ? lease(asset) : void 0);
    job.consumers.clear();
  }
  function stopWorker() {
    unavailable = true;
    worker?.terminate();
    worker = void 0;
    for (const job of [...pending.values()]) {
      counters.fallbacks++;
      finish(job);
    }
    if (running) finish(running);
  }
  function materialize(blobs) {
    return { ...blobs, map: URL.createObjectURL(blobs.map), highlight: URL.createObjectURL(blobs.highlight), centerMap: blobs.centerMap ? URL.createObjectURL(blobs.centerMap) : void 0 };
  }
  function engine() {
    if (unavailable) return;
    if (worker) return worker;
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") {
      unavailable = true;
      return;
    }
    try {
      worker = new Worker(workerURL(), { name: "glass-optics" });
      worker.onmessage = ({ data }) => {
        const job = running;
        if (!job || job.id !== data.id) return;
        if (data.error) {
          stopWorker();
          return;
        }
        const result = data.result;
        if (result && job.consumers.size) {
          const blobs = result.optics;
          const encodedBytes = blobs.map.size + blobs.highlight.size + (blobs.centerMap?.size ?? 0) + (blobs.ring.length + blobs.centerClip.length) * 2;
          if (makeRoom(job.decodedBytes, encodedBytes, 1)) {
            const asset = { optics: materialize(blobs), decodedBytes: job.decodedBytes, encodedBytes, references: 0 };
            cache.set(job.key, asset);
            counters.decodedBytes += asset.decodedBytes;
            counters.encodedBytes += encodedBytes;
            counters.generatedPixels += result.pixels;
            counters.pngEncodes += result.pngEncodes;
            finish(job, asset);
          } else {
            counters.fallbacks++;
            finish(job);
          }
        } else finish(job);
        drain();
      };
      worker.onerror = (event) => {
        event.preventDefault();
        stopWorker();
      };
      worker.onmessageerror = stopWorker;
      return worker;
    } catch {
      stopWorker();
    }
  }
  function drain() {
    if (running) return;
    const job = pending.values().next().value;
    if (!job) return;
    const target = engine();
    if (!target) {
      for (const waiting of [...pending.values()]) {
        counters.fallbacks++;
        finish(waiting);
      }
      return;
    }
    if (!makeRoom(job.decodedBytes)) {
      counters.fallbacks++;
      finish(job);
      drain();
      return;
    }
    running = job;
    counters.builds++;
    watchdog = setTimeout(stopWorker, 5e3);
    try {
      target.postMessage({ type: "build", id: job.id, options: job.options });
    } catch {
      stopWorker();
    }
  }
  function requestGlassOptics(options, signal) {
    if (signal?.aborted) return Promise.resolve(void 0);
    const key = glassOpticsKey(options), cached = cache.get(key);
    if (cached) {
      counters.hits++;
      cache.delete(key);
      cache.set(key, cached);
      return Promise.resolve(lease(cached));
    }
    const pixels = Math.ceil((options.width + options.overscan * 2) * options.density) * Math.ceil((options.height + options.overscan * 2) * options.density);
    const decodedBytes = pixels * 4 * (options.profile === "lens" ? 3 : 2);
    if (unavailable || !Number.isFinite(decodedBytes) || decodedBytes <= 0 || decodedBytes > GLASS_OPTICS_CACHE_LIMITS.decodedBytes) {
      counters.fallbacks++;
      return Promise.resolve(void 0);
    }
    let job = pending.get(key);
    if (!job) {
      if (pending.size >= GLASS_OPTICS_CACHE_LIMITS.pending) {
        counters.fallbacks++;
        return Promise.resolve(void 0);
      }
      job = { id: ++serial, key, options, decodedBytes, consumers: /* @__PURE__ */ new Set() };
      pending.set(key, job);
    }
    const requested = job;
    return new Promise((resolve) => {
      const consumer = { complete(result) {
        signal?.removeEventListener("abort", cancel);
        resolve(result);
      } };
      const cancel = () => {
        requested.consumers.delete(consumer);
        consumer.complete();
        if (!requested.consumers.size) {
          if (pending.get(key) === requested) pending.delete(key);
          counters.canceled++;
          if (running === requested) worker?.postMessage({ type: "cancel", id: requested.id });
        }
      };
      requested.consumers.add(consumer);
      signal?.addEventListener("abort", cancel, { once: true });
      drain();
    });
  }

  // controls/material.ts
  var presets = {
    button: { bezel: 12, thickness: 44, index: 1.5, strength: 0.7, profile: "convex", shine: 0.14 },
    switch: { bezel: 8.075, thickness: 19.975, index: 1.5, strength: 1, profile: "lip", shine: 0.18 },
    slider: { bezel: 9.6, thickness: 48, index: 1.45, strength: 1, profile: "convex", shine: 0.16 },
    segment: { bezel: 9.6, thickness: 48, index: 1.45, strength: 1, profile: "convex", shine: 0.1 },
    bar: { bezel: 20, thickness: 70, index: 1.5, strength: 0.82, profile: "convex", shine: 0.2 }
  };
  var ns = "http://www.w3.org/2000/svg";
  var sequence = 0;
  function svg(name, attrs = {}) {
    const node = document.createElementNS(ns, name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    return node;
  }
  function material(host, kind) {
    const preset = presets[kind], surface = document.createElement("span"), edge = document.createElement("span");
    surface.className = "lg-material";
    surface.setAttribute("aria-hidden", "true");
    edge.className = "lg-sample";
    surface.append(edge);
    host.prepend(surface);
    const id = "lg-optic-" + ++sequence;
    const media = matchMedia(
      "(prefers-contrast: more), (forced-colors: active), (prefers-reduced-transparency: reduce)"
    );
    let lease2, request, key = "", frame = 0, disposed = false;
    let displacement, amplitude = 0, level = 1;
    function intensity(value) {
      level = value;
      if (displacement) displacement.setAttribute("scale", String(amplitude * level));
    }
    function flat() {
      request?.abort();
      request = void 0;
      key = "";
      displacement = void 0;
      edge.style.removeProperty("--lg-filter");
      surface.querySelector("svg")?.remove();
      lease2?.release();
      lease2 = void 0;
      host.dataset.lgOptics = "flat";
    }
    function measure() {
      frame = 0;
      const prefs = document.documentElement.dataset;
      if (media.matches || prefs.glass === "off" || prefs.contrast === "high" || prefs.reduceTransparency === "true" || !CSS.supports("backdrop-filter", 'url("#glass")')) {
        flat();
        return;
      }
      const style = getComputedStyle(host);
      const width = style.boxSizing === "border-box" ? parseFloat(style.width) : host.offsetWidth;
      const height = style.boxSizing === "border-box" ? parseFloat(style.height) : host.offsetHeight;
      if (!(width > 0 && height > 0) || !host.getClientRects().length) return;
      const bezelWidth = Math.min(preset.bezel, width / 2, height / 2);
      const blur = kind === "bar" && host.hasAttribute("data-lg-soft") ? 2 : 0;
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
        overscan
      };
      const nextKey = glassOpticsKey(options);
      if (nextKey === key) return;
      key = nextKey;
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      if (!lease2) host.dataset.lgOptics = "pending";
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
        const defs = svg("svg", { width: 0, height: 0, "aria-hidden": "true", focusable: "false" }), group = svg("defs");
        const filter = svg("filter", {
          ...size,
          id,
          filterUnits: "userSpaceOnUse",
          primitiveUnits: "userSpaceOnUse",
          "color-interpolation-filters": "sRGB"
        });
        if (blur)
          filter.append(svg("feGaussianBlur", { in: "SourceGraphic", stdDeviation: blur, result: "soft" }));
        filter.append(svg("feImage", { ...size, href: o.map, preserveAspectRatio: "none", result: "field" }));
        displacement = svg("feDisplacementMap", {
          in: blur ? "soft" : "SourceGraphic",
          in2: "field",
          xChannelSelector: "R",
          yChannelSelector: "G",
          result: "bent"
        });
        amplitude = o.maximumDisplacement * preset.strength;
        intensity(level);
        filter.append(
          displacement,
          svg("feImage", { ...size, href: o.highlight, preserveAspectRatio: "none", result: "light" })
        );
        const alpha = svg("feComponentTransfer", { in: "light", result: "rim" });
        alpha.append(svg("feFuncA", { type: "linear", slope: preset.shine }));
        filter.append(alpha, svg("feBlend", { in: "rim", in2: "bent", mode: "normal" }));
        group.append(filter);
        defs.append(group);
        const oldDefs = surface.querySelector("svg");
        if (oldDefs) oldDefs.replaceWith(defs);
        else surface.prepend(defs);
        edge.style.inset = -o.overscan + "px";
        edge.style.setProperty("--lg-filter", 'url("#' + id + '")');
        host.dataset.lgOptics = "ready";
        lease2?.release();
        lease2 = next;
      });
    }
    function refresh() {
      if (!disposed && !frame) frame = requestAnimationFrame(measure);
    }
    const resize = new ResizeObserver(refresh);
    resize.observe(host);
    const config = new MutationObserver(refresh);
    config.observe(host, { attributes: true, attributeFilter: ["class", "data-lg-soft"] });
    config.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-glass", "data-theme", "data-contrast", "data-reduce-transparency"]
    });
    media.addEventListener("change", refresh);
    window.addEventListener("resize", refresh);
    refresh();
    return {
      intensity,
      refresh,
      destroy() {
        disposed = true;
        cancelAnimationFrame(frame);
        resize.disconnect();
        config.disconnect();
        media.removeEventListener("change", refresh);
        window.removeEventListener("resize", refresh);
        flat();
        surface.remove();
        delete host.dataset.lgOptics;
      }
    };
  }

  // controls/motion.ts
  var clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  function stepGlassSpring(axis, target, seconds, parameters) {
    const dt = clamp(Number.isFinite(seconds) ? seconds : 0, 0, 0.064);
    if (!dt) return axis;
    const mass = Math.max(0.01, parameters.mass ?? 1), stiffness = Math.max(0.01, parameters.stiffness), damping = Math.max(0, parameters.damping);
    const a = damping / (2 * mass), frequency = stiffness / mass, delta = frequency - a * a;
    const y = axis.value - target, v = axis.velocity;
    let displacement, velocity;
    if (Math.abs(delta) < 1e-4) {
      const c = v + a * y, decay = Math.exp(-a * dt);
      displacement = decay * (y + c * dt);
      velocity = decay * (c - a * (y + c * dt));
    } else if (delta > 0) {
      const w = Math.sqrt(delta), c = (v + a * y) / w, cosine = Math.cos(w * dt), sine = Math.sin(w * dt), decay = Math.exp(-a * dt);
      displacement = decay * (y * cosine + c * sine);
      velocity = decay * ((-a * y + w * c) * cosine + (-a * c - w * y) * sine);
    } else {
      const root = Math.sqrt(-delta), r1 = -a + root, r2 = -a - root;
      const c1 = (v - r2 * y) / (r1 - r2), c2 = y - c1;
      displacement = c1 * Math.exp(r1 * dt) + c2 * Math.exp(r2 * dt);
      velocity = r1 * c1 * Math.exp(r1 * dt) + r2 * c2 * Math.exp(r2 * dt);
    }
    return { value: target + displacement, velocity };
  }
  var reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches || ["off", "reduced"].includes(document.documentElement.dataset.motion ?? "");
  function spring(value, paint, stiffness = 1e3, damping = 80) {
    let axis = { value, velocity: 0 }, target = value, frame = 0, previous = 0;
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    function jump(next, velocity = 0) {
      stop();
      target = next;
      axis = { value: next, velocity };
      paint(next);
    }
    function step(now) {
      frame = 0;
      if (reduced()) {
        jump(target);
        return;
      }
      axis = stepGlassSpring(axis, target, (now - previous) / 1e3, { stiffness, damping });
      previous = now;
      if (Math.abs(axis.value - target) < 1e-3 && Math.abs(axis.velocity) < 0.03) {
        jump(target);
        return;
      }
      paint(axis.value);
      frame = requestAnimationFrame(step);
    }
    function to(next) {
      if (reduced()) {
        jump(next);
        return;
      }
      if (next === target && (frame || axis.value === next && !axis.velocity)) return;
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
      }
    };
  }

  // controls/gesture.ts
  function localX(element, clientX) {
    const rect = element.getBoundingClientRect();
    return (clientX - rect.left) * (element.offsetWidth / Math.max(1, rect.width)) + element.scrollLeft;
  }
  function horizontalDrag(host, signal, drag, disabled) {
    let session, pointer, moved = false, eatClick = false;
    let start = 0, last = 0, lastTime = 0, startClient = 0;
    function end() {
      const old = pointer;
      pointer = void 0;
      session?.abort();
      session = void 0;
      if (old !== void 0 && host.hasPointerCapture(old)) host.releasePointerCapture(old);
      drag.reset();
    }
    const cancel = () => {
      if (pointer !== void 0) eatClick = true;
      end();
    };
    host.addEventListener(
      "pointerdown",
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
          "pointermove",
          (event) => {
            if (event.pointerId !== pointer) return;
            const x = localX(host, event.clientX);
            if (!moved && Math.abs(event.clientX - startClient) < 4) return;
            if (!moved) {
              moved = true;
              host.setPointerCapture(event.pointerId);
            }
            const dt = event.timeStamp - lastTime;
            const velocity = dt >= 1 && dt <= 80 ? clamp((x - last) * 1e3 / dt, -2400, 2400) : 0;
            last = x;
            lastTime = event.timeStamp;
            drag.move(x, x - start, velocity);
          },
          options
        );
        window.addEventListener(
          "pointerup",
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
          "pointercancel",
          (e2) => {
            if (e2.pointerId === pointer) cancel();
          },
          options
        );
        host.addEventListener(
          "lostpointercapture",
          (e2) => {
            if (e2.pointerId === pointer && moved) cancel();
          },
          options
        );
        window.addEventListener("blur", cancel, { signal: session.signal });
      },
      { signal }
    );
    host.addEventListener(
      "click",
      (e) => {
        if (eatClick && e.detail > 0) {
          eatClick = false;
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      { signal, capture: true }
    );
    signal.addEventListener("abort", cancel, { once: true });
    return {
      cancel,
      get active() {
        return pointer !== void 0;
      }
    };
  }
  function pressFeedback(host, signal, active) {
    let pointer, session;
    function release() {
      pointer = void 0;
      session?.abort();
      session = void 0;
      active(false);
    }
    host.addEventListener(
      "pointerdown",
      (e) => {
        if (!e.isPrimary || e.button || host.matches(":disabled") || host.querySelector("input:disabled"))
          return;
        release();
        pointer = e.pointerId;
        active(true);
        session = new AbortController();
        const options = { signal: session.signal, capture: true };
        const finish2 = (e2) => {
          if (e2.pointerId === pointer) release();
        };
        window.addEventListener("pointerup", finish2, options);
        window.addEventListener("pointercancel", finish2, options);
        window.addEventListener("blur", release, { signal: session.signal });
      },
      { signal }
    );
    host.addEventListener(
      "keydown",
      (e) => {
        if (!e.repeat && [" ", "Enter"].includes(e.key) && !host.matches(":disabled")) active(true);
      },
      { signal }
    );
    host.addEventListener(
      "keyup",
      (e) => {
        if ([" ", "Enter"].includes(e.key)) release();
      },
      { signal }
    );
    host.addEventListener("focusout", release, { signal });
    signal.addEventListener("abort", release, { once: true });
  }

  // controls/floating.ts
  var boxOf = (a) => "getBoundingClientRect" in a ? a.getBoundingClientRect() : a;
  function floatingBar(shell, { trigger, obstacles = () => [], gap = 8 } = {}) {
    const bar = shell.querySelector(".lg-bar");
    if (!bar) throw new Error("Place .lg-bar inside the floating shell");
    const scope = new AbortController(), on = { signal: scope.signal };
    const previous = {
      controls: trigger?.getAttribute("aria-controls"),
      expanded: trigger?.getAttribute("aria-expanded")
    };
    if (trigger && shell.id) trigger.setAttribute("aria-controls", shell.id);
    let anchor, open = false, ignoreFocus = false, frame = 0, enter = 0, exit = 0, leave = 0;
    const resize = new ResizeObserver(refresh);
    function place() {
      frame = 0;
      if (!open || !anchor) return;
      const rect = boxOf(anchor), w = shell.offsetWidth, h = shell.offsetHeight, inset = 8;
      const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
      const visible = rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw;
      const cx = Math.max(inset, Math.min(vw - inset - w, (rect.left + rect.right - w) / 2));
      const cy = Math.max(inset, Math.min(vh - inset - h, (rect.top + rect.bottom - h) / 2));
      const candidates = [
        [cx, rect.top - gap - h],
        [cx, rect.bottom + gap],
        [rect.right + gap, cy],
        [rect.left - gap - w, cy]
      ];
      const blockers = obstacles().filter((o) => !(o instanceof Element && (shell.contains(o) || o.contains(shell)))).map(boxOf);
      const location = visible && (rect.width || rect.height) && candidates.find(
        ([x, y]) => x >= inset && x + w <= vw - inset && y >= inset && y + h <= vh - inset && blockers.every(
          (b) => x + w + gap <= b.left || x >= b.right + gap || y + h + gap <= b.top || y >= b.bottom + gap
        )
      );
      shell.toggleAttribute("data-lg-occluded", !location);
      shell.inert = !location;
      shell.setAttribute("aria-hidden", String(!location));
      if (location) {
        shell.style.left = location[0] + "px";
        shell.style.top = location[1] + "px";
      }
    }
    function refresh() {
      if (open && !frame) frame = requestAnimationFrame(place);
    }
    function show(next = trigger) {
      if (!next) return;
      clearTimeout(leave);
      clearTimeout(exit);
      const wasOpen = open;
      open = true;
      anchor = next;
      resize.disconnect();
      resize.observe(bar);
      if (next instanceof Element) resize.observe(next);
      shell.hidden = false;
      trigger?.setAttribute("aria-expanded", "true");
      if (!wasOpen) {
        shell.dataset.lgState = "enter";
        place();
        enter = requestAnimationFrame(() => {
          enter = 0;
          if (open) shell.dataset.lgState = "open";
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
      shell.setAttribute("aria-hidden", "true");
      trigger?.setAttribute("aria-expanded", "false");
      shell.dataset.lgState = "exit";
      const ms = parseFloat(getComputedStyle(shell).getPropertyValue("--lg-exit-ms")) || 0;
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
        if (!shell.matches(":hover,:focus-within") && !trigger?.matches(":hover,:focus-within")) hide();
      }, 130);
    }
    if (trigger) {
      trigger.addEventListener("pointerenter", () => show(trigger), on);
      trigger.addEventListener(
        "focusin",
        () => {
          if (!ignoreFocus) show(trigger);
        },
        on
      );
      trigger.addEventListener("click", () => show(trigger), on);
      trigger.addEventListener(
        "keydown",
        (e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            show(trigger);
            if (!shell.inert) bar.querySelector("button:not(:disabled)")?.focus();
          }
        },
        on
      );
      for (const el of [shell, trigger]) {
        el.addEventListener("pointerleave", later, on);
        el.addEventListener("focusout", later, on);
      }
      shell.addEventListener("pointerenter", () => clearTimeout(leave), on);
      shell.addEventListener("focusin", () => clearTimeout(leave), on);
    }
    document.addEventListener(
      "keydown",
      (e) => {
        if (open && e.key === "Escape" && (!trigger || shell.contains(e.target) || trigger.contains(e.target) || trigger.matches(":hover"))) {
          e.preventDefault();
          escape();
        }
      },
      on
    );
    window.addEventListener("scroll", refresh, { ...on, capture: true, passive: true });
    window.addEventListener("resize", refresh, on);
    shell.hidden = true;
    shell.inert = true;
    shell.setAttribute("aria-hidden", "true");
    trigger?.setAttribute("aria-expanded", "false");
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
        shell.style.removeProperty("left");
        shell.style.removeProperty("top");
        if (trigger)
          for (const [key, value] of [
            ["aria-controls", previous.controls],
            ["aria-expanded", previous.expanded]
          ]) {
            if (value == null) trigger.removeAttribute(key);
            else trigger.setAttribute(key, value);
          }
      }
    };
  }

  // controls/controls.ts
  var owners = /* @__PURE__ */ new WeakSet();
  var selector = "button.lg-button,.lg-switch,.lg-segments,.lg-range,.lg-bar";
  function decoration(className, parent) {
    const span = document.createElement("span");
    span.className = className;
    span.setAttribute("aria-hidden", "true");
    parent.append(span);
    return span;
  }
  function setVar(host, name, value) {
    if (host.style.getPropertyValue(name) !== value) host.style.setProperty(name, value);
  }
  function action(host) {
    const scope = new AbortController();
    let lens;
    function refresh() {
      if (host.closest(".lg-bar")) {
        lens?.destroy();
        lens = void 0;
      } else if (lens) lens.refresh();
      else lens = material(host, "button");
    }
    refresh();
    const press = spring(0, (n) => setVar(host, "--lg-press", String(1 - 0.1 * n)), 800, 40);
    pressFeedback(host, scope.signal, (down) => press.to(down ? 1 : 0));
    return {
      refresh,
      destroy() {
        scope.abort();
        press.stop();
        lens?.destroy();
        host.style.removeProperty("--lg-press");
      }
    };
  }
  function binary(host) {
    const input = host.querySelector('input[type="checkbox"]');
    if (!input) throw new Error(".lg-switch needs a native checkbox inside its label");
    const track = decoration("lg-track", host), knob = decoration("lg-switch-knob", track);
    const lens = material(knob, "switch"), scope = new AbortController();
    const measureTravel = () => Math.max(0, track.offsetWidth - track.offsetHeight - (knob.offsetWidth - knob.offsetHeight) * 0.65);
    let travel = measureTravel();
    const position = spring(input.checked ? travel : 0, (n) => {
      setVar(knob, "--lg-x", n + "px");
      setVar(track, "--lg-mix", clamp(n / (travel || 1), 0, 1) * 100 + "%");
    });
    const press = spring(
      0,
      (n) => {
        setVar(knob, "--lg-zoom", String(0.65 + 0.25 * n));
        setVar(knob, "--lg-milk", String(1 - 0.9 * n));
        lens.intensity(0.4 + 0.5 * n);
      },
      2e3,
      80
    );
    let origin = 0;
    function sync() {
      travel = measureTravel();
      position.to(input.checked ? travel : 0);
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
        }
      },
      () => input.disabled
    );
    host.addEventListener("change", sync, { signal: scope.signal });
    input.addEventListener(
      "keydown",
      (e) => {
        if (e.key === " ") press.to(1);
      },
      { signal: scope.signal }
    );
    input.addEventListener("keyup", () => press.to(0), { signal: scope.signal });
    input.addEventListener(
      "blur",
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
      }
    };
  }
  function segments(host) {
    const scope = new AbortController();
    const lensHost = decoration("lg-segment-lens", host), lens = material(lensHost, "segment");
    const radios = () => Array.from(host.querySelectorAll(':scope > label > input[type="radio"]'));
    let base = 1, x = 0, width = 1, primed = false, pressedAt = 0;
    const paint = () => {
      lensHost.style.transform = "translateX(" + x + "px) scaleX(" + width / base + ")";
    };
    const left = spring(0, (n) => {
      x = n;
      paint();
    }), size = spring(1, (n) => {
      width = n;
      paint();
    });
    const press = spring(
      0,
      (n) => {
        setVar(lensHost, "--lg-raise", String(1 + 0.13 * n));
        lens.intensity(0.4 + 0.5 * n);
      },
      2e3,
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
      lensHost.style.width = base + "px";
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
          const choice = radios().filter((r) => !r.disabled).reduce((best, r) => {
            const dist = (el) => Math.abs(el.parentElement.offsetLeft + el.parentElement.offsetWidth / 2 - center);
            return !best || dist(r) < dist(best) ? r : best;
          }, void 0);
          if (choice) {
            choice.click();
            choice.focus({ preventScroll: true });
          }
        },
        reset() {
          press.to(0);
          sync();
        }
      },
      (e) => !primed || !!e.target.closest("label")?.querySelector("input:disabled")
    );
    host.addEventListener("change", sync, { signal: scope.signal });
    host.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Home" && e.key !== "End") return;
        const enabled = radios().filter((r) => !r.disabled), next = e.key === "Home" ? enabled[0] : enabled.at(-1);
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
    const observed = /* @__PURE__ */ new Set();
    function refresh() {
      for (const label of observed) {
        if (label.parentElement !== host) {
          resize.unobserve(label);
          observed.delete(label);
        }
      }
      for (const radio of radios()) {
        const label = radio.parentElement;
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
      }
    };
  }
  function slider(host) {
    const input = host.querySelector('input[type="range"]');
    if (!input) throw new Error(".lg-range needs a native range input");
    const track = decoration("lg-range-track", host), knob = decoration("lg-range-knob", host);
    const lens = material(knob, "slider"), scope = new AbortController();
    const press = spring(
      0,
      (n) => {
        setVar(knob, "--lg-zoom", String(0.6 + 0.4 * n));
        setVar(knob, "--lg-milk", String(1 - 0.9 * n));
        lens.intensity(0.4 + 0.5 * n);
      },
      2e3,
      80
    );
    pressFeedback(host, scope.signal, (down) => press.to(down ? 1 : 0));
    function sync() {
      const min = Number(input.min || 0), max = Number(input.max || 100);
      const rtl = getComputedStyle(input).direction === "rtl";
      const ratio = max > min ? clamp((input.valueAsNumber - min) / (max - min), 0, 1) : 0;
      setVar(host, "--lg-progress", String(rtl ? 1 - ratio : ratio));
      setVar(track, "--lg-fill", 100 * ratio + "%");
      setVar(track, "--lg-way", rtl ? "left" : "right");
    }
    input.addEventListener("input", sync, { signal: scope.signal });
    input.addEventListener("change", sync, { signal: scope.signal });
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
        host.style.removeProperty("--lg-progress");
      }
    };
  }
  function toolbar(host) {
    const lens = material(host, "bar"), scope = new AbortController();
    const prior = /* @__PURE__ */ new Map();
    const items = () => [...host.querySelectorAll("button")].filter(
      (b) => b.closest(".lg-bar") === host && !b.disabled && !b.hidden
    );
    function choose(button) {
      for (const b of items()) {
        if (!prior.has(b)) prior.set(b, b.getAttribute("tabindex"));
        b.tabIndex = b === button ? 0 : -1;
      }
    }
    function refresh() {
      const list = items();
      choose(list.find((b) => b.tabIndex === 0) ?? list[0]);
      lens.refresh();
    }
    host.addEventListener(
      "focusin",
      (e) => {
        if (items().includes(e.target)) choose(e.target);
      },
      { signal: scope.signal }
    );
    host.addEventListener(
      "keydown",
      (e) => {
        const list = items(), at = list.indexOf(e.target);
        if (at < 0) return;
        const next = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : e.key === "ArrowRight" ? (at + 1) % list.length : e.key === "ArrowLeft" ? (at + list.length - 1) % list.length : void 0;
        if (next !== void 0) {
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
          if (tab === null) b.removeAttribute("tabindex");
          else b.setAttribute("tabindex", tab);
        }
      }
    };
  }
  function mount(root = document) {
    const bindings = /* @__PURE__ */ new Map();
    function dispose(host, binding) {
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
      const list = Array.from(root.querySelectorAll(selector));
      if (root instanceof HTMLElement && root.matches(selector)) list.unshift(root);
      for (const el of list) {
        if (owners.has(el)) continue;
        const bind = el.matches(".lg-switch") ? binary : el.matches(".lg-segments") ? segments : el.matches(".lg-range") ? slider : el.matches(".lg-bar") ? toolbar : action;
        const binding = bind(el);
        owners.add(el);
        bindings.set(el, binding);
        el.dataset.lgEnhanced = "";
      }
    }
    const reset = () => queueMicrotask(() => {
      for (const b of bindings.values()) b.refresh();
    });
    root.addEventListener("reset", reset, true);
    refresh();
    return {
      refresh,
      destroy() {
        root.removeEventListener("reset", reset, true);
        for (const [el, b] of bindings) dispose(el, b);
      }
    };
  }
  return __toCommonJS(controls_exports);
})();
