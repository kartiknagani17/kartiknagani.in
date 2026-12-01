// Kartik Nagani · motion system: smooth scroll, cursor, magnetic, tilt, split text,
// reveals, parallax, marquee, horizontal scroll, counters, theme morphing, page transitions.
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches && matchMedia('(hover: hover)').matches;
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

const subs = [];
const KN = window.KN = {
  y: scrollY, v: 0, reduce, fine, mouse: { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0 },
  onFrame: fn => subs.push(fn),
  scrollTo: y => smooth ? (smooth.target = clamp(y, 0, maxScroll())) : scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }),
};
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) scrollTo(0, 0);
const maxScroll = () => document.documentElement.scrollHeight - innerHeight;

/* ---------- smooth scroll (desktop wheel only) ---------- */
let smooth = null;
if (fine && !reduce) {
  root.classList.add('smooth');
  smooth = { cur: scrollY, target: scrollY, last: scrollY };
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.defaultPrevented) return;
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    smooth.target = clamp(smooth.target + d, 0, maxScroll());
  }, { passive: false });
  // keyboard, scrollbar drag, find-in-page: follow the native position
  addEventListener('scroll', () => {
    if (Math.abs(scrollY - smooth.last) > 2) { smooth.cur = smooth.target = scrollY; }
    smooth.last = scrollY;
  }, { passive: true });
}

/* ---------- anchor links ---------- */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  const el = id === '#' || id === '#top' ? document.body : document.querySelector(id);
  if (!el) return;
  e.preventDefault();
  KN.scrollTo(id === '#top' ? 0 : el.getBoundingClientRect().top + scrollY);
  history.replaceState(null, '', id === '#top' ? location.pathname : id);
});

/* ---------- split text ---------- */
function split(el) {
  let i = 0;
  const walk = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const parts = n.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.append(' '); return; }
          const w = document.createElement('span'); w.className = 'w';
          const wi = document.createElement('span'); wi.className = 'wi'; wi.style.setProperty('--i', i++);
          wi.textContent = p; w.append(wi); frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
  };
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  walk(el);
  $$('.w', el).forEach(w => w.setAttribute('aria-hidden', 'true'));
}
$$('[data-split]').forEach(split);

/* ---------- reveals ---------- */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
const armReveals = () => $$('[data-split],[data-reveal],.line-in,[data-count]').forEach(el => {
  if (el.closest('[data-hold]')) return;
  io.observe(el);
});
KN.release = scope => $$('[data-split],[data-reveal],.line-in', scope).forEach(el => el.classList.add('in'));

/* ---------- counters ---------- */
const cio = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  cio.unobserve(e.target);
  const el = e.target, to = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length;
  const t0 = performance.now(), dur = reduce ? 1 : 1800;
  const tick = now => {
    const k = clamp((now - t0) / dur, 0, 1), ez = 1 - Math.pow(1 - k, 4);
    el.textContent = (to * ez).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}), { threshold: .6 });
$$('[data-count]').forEach(el => cio.observe(el));

/* ---------- cursor ---------- */
if (fine) {
  const dot = Object.assign(document.createElement('div'), { className: 'cur-dot' });
  const ring = Object.assign(document.createElement('div'), { className: 'cur-ring' });
  const label = document.createElement('b'); ring.append(label);
  document.body.append(dot, ring);
  let rx = KN.mouse.x, ry = KN.mouse.y, seen = false;
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (!seen) { seen = true; rx = e.clientX; ry = e.clientY; root.classList.add('has-cursor'); }
    KN.mouse.x = e.clientX; KN.mouse.y = e.clientY;
    dot.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
  }, { passive: true });
  document.addEventListener('pointerleave', () => root.classList.remove('has-cursor'));
  document.addEventListener('pointerenter', () => seen && root.classList.add('has-cursor'));
  addEventListener('pointerdown', () => ring.classList.add('down'));
  addEventListener('pointerup', () => ring.classList.remove('down'));
  document.addEventListener('pointerover', e => {
    const l = e.target.closest('[data-cursor]');
    const h = e.target.closest('a,button,[data-hover]');
    ring.classList.toggle('label', !!l);
    dot.classList.toggle('hide', !!l);
    ring.classList.toggle('hover', !l && !!h);
    if (l) label.textContent = l.dataset.cursor;
  });
  KN.onFrame(() => {
    rx = lerp(rx, KN.mouse.x, .16); ry = lerp(ry, KN.mouse.y, .16);
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
  });
} else {
  addEventListener('pointermove', e => { KN.mouse.x = e.clientX; KN.mouse.y = e.clientY; }, { passive: true });
}

/* ---------- magnetic ---------- */
if (fine && !reduce) $$('[data-magnetic]').forEach(el => {
  const inner = el.querySelector('span, b') || null;
  const s = parseFloat(el.dataset.magnetic) || .35;
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    el.style.transition = 'transform .25s var(--ease)';
    el.style.transform = `translate(${x * s}px,${y * s}px)`;
    if (inner) inner.style.transform = `translate(${x * s * .5}px,${y * s * .5}px)`;
  });
  el.addEventListener('pointerleave', () => {
    el.style.transition = 'transform 1s cubic-bezier(.2,1.6,.4,1)';
    el.style.transform = '';
    if (inner) inner.style.transform = '';
  });
});

/* ---------- tilt ---------- */
if (fine && !reduce) $$('[data-tilt]').forEach(el => {
  const m = parseFloat(el.dataset.tilt) || 10;
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    el.style.transition = 'transform .15s linear';
    el.style.transform = `perspective(1000px) rotateX(${(.5 - py) * m}deg) rotateY(${(px - .5) * m}deg) translateZ(0)`;
    el.style.setProperty('--gx', px * 100 + '%'); el.style.setProperty('--gy', py * 100 + '%');
  });
  el.addEventListener('pointerleave', () => { el.style.transition = ''; el.style.transform = ''; });
});

/* ---------- theme morphing ---------- */
const themed = $$('[data-theme-section]');
const setTheme = () => {
  const mid = innerHeight * .5;
  let t = null;
  for (const s of themed) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { t = s.dataset.themeSection; break; } }
  if (t && document.body.dataset.theme !== t) {
    document.body.dataset.theme = t;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--bg').trim() || meta.content;
  }
};

/* ---------- nav: hide on scroll down, current section ---------- */
const nav = document.querySelector('.nav');
const navLinks = $$('.nav ul a[href^="#"]').map(a => [a, document.querySelector(a.getAttribute('href'))]).filter(p => p[1]);
let lastY = scrollY, navAcc = 0;

/* ---------- parallax, marquee, hscroll, progress ---------- */
const para = $$('[data-speed]');
const marquees = $$('.marquee-track').map(t => {
  t.innerHTML += t.innerHTML; // duplicate for loop
  return { t, x: 0, dir: parseFloat(t.dataset.dir || -1) };
});
const hs = $$('[data-hscroll]').map(sec => ({ sec, track: sec.querySelector('.h-track') }));
const sizeH = () => hs.forEach(h => {
  if (innerWidth < 900 || reduce) { h.sec.style.height = ''; h.track.style.transform = ''; h.on = false; return; }
  h.on = true;
  h.dist = h.track.scrollWidth - innerWidth;
  h.sec.style.height = (h.dist + innerHeight) + 'px';
});
const progress = document.querySelector('.progress');

/* ---------- main loop ---------- */
let prevT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(64, now - prevT) / 16.67; prevT = now;
  if (smooth) {
    const prev = smooth.cur;
    smooth.cur = lerp(smooth.cur, smooth.target, 1 - Math.pow(1 - .1, dt));
    if (Math.abs(smooth.target - smooth.cur) < .3) smooth.cur = smooth.target;
    if (Math.round(smooth.cur) !== Math.round(prev) || Math.abs(scrollY - smooth.cur) > 1) {
      scrollTo(0, smooth.cur); smooth.last = scrollY;
    }
  }
  const y = scrollY;
  KN.v = lerp(KN.v, y - KN.y, .2); KN.y = y;
  KN.mouse.nx = KN.mouse.x / innerWidth * 2 - 1; KN.mouse.ny = KN.mouse.y / innerHeight * 2 - 1;

  if (progress) progress.style.transform = `scaleX(${maxScroll() > 0 ? y / maxScroll() : 0})`;

  if (nav) {
    const d = y - lastY; lastY = y;
    navAcc = d > 0 ? Math.max(0, navAcc) + d : Math.min(0, navAcc) + d;
    if (y < 120 || navAcc < -40) nav.classList.remove('hide');
    else if (navAcc > 80) nav.classList.add('hide');
    let cur = null;
    for (const [a, s] of navLinks) { const r = s.getBoundingClientRect(); if (r.top < innerHeight * .45 && r.bottom > innerHeight * .45) cur = a; }
    navLinks.forEach(([a]) => a.classList.toggle('cur', a === cur));
  }
  if (themed.length) setTheme();

  if (!reduce) {
    for (const el of para) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) continue;
      const c = (r.top + r.height / 2 - innerHeight / 2);
      el.style.transform = `translate3d(0,${(-c * parseFloat(el.dataset.speed)).toFixed(1)}px,0)`;
    }
    for (const m of marquees) {
      const w = m.t.scrollWidth / 2;
      m.x += (1.1 + Math.min(Math.abs(KN.v) * .35, 22)) * m.dir * (KN.v < -0.5 ? -1 : 1) * dt;
      if (m.x <= -w) m.x += w; if (m.x > 0) m.x -= w;
      const sk = clamp(KN.v * -.25, -12, 12);
      m.t.style.transform = `translate3d(${m.x}px,0,0) skewX(${sk.toFixed(2)}deg)`;
    }
  }
  for (const h of hs) {
    if (!h.on) continue;
    const r = h.sec.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - innerHeight), 0, 1);
    h.track.style.transform = `translate3d(${-p * h.dist}px,0,0)`;
    h.sec.style.setProperty('--hp', p.toFixed(4));
  }
  for (const fn of subs) fn(now, dt);
}

/* ---------- page transitions ---------- */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  if (a.target === '_blank' || a.hasAttribute('download')) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || /\.(pdf|json|png|jpg)$/i.test(url.pathname)) return;
  if (url.pathname === location.pathname && url.hash) return;
  if (reduce) return;
  e.preventDefault();
  root.classList.remove('ready'); root.classList.add('leaving');
  setTimeout(() => { location.href = url.href; }, 820);
});
addEventListener('pageshow', e => { if (e.persisted) { root.classList.remove('leaving'); root.classList.add('ready'); } });

/* ---------- boot ---------- */
function start() {
  sizeH(); addEventListener('resize', sizeH);
  new ResizeObserver(sizeH).observe(document.body);
  requestAnimationFrame(frame);
  armReveals();
  root.classList.add('ready');
  KN.started = true;
  document.dispatchEvent(new Event('kn:ready'));
}

const loader = document.querySelector('.loader');
let firstVisit = true;
try { firstVisit = !sessionStorage.getItem('kn-seen'); sessionStorage.setItem('kn-seen', '1'); } catch (_) {}
if (loader && firstVisit && !reduce) {
  const num = loader.querySelector('.loader-num'), bar = loader.querySelector('.loader-bar i');
  root.classList.add('ready'); // drop the curtain, the loader is on top
  const t0 = performance.now(), dur = 1900;
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  const tick = now => {
    const k = clamp((now - t0) / dur, 0, 1), ez = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    num.textContent = String(Math.round(ez * 100)).padStart(3, '0');
    bar.style.transform = `scaleX(${ez})`;
    if (k < 1) requestAnimationFrame(tick);
    else fontsReady.then(() => { loader.classList.add('done'); setTimeout(start, 350); setTimeout(() => loader.remove(), 1300); });
  };
  requestAnimationFrame(tick);
} else {
  if (loader) loader.remove();
  start();
}
