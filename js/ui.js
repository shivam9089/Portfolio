// UI layer: everything that works without WebGL. The 3D scene is loaded
// dynamically so the page still works if Three.js or WebGL is unavailable.

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

// Shared state read by the WebGL scene every frame.
const state = {
  scene: 0,                 // float: section index + transition progress
  velocity: 0,              // smoothed scroll velocity (px/frame)
  pointer: { x: 0, y: 0 },  // normalized -1..1
  client: { x: innerWidth / 2, y: innerHeight / 2 },
  reduceMotion,
  paused: false,           // true while the mobile menu covers the page
  onOrbHover: () => {},
};

/* ---------------- Split hero letters ---------------- */
let charIndex = 0;
$$('.split').forEach(el => {
  const text = el.textContent;
  el.textContent = '';
  for (const ch of text) {
    const s = document.createElement('span');
    s.className = 'char';
    s.textContent = ch;
    s.style.setProperty('--i', charIndex++);
    el.appendChild(s);
  }
});

/* ---------------- Scene (lazy) + preloader ---------------- */
const scenePromise = import('./scene.js')
  .then(m => m.initScene($('#webgl'), state))
  .then(ok => { if (!ok) document.documentElement.classList.add('no-webgl'); })
  .catch(err => { console.warn('3D scene unavailable:', err); document.documentElement.classList.add('no-webgl'); });

(function preloader() {
  const num = $('#loader-num');
  const bar = $('.loader-bar');
  let shown = 0, target = 0, done = false;
  const minTime = reduceMotion ? 0 : 1300;
  const start = performance.now();
  const timeout = new Promise(r => setTimeout(r, 5000));
  Promise.race([Promise.all([scenePromise, document.fonts?.ready]), timeout]).then(() => { done = true; });

  function tick(now) {
    const t = clamp((now - start) / minTime, 0, 1);
    target = Math.min(t * 100, done ? 100 : 88);
    shown = lerp(shown, target, .12);
    if (target === 100 && shown > 99.4) shown = 100;
    num.textContent = Math.round(shown);
    bar.style.setProperty('--p', shown / 100);
    if (shown < 100) requestAnimationFrame(tick);
    else setTimeout(() => document.body.classList.add('loaded'), 150);
  }
  requestAnimationFrame(tick);
})();

/* ---------------- Rotating role with scramble ---------------- */
(function roles() {
  const el = $('#role');
  const list = ['full-stack engineer', 'react + typescript', 'node.js + mongodb', 'ai workflow builder', 'open-source contributor'];
  const glyphs = '!<>-_\\/[]{}—=+*^?#01';
  let i = 0;
  function scrambleTo(next) {
    const from = el.textContent;
    const len = Math.max(from.length, next.length);
    const queue = [];
    for (let k = 0; k < len; k++) {
      const s = Math.floor(Math.random() * 14), e = s + Math.floor(Math.random() * 14) + 4;
      queue.push({ from: from[k] || '', to: next[k] || '', s, e });
    }
    let frame = 0;
    (function step() {
      let out = '', complete = 0;
      for (const q of queue) {
        if (frame >= q.e) { complete++; out += q.to; }
        else if (frame >= q.s) out += `<span style="color:var(--acc-2)">${glyphs[Math.floor(Math.random() * glyphs.length)]}</span>`;
        else out += q.from;
      }
      el.innerHTML = out;
      frame++;
      if (complete < queue.length) requestAnimationFrame(step);
    })();
  }
  if (!reduceMotion) setInterval(() => { i = (i + 1) % list.length; scrambleTo(list[i]); }, 3000);
})();

/* ---------------- Header link scramble on hover ---------------- */
$$('.link-scramble').forEach(a => {
  const original = a.textContent;
  a.addEventListener('mouseenter', () => {
    let f = 0;
    const id = setInterval(() => {
      a.textContent = original.split('').map((c, k) => (k < f / 2 ? c : String.fromCharCode(65 + Math.floor(Math.random() * 26)))).join('');
      if (++f > original.length * 2) { clearInterval(id); a.textContent = original; }
    }, 28);
  });
});

/* ---------------- About: scroll-scrubbed words ---------------- */
const scrub = $('.scrub');
let scrubWords = [];
if (scrub) {
  const highlight = /^(full-stack|React|Node\.js|effective\.|children,|end|release\.)$/;
  const words = scrub.textContent.trim().split(/\s+/);
  scrub.innerHTML = words.map(w => `<span class="w${highlight.test(w) ? ' hl' : ''}">${w}</span>`).join(' ');
  scrubWords = $$('.w', scrub);
}

/* ---------------- Reveal on view ---------------- */
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); revealObserver.unobserve(e.target); }
  });
}, { threshold: .15, rootMargin: '0px 0px -8% 0px' });
$$('[data-reveal]').forEach((el, i) => {
  // stagger siblings
  const sib = [...el.parentElement.children].filter(c => c.hasAttribute('data-reveal'));
  el.style.setProperty('--d', `${sib.indexOf(el) * 0.09}s`);
  revealObserver.observe(el);
});

/* ---------------- Counters ---------------- */
const countObserver = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    countObserver.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, dur = reduceMotion ? 1 : 1800, t0 = performance.now();
    (function step(now) {
      const t = clamp((now - t0) / dur, 0, 1);
      const v = Math.round(end * (1 - Math.pow(1 - t, 4)));
      el.textContent = v.toLocaleString('en-IN');
      if (t < 1) requestAnimationFrame(step);
    })(t0);
  });
}, { threshold: .6 });
$$('[data-count]').forEach(el => countObserver.observe(el));

/* ---------------- Custom cursor ---------------- */
const cursor = $('.cursor');
const ring = $('.cursor-ring');
const dot = $('.cursor-dot');
const label = $('.cursor-label');
let ringX = innerWidth / 2, ringY = innerHeight / 2;
let cursorMode = '';

addEventListener('pointermove', e => {
  state.client.x = e.clientX; state.client.y = e.clientY;
  state.pointer.x = (e.clientX / innerWidth) * 2 - 1;
  state.pointer.y = -(e.clientY / innerHeight) * 2 + 1;
}, { passive: true });

if (finePointer) {
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('[data-cursor], a, button, [data-tilt], .sphere-wrap');
    cursor.classList.remove('is-hover', 'is-label');
    if (!t) return;
    if (t.dataset.cursor) { cursor.classList.add('is-label'); label.textContent = t.dataset.cursor; }
    else cursor.classList.add('is-hover');
  });
  state.onOrbHover = on => {
    if (on === (cursorMode === 'orb')) return;
    cursorMode = on ? 'orb' : '';
    cursor.classList.toggle('is-orb', on);
  };
}

/* ---------------- Magnetic elements ---------------- */
if (finePointer && !reduceMotion) {
  $$('[data-magnetic]').forEach(el => {
    const strength = el.classList.contains('btn') ? .35 : .5;
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
      el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
      el.style.transition = 'transform .15s linear';
    });
    el.addEventListener('pointerleave', () => {
      el.style.transform = '';
      el.style.transition = 'transform .8s cubic-bezier(.16,1,.3,1)';
    });
  });
}

/* ---------------- 3D tilt cards ---------------- */
if (finePointer && !reduceMotion) {
  $$('[data-tilt]').forEach(el => {
    const max = el.classList.contains('portrait') ? 12 : 6;
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.classList.add('is-tilting');
      el.style.setProperty('--ry', `${(px - .5) * max * 2}deg`);
      el.style.setProperty('--rx', `${(.5 - py) * max * 2}deg`);
      el.style.setProperty('--mx', `${px * 100}%`);
      el.style.setProperty('--my', `${py * 100}%`);
    });
    el.addEventListener('pointerleave', () => {
      el.classList.remove('is-tilting');
      el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
    });
  });
}

/* ---------------- Skills sphere ---------------- */
(function skillSphere() {
  const root = $('#sphere');
  const wrap = $('.sphere-wrap');
  if (!root) return;
  const groups = {
    lang: ['C', 'C++', 'Core Java', 'JavaScript', 'TypeScript', 'Python', 'Dart'],
    fe: ['HTML', 'CSS', 'ReactJS', 'Redux', 'Context API', 'TanStack Query', 'Tailwind', 'Flutter', 'Responsive Design', 'Web Accessibility'],
    be: ['Node.js', 'Express.js', 'REST APIs', 'JWT Auth', 'OAuth', 'Socket.IO', 'BullMQ', 'Zod', 'Redis', 'MongoDB', 'PostgreSQL', 'SQL'],
    ai: ['LLMs', 'AI agents', 'Agentic AI', 'LangGraph', 'RAG', 'Vector embeddings', 'pgvector', 'LLM evals', 'MCP', 'Claude Code', 'Workflow automation'],
    tools: ['GraphQL', 'FastAPI', 'Docker', 'Playwright', 'Vitest', 'GitHub Actions', 'Jest', 'React Testing Library', 'Jira', 'Jenkins', 'Git', 'Chrome DevTools', 'Mixpanel', 'NPM', 'OOP'],
  };
  // interleave categories so colors spread over the sphere
  const items = Object.entries(groups)
    .flatMap(([cat, arr]) => arr.map((t, i) => ({ cat, t, k: (i + .5) / arr.length })))
    .sort((a, b) => a.k - b.k);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const pts = items.map((it, i) => {
    const y = 1 - (i / (items.length - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const phi = i * golden;
    const li = document.createElement('li');
    li.textContent = it.t;
    li.dataset.cat = it.cat;
    root.appendChild(li);
    return { x: Math.cos(phi) * r, y, z: Math.sin(phi) * r, el: li };
  });

  let vx = .0016, vy = .0032;   // angular velocity (rad/frame)
  let dragging = false, lastX = 0, lastY = 0, visible = false, radius = 0;
  const measure = () => { radius = wrap.clientWidth * .4; };
  measure(); addEventListener('resize', measure);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(wrap);

  wrap.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; wrap.setPointerCapture(e.pointerId); });
  wrap.addEventListener('pointermove', e => {
    if (!dragging) return;
    vy = (e.clientX - lastX) * .004; vx = -(e.clientY - lastY) * .004;
    lastX = e.clientX; lastY = e.clientY;
  });
  const end = () => { dragging = false; };
  wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);

  $$('.legend button').forEach(b => b.addEventListener('click', () => {
    $$('.legend button').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
    const cat = b.dataset.cat;
    root.classList.toggle('filtered', cat !== 'all');
    pts.forEach(p => p.el.classList.toggle('match', p.el.dataset.cat === cat));
    vy += .03; // a little spin for feedback
  }));

  function frame() {
    if (visible) {
      if (!dragging) {
        // ease back toward a gentle idle spin
        vx = lerp(vx, reduceMotion ? 0 : .0012, .02);
        vy = lerp(vy, reduceMotion ? 0 : .0028, .02);
      }
      const cx = Math.cos(vx), sx = Math.sin(vx), cy = Math.cos(vy), sy = Math.sin(vy);
      for (const p of pts) {
        // rotate around Y then X
        let x = p.x * cy + p.z * sy, z = -p.x * sy + p.z * cy, y = p.y;
        const y2 = y * cx - z * sx; z = y * sx + z * cx; y = y2;
        p.x = x; p.y = y; p.z = z;
        const depth = (z + 1) / 2; // 0 back .. 1 front
        const s = .55 + depth * .65;
        p.el.style.transform = `translate3d(${x * radius}px, ${y * radius}px, 0) scale(${s})`;
        p.el.style.opacity = (.18 + depth * .82).toFixed(3);
        p.el.style.zIndex = Math.round(depth * 100);
      }
    }
    requestAnimationFrame(frame);
  }
  frame();
})();

/* ---------------- Scroll-driven bits ---------------- */
const header = $('.header');
const progress = $('.progress');
const timeline = $('.timeline');
const marquee = $('.marquee');
const scenes = $$('[data-scene]');
const sideLinks = $$('.side-nav a');
let lastY = scrollY, lastDir = 0;

function computeScene() {
  const mid = innerHeight * .5;
  let idx = 0, f = 0;
  for (let i = 0; i < scenes.length; i++) {
    const r = scenes[i].getBoundingClientRect();
    if (r.top <= mid) {
      idx = i;
      const next = scenes[i + 1];
      if (next) {
        const span = next.getBoundingClientRect().top - r.top;
        f = clamp((mid - r.top) / span, 0, 1);
      } else f = 0;
    }
  }
  // hold each pose through most of its section; morph near the boundary
  state.scene = idx + smooth(.5, 1, f);
  return idx;
}

function onFrame() {
  // the page is frozen under the open menu: keep header, progress and scene as they were
  if (state.paused) { requestAnimationFrame(onFrame); return; }
  const y = scrollY;
  const dy = y - lastY;
  lastY = y;
  state.velocity = lerp(state.velocity, dy, .12);

  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.setProperty('--p', max > 0 ? y / max : 0);

  header.classList.toggle('is-scrolled', y > 40);
  if (Math.abs(dy) > 4) lastDir = Math.sign(dy);
  header.classList.toggle('is-hidden', lastDir > 0 && y > innerHeight * .8 && !document.body.classList.contains('menu-open'));

  const active = Math.round(computeScene());
  sideLinks.forEach((a, i) => a.classList.toggle('active', i === active));

  if (scrubWords.length) {
    const r = scrub.getBoundingClientRect();
    const p = clamp((innerHeight * .85 - r.top) / (r.height + innerHeight * .35), 0, 1);
    const n = Math.round(p * scrubWords.length * 1.05);
    scrubWords.forEach((w, i) => w.classList.toggle('on', i < n));
  }

  if (timeline) {
    const r = timeline.getBoundingClientRect();
    timeline.style.setProperty('--p', clamp((innerHeight * .6 - r.top) / r.height, 0, 1));
  }

  if (marquee && !reduceMotion) marquee.style.setProperty('--skew', `${clamp(state.velocity * .15, -6, 6)}deg`);

  // cursor follow
  if (finePointer) {
    ringX = lerp(ringX, state.client.x, .18);
    ringY = lerp(ringY, state.client.y, .18);
    dot.style.transform = `translate3d(${state.client.x}px, ${state.client.y}px, 0)`;
    ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
  }
  requestAnimationFrame(onFrame);
}
requestAnimationFrame(onFrame);

/* ---------------- Mobile menu ---------------- */
const menuBtn = $('.menu-btn');
const overlay = $('#overlay-nav');
let lockedY = 0;
function setMenu(open) {
  const isOpen = document.body.classList.contains('menu-open');
  if (open === isOpen) return;
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  overlay.classList.toggle('is-open', open);
  if (open) {
    // freeze the page where it is (body becomes position: fixed, offset by the scroll)
    lockedY = scrollY;
    document.body.style.top = `-${lockedY}px`;
    document.body.classList.add('menu-open');
  } else {
    document.body.classList.remove('menu-open');
    document.body.style.top = '';
    document.documentElement.style.scrollBehavior = 'auto';
    scrollTo(0, lockedY);
    document.documentElement.style.scrollBehavior = '';
  }
  state.paused = open; // the 3D scene stops rendering behind the menu
  lastY = scrollY;
}
menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
$$('a', overlay).forEach(a => a.addEventListener('click', e => {
  // close first (restores the page position), then scroll to the section
  e.preventDefault();
  setMenu(false);
  const target = document.querySelector(a.getAttribute('href'));
  if (target) requestAnimationFrame(() => target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }));
}));
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

/* ---------------- Clock (IST) ---------------- */
const clock = $('#clock');
const tickClock = () => {
  clock.textContent = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
};
tickClock(); setInterval(tickClock, 15000);

/* ---------------- Copy email ---------------- */
$$('[data-copy]').forEach(btn => btn.addEventListener('click', async () => {
  const hint = $('.copy-hint', btn);
  try {
    await navigator.clipboard.writeText(btn.dataset.copy);
    hint.textContent = 'copied to clipboard ✓';
  } catch {
    location.href = `mailto:${btn.dataset.copy}`;
    return;
  }
  btn.classList.add('is-copied');
  setTimeout(() => { btn.classList.remove('is-copied'); hint.textContent = 'click to copy'; }, 2200);
}));

/* ---------------- Case studies: screen switchers ---------------- */
$$('.device').forEach(device => {
  const screen = $('.device-screen', device);
  const tabs = $$('.device-tabs button', device);
  const path = $('.device-path', device);
  const caption = $('.device-caption', device);
  let auto = !reduceMotion, i = 0, visible = false;
  function show(btn) {
    const name = btn.dataset.screen;
    tabs.forEach(t => { t.classList.toggle('active', t === btn); t.setAttribute('aria-pressed', t === btn); });
    $$('img', screen).forEach(img => img.classList.toggle('active', img.dataset.screen === name));
    if (path) path.textContent = name;
    if (caption) caption.textContent = btn.dataset.caption;
    screen.classList.remove('is-loading'); void screen.offsetWidth; screen.classList.add('is-loading');
  }
  tabs.forEach((t, k) => t.addEventListener('click', () => { auto = false; i = k; show(t); }));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(screen);
  setInterval(() => { if (auto && visible) { i = (i + 1) % tabs.length; show(tabs[i]); } }, 4200);
});

/* ---------------- Case studies: architecture hover ---------------- */
$$('.arch').forEach(arch => {
  const info = $('.arch-info', arch);
  const svg = $('.arch-svg', arch);
  if (!info || !svg) return;
  const initial = info.textContent;
  const nodes = $$('.node[data-info]', svg);
  const set = n => { nodes.forEach(x => x.classList.toggle('on', x === n)); info.textContent = n ? n.dataset.info : initial; };
  nodes.forEach(n => {
    n.addEventListener('pointerenter', () => set(n));
    n.addEventListener('focus', () => set(n));
    n.addEventListener('click', () => set(n));
  });
  svg.addEventListener('pointerleave', () => set(null));
});
