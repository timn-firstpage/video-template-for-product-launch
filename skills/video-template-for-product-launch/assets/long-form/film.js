// Long-form engine: one deterministic paint(t) drives every scene.
// Add a scene = build its DOM once with mk(), write paintX(t), register [el, start, end, paintX] in WIN.
// Windows overlap 0.3–0.8 s so seams cross-fade instead of leaving empty frames.
(() => {
  'use strict';
  const film = window.LAUNCH_FILM;
  if (!film || !window.gsap) throw new Error('Run the project preparation command to stage film-data.js and GSAP.');
  const $ = id => document.getElementById(id);
  const stage = $('stage');
  const N = (film.narration || []).slice().sort((a, b) => a.at - b.at);

  // ---------- timing helpers ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const P = (t, a, b) => clamp((t - a) / Math.max(1e-4, b - a));
  const lerp = (a, b, x) => a + (b - a) * x;
  const soft = x => 1 - Math.pow(1 - clamp(x), 4);                       // soft landing
  const io = x => { x = clamp(x); return x < .5 ? 8 * x ** 4 : 1 - Math.pow(-2 * x + 2, 4) / 2; };
  const spring = x => { x = clamp(x); return x >= 1 ? 1 : 1 - Math.exp(-6.5 * x) * Math.cos(7.2 * x); };
  // entrance: opacity, soft move, spring scale, blur-in
  const ent = (t, t0, d = .55) => ({ o: P(t, t0, t0 + .16), m: soft(P(t, t0, t0 + d)), s: spring(P(t, t0, t0 + d * 1.3)), b: 10 * (1 - P(t, t0, t0 + .28)) });
  // estimated time a word is spoken inside narration cue ci (needs cue.spoken from tools/make-voice.py)
  const wt = (ci, word) => {
    const c = N[ci]; const spoken = c.spoken || (c.end - c.at);
    const i = Math.max(0, c.text.indexOf(word));
    return c.at + 0.1 + (spoken - 0.3) * (i / c.text.length);
  };
  // centre-anchored transform
  function T(el, o) {
    const s = o.s == null ? 1 : o.s;
    el.style.transform = `translate(${(o.x || 0).toFixed(2)}px,${(o.y || 0).toFixed(2)}px) translate(-50%,-50%) rotate(${o.r || 0}deg) scale(${s.toFixed(4)})`;
    el.style.opacity = o.o == null ? 1 : clamp(o.o).toFixed(3);
    el.style.filter = (o.b || 0) > .05 ? `blur(${o.b.toFixed(2)}px)` : 'none';
  }
  function mk(parent, cls, html) { const e = document.createElement('div'); e.className = cls; if (html != null) e.innerHTML = html; parent.appendChild(e); return e; }
  function scene() { return mk(stage, 'scene'); }

  // ======================= scene A: hook on a dark ground =======================
  const A = scene(); A.style.background = 'var(--dark)';
  const a1 = mk(A, 'abs kin', 'Every week,'); a1.style.cssText += ';font-size:104px;color:var(--dark-ink)';
  const a2 = mk(A, 'abs kin', 'dozens of <span style="color:#8FB0F0">jobs.</span>'); a2.style.cssText += ';font-size:104px;color:var(--dark-ink)';
  const own = ['tool', 'files', 'owner'].map(w => { const e = mk(A, 'abs kin', `its own <span style="color:#8FB0F0">${w}</span>`); e.style.cssText += ';font-size:58px;color:var(--dark-ink)'; return { e, w }; });
  function paintA(t) {
    const tf = Math.min(t, 9.0);                                   // freeze during the stop beat
    const out = soft(P(tf, 4.8, 5.3));
    let e = ent(tf, wt(0, 'Every') - .1); T(a1, { x: 800, y: 395 + 40 * (1 - e.m) - 80 * out, o: e.o * (1 - out), b: e.b });
    e = ent(tf, wt(0, 'dozens') - .1); T(a2, { x: 800, y: 515 + 40 * (1 - e.m) - 80 * out, o: e.o * (1 - out), b: e.b });
    own.forEach((w, i) => { const a = ent(tf, wt(1, w.w) - .45, .45); T(w.e, { x: 800 + (i - 1) * 420, y: 450 + 30 * (1 - a.m) + Math.sin(tf * 2 + i) * 4, o: a.o, b: a.b }); });
  }

  // ======================= scene B: reveal on the hit, cursor-led card =======================
  const B = scene(); B.style.background = 'var(--paper)';
  const word = mk(B, 'abs kin', film.brand.name); word.style.fontSize = '120px';
  const card = mk(B, 'abs card', `<div class="top mono">TASK-101</div><div class="title">Your first task</div>`);
  const btn = mk(B, 'abs btn', 'Assign');
  function paintB(t) {
    B.style.clipPath = t < 10.6 ? `circle(${(soft(P(t, 10.0, 10.55)) * 1000).toFixed(1)}px at 50% 50%)` : 'none';
    const out = io(P(t, 15.8, 16.4));
    let e = ent(t, wt(2, film.brand.name) - .3, .6); T(word, { x: 800, y: 300 - 60 * out, s: .9 + .1 * e.s, o: e.o * (1 - out), b: e.b });
    e = ent(t, 11.0, .5);
    const press = 1 - .05 * Math.max(0, 1 - Math.abs(t - film.clicks[0]) / .12);
    T(card, { x: 800, y: 470 + 40 * (1 - e.m) - 120 * out, o: e.o * (1 - out) });
    T(btn, { x: 800, y: 640 - 120 * out, s: press, o: e.o * (1 - out) });
    card.style.borderColor = t > film.clicks[0] ? 'var(--brand)' : 'var(--line)';
  }

  // ======================= scene C: baton hand-off along a rail =======================
  const C = scene(); C.style.background = 'var(--paper)';
  const MEM = [['RS', 'Research', '#1F8A9B', 16.6], ['WR', 'Writer', '#2E9D5B', 17.8], ['RV', 'Reviewer', '#7C5CD6', 19.0]];
  const nodes = MEM.map(m => mk(C, 'abs', `<div class="av" style="background:${m[2]};margin:0 auto">${m[0]}</div><div style="text-align:center;font-weight:650;font-size:20px;margin-top:14px">${m[1]}</div>`));
  const baton = mk(C, 'abs baton', 'Brief');
  function paintC(t) {
    C.style.opacity = P(t, 15.9, 16.3) * (1 - P(t, 20.6, 21.0));
    nodes.forEach((n, i) => { const a = ent(t, 16.0 + i * .08, .5); T(n, { x: 450 + i * 350, y: 520 + 40 * (1 - a.m), o: a.o }); });
    let idx = -1; MEM.forEach((m, i) => { if (t >= m[3] - .55) idx = i; });
    const k = idx < 0 ? 0 : io(P(t, MEM[idx][3] - .55, MEM[idx][3]));
    const from = idx <= 0 ? 250 : 450 + (idx - 1) * 350, to = idx < 0 ? 250 : 450 + idx * 350;
    const label = ['Brief', 'Topic sheet', 'Article', 'Approved'][Math.max(0, idx + (k > .5 ? 1 : 0))];
    if (baton.textContent !== label) baton.textContent = label;
    T(baton, { x: lerp(from, to, k), y: 380 - 90 * Math.sin(k * Math.PI), b: 6 * Math.max(0, 1 - Math.abs(k - .5) / .18) });
  }

  // ======================= end card =======================
  const D = scene(); D.style.background = 'var(--paper)';
  const endT = mk(D, 'abs kin', film.endCard.title); endT.style.fontSize = '132px';
  const endA = mk(D, 'abs chip', film.endCard.action); endA.style.cssText += ';height:46px;font-size:20px;background:var(--wash);color:var(--brand)';
  function paintD(t) {
    const push = 1 + .035 * P(t, film.endCard.at, film.duration);
    let e = ent(t, film.endCard.at, .7); T(endT, { x: 800, y: 410, s: (.88 + .12 * e.s) * push, o: e.o, b: e.b });
    e = ent(t, film.endCard.at + .6, .5); T(endA, { x: 800, y: 540 + 20 * (1 - e.m), o: e.o, s: push });
  }

  // ======================= pointer (pointerPath: [time, x, y, visible]) =======================
  const PATH = film.pointerPath || [];
  const ptr = $('pointer'), ring = $('click-ring');
  function paintPointer(t) {
    if (!PATH.length) return;
    let i = 0; while (i + 1 < PATH.length && PATH[i + 1][0] <= t) i++;
    const a = PATH[i], b = PATH[Math.min(i + 1, PATH.length - 1)];
    const k = a === b ? 0 : io(P(t, a[0], b[0]));
    const x = lerp(a[1], b[1], k), y = lerp(a[2], b[2], k);
    const inRange = t >= PATH[0][0] && t <= PATH[PATH.length - 1][0];
    let press = 0, age = 9;
    for (const c of film.clicks || []) { press = Math.max(press, 1 - Math.min(1, Math.abs(t - c) / .12)); if (t >= c) age = Math.min(age, t - c); }
    ptr.style.opacity = inRange ? lerp(a[3], b[3], k) : 0;
    ptr.style.transform = `translate(${x - 6}px,${y - 5}px) scale(${1 - .18 * press})`;
    const show = inRange && age < .4; ring.style.display = show ? 'block' : 'none';
    if (show) { ring.style.transform = `translate(${x - 29}px,${y - 29}px) scale(${lerp(.25, 1.1, soft(age / .4))})`; ring.style.opacity = (1 - age / .4) * .7; }
  }

  // ======================= master =======================
  const WIN = [[A, 0, 10.6, paintA], [B, 9.95, 16.5, paintB], [C, 15.8, 21.1, paintC], [D, 20.9, film.duration + .1, paintD]];
  function paint(t) {
    WIN.forEach(([el, a, b], z) => { el.style.zIndex = z + 1; });
    for (const [el, a, b, fn] of WIN) { const on = t >= a && t < b; el.style.display = on ? 'block' : 'none'; if (on) fn(t); }
    paintPointer(t);
  }
  window.addEventListener('hf-seek', event => paint(event.detail.time));
  const playhead = { get seconds() { return this.value || 0; }, set seconds(t) { this.value = t; paint(t); } };
  const timeline = gsap.timeline({ paused: true });
  timeline.fromTo(playhead, { seconds: 0 }, { seconds: film.duration, duration: film.duration, ease: 'none' }, 0);
  window.launchTimeline = timeline;
  paint(0);
})();
