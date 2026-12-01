// The swarm: a few thousand cubes that rebuild themselves into each project as you scroll.
import * as THREE from '/assets/three.module.min.js';

const KN = window.KN;
const canvas = document.getElementById('stage');

function main() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { canvas.remove(); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, KN.fine ? 1.75 : 1.5));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
  camera.position.set(0, 0, 11);

  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x2a1d14, 1.25));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.set(4, 6, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(0xE4572E, 1.6); rim.position.set(-7, -3, -5); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xE8B23A, .5); fill.position.set(-6, 4, 6); scene.add(fill);

  const N = KN.fine ? 2400 : 1300;
  const CUBE = .085;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CUBE, CUBE, CUBE), new THREE.MeshStandardMaterial({ roughness: .48, metalness: .06 }), N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);

  /* ---------- seeded random ---------- */
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- palette ---------- */
  const C = {
    bone: '#EDE6D8', ink: '#2A2723', deep: '#1A1815', hot: '#E4572E', tappy: '#E04D2A', sun: '#E8B23A',
    olive: '#6F8A3A', oliveL: '#B9C48E', mute: '#8C8578', cream: '#F6EEDF', clay: '#B4532A',
  };

  /* ---------- shape builders: return [[x,y,z,color,scale]...] in priority order ---------- */
  const shell = (x0, x1, y0, y1, z0, z1, g, col, out) => {
    for (let x = x0; x <= x1 + 1e-6; x += g) for (let y = y0; y <= y1 + 1e-6; y += g) for (let z = z0; z <= z1 + 1e-6; z += g) {
      const e = g * .5;
      if (x - x0 < e || x1 - x < e || y - y0 < e || y1 - y < e || z - z0 < e || z1 - z < e) out.push([x, y, z, typeof col === 'function' ? col(x, y, z) : col, 1]);
    }
  };
  const plane = (x0, x1, y0, y1, z, g, col, out, test) => {
    for (let x = x0; x <= x1 + 1e-6; x += g) for (let y = y0; y <= y1 + 1e-6; y += g) {
      if (test && !test(x, y)) continue;
      out.push([x, y, z, typeof col === 'function' ? col(x, y) : col, 1]);
    }
  };
  const inRound = (x, y, w, h, r) => { const dx = Math.max(Math.abs(x) - (w / 2 - r), 0), dy = Math.max(Math.abs(y) - (h / 2 - r), 0); return dx * dx + dy * dy <= r * r; };

  const builders = {
    sphere(g) {
      const out = [], n = Math.round(4 * Math.PI * 1.95 * 1.95 / (g * g));
      for (let i = 0; i < n; i++) {
        const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), th = i * 2.399963;
        const R = 1.95;
        const c = rnd(); const col = c < .1 ? C.hot : c < .17 ? C.sun : c < .3 ? C.mute : C.bone;
        out.push([Math.cos(th) * r * R, y * R, Math.sin(th) * r * R, col, 1]);
      }
      return out;
    },
    phone(g) {
      const out = [], W = 2.05, H = 4.1, D = .34, R = .42;
      // screen first (front), then sides, then back
      plane(-W / 2, W / 2, -H / 2, H / 2, D / 2, g, (x, y) => {
        const sx = Math.abs(x) < W / 2 - .13 && Math.abs(y) < H / 2 - .13 && inRound(x, y, W - .26, H - .26, R - .1);
        if (!sx) return C.deep;
        if (y > H / 2 - .42 && Math.abs(x) < .32) return C.deep; // island
        if (y > .05 && y < .95 && Math.abs(x) < .72) { // barcode card
          const stripe = Math.floor((x + .72) / g);
          return y > .2 && y < .85 && Math.abs(x) < .6 ? ([1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1][stripe % 12] ? C.deep : C.cream) : C.cream;
        }
        if (y < -.35 && y > -.7 && Math.abs(x) < .72) return C.cream; // verdict pill
        if (y < -1.0 && y > -1.25 && Math.abs(x) < .72) return '#F2B4A2';
        if (y < -1.4 && y > -1.6 && Math.abs(x) < .55) return '#F2B4A2';
        return C.tappy;
      }, out, (x, y) => inRound(x, y, W, H, R));
      // side walls: walk the rounded perimeter
      const per = [];
      for (let x = -W / 2; x <= W / 2 + 1e-6; x += g / 2) for (let y = -H / 2; y <= H / 2 + 1e-6; y += g / 2) {
        if (inRound(x, y, W, H, R) && !inRound(x, y, W - g * 1.4, H - g * 1.4, R - g * .7)) per.push([x, y]);
      }
      const seen = new Set();
      per.forEach(([x, y]) => { const k = Math.round(x / g) + ',' + Math.round(y / g); if (seen.has(k)) return; seen.add(k);
        for (let z = -D / 2 + g; z < D / 2 - g * .5; z += g) out.push([x, y, z, C.ink, 1]); });
      plane(-W / 2, W / 2, -H / 2, H / 2, -D / 2, g, (x, y) => (x * x + (y - 1.3) ** 2 < .1 ? C.mute : C.ink), out, (x, y) => inRound(x, y, W, H, R));
      return out;
    },
    truck(g) {
      const out = [];
      const stripe = (x, y, z) => (y > .12 && y < .3 && Math.abs(z) > .7 ? C.hot : C.sun);
      shell(-2.0, .65, -.45, 1.05, -.78, .78, g, stripe, out);                        // cargo box
      shell(.8, 1.85, -.45, .6, -.72, .72, g, (x, y, z) => (x > 1.78 && y > .05 && Math.abs(z) < .6) || (y > .05 && Math.abs(z) > .66 && x > 1.2) ? C.deep : C.bone, out); // cab
      shell(-2.0, 1.85, -.62, -.5, -.6, .6, g, C.ink, out);                            // chassis
      for (const wx of [-1.5, -.75, 1.35]) for (const wz of [-.8, .8]) {             // wheels
        for (let a = -.36; a <= .36 + 1e-6; a += g) for (let b = -.36; b <= .36 + 1e-6; b += g) {
          const d = Math.hypot(a, b); if (d > .37) continue;
          out.push([wx + a, -.72 + b, wz, d < .14 ? C.mute : C.deep, 1]);
        }
      }
      for (let x = -3.2; x <= 3.2; x += g * 1.6) {                                     // road
        out.push([x, -1.12, -1.25, C.mute, .8]); out.push([x, -1.12, 1.25, C.mute, .8]);
        if (Math.floor((x + 3.2) / .5) % 2 === 0) out.push([x, -1.12, 0, C.bone, .8]);
      }
      return out;
    },
    browser(g) {
      const out = [], W = 4.7, H = 3.2;
      plane(-W / 2, W / 2, H / 2 - .3, H / 2, .05, g, (x) => (x < -W / 2 + .55 ? (Math.floor((x + W / 2) / .17) % 2 ? C.ink : C.hot) : C.bone), out); // top bar
      plane(-1.3, 1.3, H / 2 - .24, H / 2 - .08, .18, g, C.oliveL, out);                // url bar
      plane(-2.15, .1, .05, 1.0, .32, g, C.olive, out);                                 // hero block
      plane(-2.15, -.4, -.3, -.18, .22, g, C.bone, out);                                // text lines
      plane(-2.15, -.9, -.55, -.43, .22, g, C.bone, out);
      plane(-2.15, -1.25, -1.05, -.78, .38, g, C.hot, out);                             // button
      plane(.45, 2.15, -1.3, 1.0, .5, g, (x, y) => (y < -.6 ? C.cream : C.sun), out);   // photo card
      plane(-W / 2, W / 2, -H / 2, H / 2 - .32, -.05, g, C.ink, out);                   // page
      return out;
    },
    ring(g) {
      const out = [], R = 3.0, r = .28;
      const nu = Math.round(2 * Math.PI * R / g), nv = Math.max(6, Math.round(2 * Math.PI * r / g));
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const u = i / nu * Math.PI * 2, v = j / nv * Math.PI * 2;
        const col = i % 24 === 0 ? C.hot : (i % 6 === 0 ? C.sun : (j % 2 ? C.mute : C.bone));
        out.push([(R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), (R + r * Math.cos(v)) * Math.sin(u), col, 1]);
      }
      return out;
    },
    split(g) {
      const out = [], S = layoutInfo.splitGap;
      shell(-S - .8, -S + .8, -.8, .8, -.8, .8, g * 1.15, (x, y, z) => ((Math.round((x + S) / (g * 1.15)) + Math.round(y / (g * 1.15))) % 5 === 0 ? C.hot : C.bone), out);
      const n = Math.round(4 * Math.PI / (g * g * 1.1));
      for (let i = 0; i < n; i++) {
        const y = 1 - 2 * (i + .5) / n, rr = Math.sqrt(1 - y * y), th = i * 2.399963;
        out.push([S + Math.cos(th) * rr, y, Math.sin(th) * rr, i % 9 === 0 ? C.bone : C.hot, 1]);
      }
      return out;
    },
    text(g, str = 'K') {
      const out = [];
      const font = '800 300px Bricolage, Archivo, sans-serif';
      const cv = document.createElement('canvas');
      let cx = cv.getContext('2d', { willReadFrequently: true }); cx.font = font;
      const Hc = 300, Wc = Math.max(260, Math.ceil(cx.measureText(str).width * .82) + 30);
      cv.width = Wc; cv.height = Hc;
      cx = cv.getContext('2d', { willReadFrequently: true });
      cx.fillStyle = '#000'; cx.font = font; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
      cx.save(); cx.translate(Wc / 2, 0); cx.scale(.82, 1); cx.fillText(str, 0, Hc * .86); cx.restore();
      const data = cx.getImageData(0, 0, Wc, Hc).data;
      const scale = Math.min(4.0 / Hc, 5.2 / Wc), step = Math.max(1, Math.round(g / scale));
      for (let py = 0; py < Hc; py += step) for (let px = 0; px < Wc; px += step) {
        if (data[(py * Wc + px) * 4 + 3] < 128) continue;
        const x = (px - Wc / 2) * scale, y = (Hc / 2 - py) * scale;
        out.push([x, y, .18, C.hot, 1]); out.push([x, y, -.18, C.clay, 1]);
      }
      for (let py = 0; py < Hc; py += step) for (let px = 0; px < Wc; px += step) {
        if (data[(py * Wc + px) * 4 + 3] < 128) continue;
        out.push([(px - Wc / 2) * scale, (Hc / 2 - py) * scale, 0, C.ink, 1]);
      }
      return out;
    },

    /* ---------- /ai shapes ---------- */
    surface(g) {                      // a loss landscape, with gradient descent's path burned in
      const out = [], S = 3.1;
      const wells = [[1.4, -.6, 1.25, 1.2], [-1.6, 1.1, .75, .9], [-.4, -2.0, .6, .7], [2.2, 1.9, .5, .8]];
      const f = (x, z) => { let h = .07 * (x * x + z * z); for (const [a, b, d, s] of wells) h -= d * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (2 * s * s)); return h + .1 * Math.sin(x * 1.7) * Math.cos(z * 1.4); };
      const path = new Set(); let p = [-2.5, 2.3], v = [0, 0];
      for (let i = 0; i < 600; i++) {
        const e = 1e-3, gx = (f(p[0] + e, p[1]) - f(p[0] - e, p[1])) / (2 * e), gz = (f(p[0], p[1] + e) - f(p[0], p[1] - e)) / (2 * e);
        v = [.9 * v[0] - .03 * gx, .9 * v[1] - .03 * gz]; p = [p[0] + v[0], p[1] + v[1]];
        path.add(Math.round(p[0] / g) + ',' + Math.round(p[1] / g));
      }
      const low = [];
      for (let x = -S; x <= S + 1e-6; x += g) for (let z = -S; z <= S + 1e-6; z += g) {
        if (x * x + z * z > S * S) continue;
        const y = f(x, z) * 1.35, t = Math.min(1, Math.max(0, (y + 1.3) / 2.2));
        const onPath = path.has(Math.round(x / g) + ',' + Math.round(z / g));
        const col = onPath ? C.sun : t < .2 ? C.hot : t < .38 ? C.clay : t < .65 ? C.mute : C.bone;
        (onPath ? low : out).push([x, y + (onPath ? g * .6 : 0), z, col, onPath ? 1.25 : 1]);
      }
      return low.concat(out);
    },
    invoice(g) {                      // an invoice, with the extracted fields lifting off the page
      const out = [], W = 3, H = 4;
      plane(-1.35, -.3, 1.15, 1.42, .75, g, C.sun, out);
      plane(.25, 1.3, .45, .7, .95, g, C.hot, out);
      plane(.3, 1.35, -1.72, -1.38, .85, g, C.sun, out);
      for (let r = 0; r < 7; r++) { const y = .95 - r * .32; plane(-1.25, .2 + (r % 3) * .38, y, y, .08, g, r === 0 ? C.ink : C.mute, out); }
      plane(-W / 2, W / 2, -H / 2, H / 2, 0, g, (x, y) => {
        if (y > H / 2 - .5) return x < -W / 2 + .7 ? C.hot : C.ink;
        if (y < -H / 2 + .75 && x > .15) return C.ink;
        return C.bone;
      }, out);
      plane(-W / 2, W / 2, -H / 2, H / 2, -.1, g, C.deep, out);
      return out;
    },
    docs(g) {                         // a fanned stack of documents; the top one has the cited passage
      const out = [], W = 2.3, H = 3.1;
      for (let k = 4; k >= 0; k--) {
        const a = (k - 2) * .2, ox = (k - 2) * .42, oz = (k - 4) * .32, top = k === 4;
        const put = (x, y, z, col) => out.push([x * Math.cos(a) + z * Math.sin(a) + ox, y, -x * Math.sin(a) + z * Math.cos(a) + oz, col, 1]);
        for (let r = 0; r < 8; r++) { const y = 1.15 - r * .3; for (let x = -.9; x <= .2 + (r % 3) * .3 + 1e-6; x += g) put(x, y, .07, top && (r === 3 || r === 4) ? C.hot : C.mute); }
        if (top) for (let x = .55; x <= 1.0; x += g) for (let y = -1.3; y <= -1.05; y += g) put(x, y, .3, C.sun);
        for (let x = -W / 2; x <= W / 2 + 1e-6; x += g) for (let y = -H / 2; y <= H / 2 + 1e-6; y += g) put(x, y, 0, top ? C.bone : k % 2 ? C.cream : '#CFC6B4');
      }
      return out;
    },
    helix(g) {                        // a career as a double helix
      const out = [], R = 1.25, Hh = 5, turns = 2.1, tr = .17;
      const at = (s, ph) => { const a = s * turns * Math.PI * 2 + ph; return [Math.cos(a) * R, (s - .5) * Hh, Math.sin(a) * R]; };
      for (let r = 0; r <= 16; r++) {
        const s = r / 16, A = at(s, 0), B = at(s, Math.PI), n = Math.round(2 * R / g);
        for (let i = 1; i < n; i++) { const t = i / n; out.push([A[0] + (B[0] - A[0]) * t, A[1], A[2] + (B[2] - A[2]) * t, r % 4 === 0 ? C.sun : C.mute, .8]); }
      }
      const len = Math.hypot(2 * Math.PI * R * turns, Hh), n = Math.round(len / g), k = Math.max(4, Math.round(2 * Math.PI * tr / g));
      for (const [ph, col] of [[0, C.hot], [Math.PI, C.bone]]) for (let i = 0; i < n; i++) {
        const s = i / n, P = at(s, ph), Q = at(s + 1e-3, ph);
        const t = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], tl = Math.hypot(...t); t.forEach((_, j) => t[j] /= tl);
        let n1 = [t[2], 0, -t[0]]; const nl = Math.hypot(...n1) || 1; n1 = n1.map(x => x / nl);
        const n2 = [t[1] * n1[2] - t[2] * n1[1], t[2] * n1[0] - t[0] * n1[2], t[0] * n1[1] - t[1] * n1[0]];
        for (let j = 0; j < k; j++) { const a = j / k * Math.PI * 2, c = Math.cos(a) * tr, sn = Math.sin(a) * tr; out.push([P[0] + n1[0] * c + n2[0] * sn, P[1] + n1[1] * c + n2[1] * sn, P[2] + n1[2] * c + n2[2] * sn, col, 1]); }
      }
      return out;
    },
    lattice(g) {                      // a toolbox: a puzzle cube of stickers
      const out = [], L = 2.5, h = L / 2, pal = [C.hot, C.sun, C.bone, C.olive, C.clay, C.cream];
      shell(-h, h, -h, h, -h, h, g, (x, y, z) => {
        const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
        const face = ax >= ay && ax >= az ? (x > 0 ? 0 : 1) : ay >= az ? (y > 0 ? 2 : 3) : (z > 0 ? 4 : 5);
        const [u, w] = face < 2 ? [y, z] : face < 4 ? [x, z] : [x, y];
        const cell = c => Math.min(2, Math.floor((c + h) / (L / 3)));
        const edge = c => { const m = (c + h) % (L / 3); return m < g * .7 || L / 3 - m < g * .7; };
        if (edge(u) || edge(w)) return C.deep;
        return pal[(face * 7 + cell(u) * 3 + cell(w) * 5) % 6];
      }, out);
      return out;
    },

    /* ---------- /gtm shapes ---------- */
    globe(g) {                        // the world in cubes, with campaigns arcing out from India
      const out = [], R = 2, land = landData || [];
      const vec = (lat, lon, r = R) => { const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180; return [-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th)]; };
      const home = [21.17, 72.83];
      const dests = [[40.71, -74], [43.65, -79.38], [51.5, -.12], [41.88, -87.63], [34.05, -118.24], [32.78, -96.8], [49.28, -123.12], [53.48, -2.24], [25.76, -80.19], [47.6, -122.33], [45.5, -73.57], [39.74, -104.99]];
      const pal = [C.hot, C.sun, C.bone];
      const perArc = Math.floor(N * .2 / dests.length);
      dests.forEach((d, i) => {
        const a = vec(...home), b = vec(...d), dist = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        for (let k = 0; k < perArc; k++) {
          const t = k / (perArc - 1), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
          const ml = Math.hypot(...m), lift = R + Math.sin(Math.PI * t) * dist * .32;
          out.push([m[0] / ml * lift, m[1] / ml * lift, m[2] / ml * lift, pal[i % 3], .75]);
        }
      });
      const hv = vec(...home, R * 1.03); for (let k = 0; k < 6; k++) out.push([hv[0], hv[1], hv[2], C.hot, 2.6]);
      const nLand = Math.floor(N * .52), stride = Math.max(1, Math.floor(land.length / 2 / nLand));
      for (let i = 0; i < land.length; i += 2 * stride) { const p = vec(land[i], land[i + 1]); out.push([p[0], p[1], p[2], C.bone, 1.15]); }
      const nOcean = N - out.length;
      for (let i = 0; i < nOcean; i++) {
        const y = 1 - 2 * (i + .5) / nOcean, r = Math.sqrt(1 - y * y), th = i * 2.399963;
        out.push([Math.cos(th) * r * R * .975, y * R * .975, Math.sin(th) * r * R * .975, C.ink, 1.3]);
      }
      return out;
    },
    envelope(g) {                     // a cold email: an airmail envelope
      const out = [], W = 3.6, H = 2.3, D = .24, b = .2;
      plane(-W / 2, W / 2, -H / 2, H / 2, D / 2, g, (x, y) => {
        const fl = H / 2 - (1 - Math.abs(x) / (W / 2)) * H * .62;
        if (Math.abs(y - fl) < g * .75) return C.hot;
        if (x > W / 2 - .75 && y > H / 2 - .8 && x < W / 2 - .25 && y < H / 2 - .25) return C.sun;
        if (Math.abs(x) > W / 2 - b || Math.abs(y) > H / 2 - b) return [C.hot, C.bone, '#5C7FA3', C.bone][Math.floor((x + y + 10) / .22) % 4];
        return C.bone;
      }, out);
      shell(-W / 2, W / 2, -H / 2, H / 2, -D / 2, D / 2 - g * .9, g, C.ink, out);
      return out;
    },
    funnel(g) {                       // a campaign funnel, dripping booked calls
      const out = [], top = 1.8, bot = -1.5, bands = [C.bone, C.mute, C.sun, C.clay, C.hot];
      for (let i = 0; i < 9; i++) out.push([(rnd() - .5) * .2, -1.75 - i * .22, (rnd() - .5) * .2, C.hot, 1.3]);
      for (let y = top; y >= bot - 1e-6; y -= g) {
        const t = (top - y) / (top - bot), r = 2.1 + (.35 - 2.1) * Math.pow(t, .8), n = Math.max(6, Math.round(2 * Math.PI * r / g));
        const col = bands[Math.min(4, Math.floor(t * 5))];
        for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + y * 3; out.push([Math.cos(a) * r, y, Math.sin(a) * r, col, 1]); }
      }
      return out;
    },
  };
  let landData = null;

  // per-shape pose: base rotation and where it sits on screen
  const poses = {
    sphere: { rx: .3, ry: 0, spin: .12 },
    phone: { rx: .08, ry: -.42, spin: 0 },
    truck: { rx: .22, ry: -.62, spin: 0 },
    browser: { rx: .12, ry: -.38, spin: 0 },
    ring: { rx: 1.12, ry: 0, spin: .05 },
    split: { rx: .25, ry: .35, spin: 0, center: true },
    K: { rx: .05, ry: -.3, spin: 0 },
    text: { rx: .05, ry: -.3, spin: 0 },
    surface: { rx: .55, ry: -.6, spin: .07 },
    invoice: { rx: .12, ry: -.42, spin: 0 },
    docs: { rx: .18, ry: -.5, spin: 0 },
    helix: { rx: .15, ry: 0, spin: .22 },
    lattice: { rx: .55, ry: .7, spin: .14 },
    globe: { rx: .35, ry: -1.9, spin: .09 },
    envelope: { rx: .14, ry: -.45, spin: 0 },
    funnel: { rx: .3, ry: 0, spin: .18 },
  };
  const poseOf = n => poses[n] || poses[n.split(':')[0]] || poses.text;

  // each section can set data-layout (right | center | split) and data-scale
  const kinds = {};
  document.querySelectorAll('[data-shape]').forEach(s => {
    const n = s.dataset.shape;
    if (!kinds[n]) kinds[n] = { kind: s.dataset.layout || (n === 'ring' ? 'center' : n === 'split' ? 'split' : 'right'), scale: parseFloat(s.dataset.scale || '1') };
  });

  const layoutInfo = { splitGap: 3 };
  function layoutFor(name) {
    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const visW = visH * camera.aspect;
    const mob = innerWidth < 900;
    const k = kinds[name] || { kind: 'right', scale: 1 };
    if (mob) {
      const s = Math.min(.62, visW / 5.6);
      if (k.kind === 'center') return { x: 0, y: .4, s: s * 1.05 * k.scale };
      if (k.kind === 'split') return { x: 0, y: visH * .2, s: s * .8 };
      return { x: 0, y: visH * .22, s: s * k.scale };
    }
    if (k.kind === 'center') return { x: 0, y: -.2, s: 1.2 * k.scale };
    if (k.kind === 'split') return { x: 0, y: visH * .18, s: .62 };
    if (name === 'sphere') return { x: visW * .25, y: -.1, s: Math.min(.95, visW / 13.5) };
    return { x: visW * .21, y: 0, s: (name === 'truck' ? 1.05 : 1) * k.scale * Math.min(1, visW / 12) };
  }

  /* ---------- build every shape into fixed-size arrays ---------- */
  const names = [...new Set([...document.querySelectorAll('[data-shape]')].map(s => s.dataset.shape))];
  const shapes = {};
  const dust = () => { const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, R = 4 + rnd() * 5; const r = Math.sqrt(1 - u * u); return [Math.cos(th) * r * R, u * R * .7, Math.sin(th) * r * R - 5, C.mute, .2 + rnd() * .25]; };
  function build(name) {
    // start fine and coarsen until the shape uses almost every cube, so little is left as dust
    let g = .07, pts;
    for (let tries = 0; tries < 12; tries++) {
      pts = name === 'K' ? builders.text(g, 'K') : name.startsWith('text:') ? builders.text(g, name.slice(5)) : builders[name](g);
      if (pts.length <= N * 1.01) break;
      g *= Math.max(1.015, Math.sqrt(pts.length / N) * 1.01);
    }
    if (pts.length > N) pts = pts.slice(0, N);
    const real = pts.length;
    // spread the shape's points over random instance slots so transitions criss-cross
    const order = shuffle([...Array(N).keys()]);
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), scl = new Float32Array(N);
    const c = new THREE.Color();
    for (let k = 0; k < N; k++) {
      const p = k < real ? pts[k] : dust();
      const i = order[k];
      pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
      c.set(p[3]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      scl[i] = p[4] * (g / .11) ** .9;
    }
    shapes[name] = { pos, col, scl, layout: layoutFor(name), pose: poseOf(name) };
  }

  /* ---------- per-instance randomness ---------- */
  const delay = new Float32Array(N), spin = new Float32Array(N * 3), burst = new Float32Array(N * 3), phase = new Float32Array(N);
  const introPos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    delay[i] = rnd();
    phase[i] = rnd() * Math.PI * 2;
    spin.set([(rnd() - .5) * 6, (rnd() - .5) * 6, (rnd() - .5) * 6], i * 3);
    const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    burst.set([Math.cos(th) * r, u, Math.sin(th) * r], i * 3);
    const R = 14 + rnd() * 10;
    introPos.set([Math.cos(th) * r * R, u * R, Math.sin(th) * r * R], i * 3);
  }
  const disp = new Float32Array(N * 3);

  /* ---------- sizing ---------- */
  function size() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w < 900 ? 12.5 : 11;
    camera.updateProjectionMatrix();
    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    layoutInfo.splitGap = w < 900 ? 1.35 : Math.min(3.2, visH * camera.aspect * .25 / .62);
    if (names.includes('split')) build('split');
    for (const n of Object.keys(shapes)) shapes[n].layout = layoutFor(n);
  }

  /* ---------- scroll → which shape ---------- */
  const secs = [...document.querySelectorAll('[data-shape]')];
  function scrollState() {
    const h = innerHeight, c = h / 2;
    const iv = secs.map(s => {
      const r = s.getBoundingClientRect();
      let a = r.top + h * .3, b = r.bottom - h * .3;
      if (b < a) a = b = (r.top + r.bottom) / 2;
      return [a, b, s.dataset.shape];
    });
    if (c <= iv[0][1]) return [iv[0][2], iv[0][2], 0];
    for (let k = 0; k < iv.length; k++) {
      const [a, b, n] = iv[k];
      if (c >= a && c <= b) return [n, n, 0];
      if (k < iv.length - 1 && c > b && c < iv[k + 1][0]) return [n, iv[k + 1][2], (c - b) / (iv[k + 1][0] - b)];
    }
    const last = iv[iv.length - 1][2]; return [last, last, 0];
  }

  /* ---------- frame ---------- */
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qs = new THREE.Quaternion(), e = new THREE.Euler();
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), sV = new THREE.Vector3(), pos = new THREE.Vector3();
  const color = new THREE.Color();
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
  let introStart = -1, mx = 0, my = 0, visible = true, smoothT = 0, smoothKey = '';
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; });

  const poseQuat = (shape, t, out) => {
    const p = shape.pose, sway = KN.reduce ? 0 : Math.sin(t * .35) * .12;
    e.set(p.rx + my * .25, p.ry + sway + mx * .45 + (KN.reduce ? 0 : t * p.spin), 0, 'YXZ');
    return out.setFromEuler(e);
  };

  function frame(now) {
    if (!visible) return;
    const t = now / 1000;
    mx += (KN.mouse.nx - mx) * .05; my += (KN.mouse.ny - my) * .05;

    let [na, nb, T] = scrollState();
    const keyName = na + '>' + nb;
    if (keyName !== smoothKey) { smoothKey = keyName; smoothT = T; }
    smoothT += (T - smoothT) * .18;
    T = KN.reduce ? Math.round(smoothT) : smoothT;
    const A = shapes[na], B = shapes[nb];
    poseQuat(A, t, qa); poseQuat(B, t, qb);
    const LA = A.layout, LB = B.layout;

    // pointer on the z=0 plane
    let px = 1e9, py = 1e9;
    if (KN.fine && !KN.reduce) {
      ndc.set(KN.mouse.nx, -KN.mouse.ny); ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(planeZ, hit)) { px = hit.x; py = hit.y; }
    }

    const intro = introStart < 0 ? 0 : KN.reduce ? 1 : Math.min(1, (t - introStart) / 2.6);
    const idle = KN.reduce ? 0 : 1;

    for (let i = 0; i < N; i++) {
      const i3 = i * 3;
      // per-instance staggered progress
      const ti = ease(Math.min(1, Math.max(0, (T - delay[i] * .4) / .6)));
      vA.set(A.pos[i3], A.pos[i3 + 1], A.pos[i3 + 2]).multiplyScalar(LA.s).applyQuaternion(qa); vA.x += LA.x; vA.y += LA.y;
      if (B !== A || ti > 0) {
        vB.set(B.pos[i3], B.pos[i3 + 1], B.pos[i3 + 2]).multiplyScalar(LB.s).applyQuaternion(qb); vB.x += LB.x; vB.y += LB.y;
        pos.lerpVectors(vA, vB, ti);
      } else pos.copy(vA);
      // flight burst mid-transition
      const fly = Math.sin(Math.PI * ti);
      if (fly > 0) { pos.x += burst[i3] * fly * 1.7; pos.y += burst[i3 + 1] * fly * 1.7; pos.z += burst[i3 + 2] * fly * 2.2; }
      // idle breathing
      pos.y += Math.sin(t * 1.3 + phase[i]) * .018 * idle;
      // intro: fly in from far away
      if (intro < 1) {
        const k = ease(Math.min(1, Math.max(0, (intro - delay[i] * .35) / .65)));
        pos.x = introPos[i3] + (pos.x - introPos[i3]) * k;
        pos.y = introPos[i3 + 1] + (pos.y - introPos[i3 + 1]) * k;
        pos.z = introPos[i3 + 2] + (pos.z - introPos[i3 + 2]) * k;
      }
      // cursor repel
      let tx = 0, ty = 0, tz = 0;
      const dx = pos.x - px, dy = pos.y - py, d = Math.hypot(dx, dy);
      if (d < 1.25) { const f = (1 - d / 1.25) ** 2 * .95; tx = dx / (d + 1e-4) * f; ty = dy / (d + 1e-4) * f; tz = f * 1.3; }
      disp[i3] += (tx - disp[i3]) * .1; disp[i3 + 1] += (ty - disp[i3 + 1]) * .1; disp[i3 + 2] += (tz - disp[i3 + 2]) * .1;
      pos.x += disp[i3]; pos.y += disp[i3 + 1]; pos.z += disp[i3 + 2];

      q.slerpQuaternions(qa, qb, ti);
      const sp = fly + Math.hypot(disp[i3], disp[i3 + 1]) * 1.6;
      if (sp > .001) { e.set(spin[i3] * sp, spin[i3 + 1] * sp, spin[i3 + 2] * sp); q.multiply(qs.setFromEuler(e)); }
      const s = (A.scl[i] + (B.scl[i] - A.scl[i]) * ti) * (LA.s + (LB.s - LA.s) * ti) * (intro < 1 ? Math.min(1, intro * 1.6) : 1);
      sV.setScalar(Math.max(.0001, s));
      m4.compose(pos, q, sV);
      mesh.setMatrixAt(i, m4);
      color.setRGB(A.col[i3] + (B.col[i3] - A.col[i3]) * ti, A.col[i3 + 1] + (B.col[i3 + 1] - A.col[i3 + 1]) * ti, A.col[i3 + 2] + (B.col[i3 + 2] - A.col[i3 + 2]) * ti);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    renderer.render(scene, camera);
  }

  const boot = async () => {
    try { await document.fonts.load('800 300px Bricolage'); } catch (_) {}
    if (names.includes('globe')) landData = await fetch('/gtm/land.json').then(r => r.json()).catch(() => []);
    size();
    for (const n of names) if (!shapes[n]) build(n);
    addEventListener('resize', size);
    KN.onFrame(frame);
    const go = () => { introStart = performance.now() / 1000; canvas.classList.add('on'); };
    if (KN.started) go(); else document.addEventListener('kn:ready', go, { once: true });
  };
  boot();
}
main();
