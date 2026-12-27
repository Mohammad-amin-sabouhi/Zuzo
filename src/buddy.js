
(() => {
const N = 60, TAU = Math.PI * 2, NS = 'http://www.w3.org/2000/svg';
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now() / 1000;

/* ---------- Eye shapes: every shape has N points, so any two can morph ---------- */
function poly(v) {
  const len = v.map((p, i) => Math.hypot(v[(i+1) % v.length][0] - p[0], v[(i+1) % v.length][1] - p[1]));
  const total = len.reduce((a, b) => a + b);
  return Array.from({ length: N }, (_, i) => {
    let s = i / N * total, j = 0;
    while (s > len[j]) s -= len[j++];
    const p = v[j], q = v[(j+1) % v.length], k = len[j] ? s / len[j] : 0;
    return [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
  });
}
// capsule, optionally bent: bend > 0 gives ^, bend < 0 gives ‿
function pill(w, h, bend = 0) {
  const r = Math.min(w, h) / 2, a = w/2 - r, b = h/2 - r, v = [[0, -h/2]];
  [[a,-b,-.25], [a,b,0], [-a,b,.25], [-a,-b,.5]].forEach(([cx, cy, from], c) => {
    for (let i = 0; i <= 10; i++) {
      const t = (from + i / 40) * TAU;
      v.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
    }
  });
  return poly(v).map(([x, y]) => [x, y + bend * ((2*x/w) ** 2 - .5)]);
}
const heart = Array.from({ length: N }, (_, i) => {
  const t = i / N * TAU;
  return [25.6 * Math.sin(t) ** 3,
          -1.6 * (13*Math.cos(t) - 5*Math.cos(2*t) - 2*Math.cos(3*t) - Math.cos(4*t))];
});
const star = poly(Array.from({ length: 10 }, (_, i) => {
  const a = i * Math.PI / 5, r = i % 2 ? 14 : 32;
  return [r * Math.sin(a), -r * Math.cos(a)];
}));
const cross = poly([[-7,-24],[7,-24],[7,-7],[24,-7],[24,7],[7,7],[7,24],[-7,24],[-7,7],[-24,7],[-24,-7],[-7,-7]]
  .map(([x, y]) => [(x - y) * .707, (x + y) * .707]));
const lid = (side, slope) => pill(30, 54).map(([x, y]) => [x, Math.max(y, -4 + side * slope * x)]);
const both = s => [s, s];

const SHAPES = {                       // [left eye, right eye]
  idle:    both(pill(27, 56)),
  happy:   both(pill(42, 15, 22)),
  wink:    [pill(27, 56), pill(40, 13, 18)],
  love:    both(heart),
  excited: both(star),
  wow:     both(pill(42, 52)),
  think:   [pill(26, 30), pill(27, 52)],
  angry:   [lid(1, .8),  lid(-1, .8)],
  sad:     [lid(-1, .7), lid(1, .7)],
  sleep:   both(pill(38, 9, -10)),
  dizzy:   both(cross),
};
// particles per mood: [symbol, color (null = body color), seconds between]
const FX = {
  love: ['♥', null, .28], excited: ['✦', '#ffc53d', .18], dizzy: ['✦', '#ffc53d', .14],
  sleep: ['z', 'currentColor', .8], think: ['•', 'currentColor', .35], sad: ['●', '#62bfff', .8],
};
const REST = { yaw: .437, pitch: .437 };   // the pose in your reference image

class AgentBuddy extends HTMLElement {
  static observedAttributes = ['color', 'mood'];

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `
      <style>
        :host { display:inline-block; width:320px; max-width:90vw; aspect-ratio:1; cursor:pointer; touch-action:none; user-select:none }
        svg { width:100%; height:100%; overflow:visible }
      </style>
      <svg viewBox="-150 -160 300 300">
        <clipPath id="c"><circle r="100"/></clipPath>
        <g id="all"><circle id="body" r="100"/><g clip-path="url(#c)"><path/><path/></g></g>
        <g id="fx" text-anchor="middle" font-weight="700"></g>
      </svg>`;
    const $ = s => this.shadowRoot.querySelector(s);
    this.all = $('#all'); this.body = $('#body'); this.fx = $('#fx');
    this.eyes = [...this.shadowRoot.querySelectorAll('path')];
    this.cur = SHAPES.idle.map(s => s.map(p => [...p]));
    Object.assign(this, { yaw: REST.yaw, pitch: REST.pitch, vYaw: 0, vPitch: 0, jump: 0, vJump: 0,
      aim: { ...REST }, parts: [], clicks: [], spinAt: -9, flashUntil: 0, petUntil: 0,
      blinkAt: 2, flashBlink: -9, emitAt: 0, glanceAt: 0 });
    this.addEventListener('pointerdown', () => this.poke());
    this.onGaze = this.onGaze.bind(this);
    this.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.poke(); } });
    this.onMove = this.onMove.bind(this);
    this.tick = this.tick.bind(this);
  }
  connectedCallback() {
    this.lastMove = this.last = now();
    addEventListener('pointermove', this.onMove);
    addEventListener('zz-gaze', this.onGaze);
    window.__zzBuddies = window.__zzBuddies || new Set(); window.__zzBuddies.add(this);
    this.paint();
    this.raf = requestAnimationFrame(this.tick);
  }
  disconnectedCallback() {
    removeEventListener('pointermove', this.onMove);
    removeEventListener('zz-gaze', this.onGaze);
    if (window.__zzBuddies) window.__zzBuddies.delete(this);
    cancelAnimationFrame(this.raf);
  }
  attributeChangedCallback() { this.paint(); }
  /* Gaze from the real desktop cursor (works even when the mouse is outside the window). */
  onGaze(e) { const d = e.detail; if (d) this.externalMove(d.x, d.y); }
  externalMove(cx, cy) {
    const r = this.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const t = now();
    const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height * .53);
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    this.lastMove = t;
    this.aim = { yaw: clamp(Math.atan2(dx, r.width), -.75, .75), pitch: clamp(Math.atan2(-dy, r.width), -.65, .65) };
  }

  paint() {
    const c = this.getAttribute('color') || '#f5f2ef';
    this.body.setAttribute('fill', c);
    const n = parseInt(c.slice(1), 16);
    const light = .299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255);
    this.eyes.forEach(e => e.setAttribute('fill', light < 70 ? '#f5f2ef' : '#171514'));
  }
  /* Public API */
  flash(mood, ms = 1400) { this.flashMood = mood; this.flashUntil = now() + ms / 1000; }
  poke() {
    const t = now();
    this.lastMove = t;
    this.clicks = [...this.clicks.filter(c => t - c < 2), t];
    if (this.clicks.length >= 4) { this.clicks = []; return this.flash('dizzy', 2800); }
    this.spinAt = t; this.vJump = -420; this.flashBlink = t;
    this.flash(['happy', 'excited', 'love', 'wink'][Math.random() * 4 | 0]);
  }
  onMove(e) {
    const t = now(), r = this.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .53);
    if (t - this.lastMove > 20 && (this.getAttribute('mood') || 'idle') === 'idle') this.flash('wow', 900);
    this.lastMove = t;
    this.aim = { yaw: clamp(Math.atan2(dx, r.width), -.75, .75), pitch: clamp(Math.atan2(-dy, r.width), -.65, .65) };
    if (Math.hypot(dx, dy) < r.width / 3) this.petUntil = t + .5;
  }

  tick() {
    const t = now(), dt = Math.min(t - this.last, .033); this.last = t;
    const base = this.getAttribute('mood') || 'idle', idle = t - this.lastMove;
    const mood = t < this.flashUntil ? this.flashMood
      : base !== 'idle' ? base
      : idle > 20 ? 'sleep' : t < this.petUntil ? 'happy' : 'idle';

    // gaze target
    let { yaw, pitch } = this.aim;
    if (false && idle > 4) {
      if (t > this.glanceAt) {
        this.glanceAt = t + 1.5 + Math.random() * 2;
        this.glance = Math.random() < .4 ? REST : { yaw: Math.random() - .5, pitch: Math.random() * .7 - .3 };
      }
      ({ yaw, pitch } = this.glance);
    }
    if (mood === 'think') { yaw = .4 + .2 * Math.sin(t * 1.6); pitch = .5; }
    if (mood === 'sleep') { yaw = .1; pitch = -.25; }
    if (mood === 'sad')   { pitch = -.3; }
    if (mood === 'dizzy') { yaw = .4 * Math.cos(t * 9); pitch = .4 * Math.sin(t * 9); }

    // springs
    this.vYaw += (yaw - this.yaw) * 150 * dt;  this.vYaw *= Math.exp(-16 * dt);  this.yaw += this.vYaw * dt;
    this.vPitch += (pitch - this.pitch) * 150 * dt; this.vPitch *= Math.exp(-16 * dt); this.pitch += this.vPitch * dt;
    this.vJump += -this.jump * 220 * dt; this.vJump *= Math.exp(-7 * dt); this.jump += this.vJump * dt;

    const stretch = clamp(Math.abs(this.vJump) * .00035, 0, .14) + Math.sin(t * (mood === 'sleep' ? 1.3 : 2.4)) * .012;
    const shake = mood === 'angry' ? Math.sin(t * 50) * 2.5 : 0;
    this.all.setAttribute('transform', `translate(${this.yaw * 14 + shake} ${-this.pitch * 12 + this.jump}) ` +
      `translate(0 100) scale(${1 - stretch * .7} ${1 + stretch}) translate(0 -100)`);

    // blink
    let blink = 1;
    const bStart = (t - this.flashBlink < .18) ? this.flashBlink : this.blinkAt;
    if ((t - this.flashBlink < .18 || ['idle', 'think', 'angry', 'sad', 'wow'].includes(mood)) && t > bStart) {
      const k = (t - bStart) / .16;
      if (k >= 1) this.blinkAt = t + 1.5 + Math.random() * 4;
      else blink = Math.max(.08, Math.abs(1 - 2 * k));
    }

    // project the eyes onto a 3D sphere
    const k = clamp((t - this.spinAt) / .9, 0, 1);
    const spin = TAU * (k < .5 ? 4 * k**3 : 1 - (2 - 2*k)**3 / 2);
    const a = this.yaw + spin, p = this.pitch, roll = -1.78 * this.yaw * this.pitch;
    const rot = ([x, y, z]) => {
      [x, y] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll)];
      [y, z] = [y * Math.cos(p) - z * Math.sin(p), y * Math.sin(p) + z * Math.cos(p)];
      return [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
    };
    const morph = 1 - Math.exp(-18 * dt);
    this.eyes.forEach((el, i) => {
      const lon = i ? .31 : -.31;
      const c = rot([Math.sin(lon), 0, Math.cos(lon)]);
      const u = rot([Math.cos(lon), 0, -Math.sin(lon)]);
      const v = rot([0, 1, 0]);
      const d = this.cur[i].map((pt, n) => {
        pt[0] = lerp(pt[0], SHAPES[mood][i][n][0], morph);
        pt[1] = lerp(pt[1], SHAPES[mood][i][n][1], morph);
        return pt[0].toFixed(2) + ',' + pt[1].toFixed(2);
      });
      el.setAttribute('d', 'M' + d.join('L') + 'Z');
      el.setAttribute('transform', `matrix(${u[0]} ${u[1]} ${v[0]*blink} ${v[1]*blink} ${c[0]*100} ${c[1]*100})`);
      el.style.display = c[2] > 0 ? '' : 'none';
    });

    this.particles(mood, t, dt);
    this.raf = requestAnimationFrame(this.tick);
  }

  particles(mood, t, dt) {
    const f = FX[mood];
    if (f && t > this.emitAt && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.emitAt = t + f[2];
      const side = Math.random() - .5;
      const q = {
        love:    { x: side * 220, y: -60 - Math.random() * 40, vx: side * 30, vy: -55, size: 30 },
        excited: { x: side * 260, y: -40 - Math.random() * 90, vx: side * 60, vy: -30, size: 24 },
        dizzy:   { x: side * 160, y: -115, vx: -side * 90, vy: side * 30, size: 22 },
        sleep:   { x: 75, y: -75, vx: 22, vy: -32, size: 30 },
        think:   { x: 70, y: -95, vx: 28, vy: -28, size: 34 },
        sad:     { x: side < 0 ? 0 : 50, y: 15, vx: 0, vy: 30, size: 18 },
      }[mood];
      q.el = document.createElementNS(NS, 'text');
      q.el.textContent = f[0];
      q.el.setAttribute('fill', f[1] || this.body.getAttribute('fill'));
      q.el.setAttribute('font-size', q.size);
      q.age = 0;
      this.fx.append(q.el);
      this.parts.push(q);
    }
    this.parts = this.parts.filter(q => {
      q.age += dt; q.x += q.vx * dt; q.y += q.vy * dt;
      q.el.setAttribute('x', q.x); q.el.setAttribute('y', q.y);
      q.el.setAttribute('opacity', Math.max(0, 1 - q.age / 1.4));
      if (q.age < 1.4) return true;
      q.el.remove();
      return false;
    });
  }
}
customElements.define('agent-buddy', AgentBuddy);
if (window.zuzo && window.zuzo.onCursor) { window.zuzo.onCursor(p => window.dispatchEvent(new CustomEvent('zz-gaze', { detail: p }))); }
})();


