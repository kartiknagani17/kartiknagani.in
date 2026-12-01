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
    K(g) {
      const out = [];
      const cv = document.createElement('canvas'), Wc = 260, Hc = 300; cv.width = Wc; cv.height = Hc;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.fillStyle = '#000'; cx.font = '800 300px Bricolage, Archivo, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
      cx.fillText('K', Wc / 2, Hc * .86);
      const data = cx.getImageData(0, 0, Wc, Hc).data;
      const scale = 4.0 / Hc, step = Math.max(1, Math.round(g / scale));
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
  };

  // per-shape pose: base rotation and where it sits on screen
  const poses = {
    sphere: { rx: .3, ry: 0, spin: .12 },
    phone: { rx: .08, ry: -.42, spin: 0 },
    truck: { rx: .22, ry: -.62, spin: 0 },
    browser: { rx: .12, ry: -.38, spin: 0 },
    ring: { rx: 1.12, ry: 0, spin: .05 },
    split: { rx: .25, ry: .35, spin: 0, center: true },
    K: { rx: .05, ry: -.3, spin: 0 },
  };

  const layoutInfo = { splitGap: 3 };
  function layoutFor(name) {
    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const visW = visH * camera.aspect;
    const mob = innerWidth < 900;
    if (mob) {
      const s = Math.min(.62, visW / 5.6);
      if (name === 'ring') return { x: 0, y: .4, s: s * 1.05 };
      if (name === 'split') return { x: 0, y: visH * .2, s: s * .8 };
      return { x: 0, y: visH * .22, s };
    }
    if (name === 'ring') return { x: 0, y: -.2, s: 1.2 };
    if (name === 'split') return { x: 0, y: visH * .18, s: .62 };
    if (name === 'sphere') return { x: visW * .25, y: -.1, s: Math.min(.95, visW / 13.5) };
    return { x: visW * .21, y: 0, s: name === 'truck' ? 1.05 : 1 };
  }

  /* ---------- build every shape into fixed-size arrays ---------- */
  const names = [...new Set([...document.querySelectorAll('[data-shape]')].map(s => s.dataset.shape))];
  const shapes = {};
  const dust = () => { const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, R = 4 + rnd() * 5; const r = Math.sqrt(1 - u * u); return [Math.cos(th) * r * R, u * R * .7, Math.sin(th) * r * R - 5, C.mute, .2 + rnd() * .25]; };
  function build(name) {
    // start fine and coarsen until the shape uses almost every cube, so little is left as dust
    let g = .07, pts;
    for (let tries = 0; tries < 12; tries++) {
      pts = builders[name](g);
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
    shapes[name] = { pos, col, scl, layout: layoutFor(name), pose: poses[name] };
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
