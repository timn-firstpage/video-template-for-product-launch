(() => {
  'use strict';
  const film = window.LAUNCH_FILM;
  if (!film || !window.gsap) throw new Error('Run the project preparation command to stage film-data.js and GSAP.');
  const byId = id => document.getElementById(id);
  const root = byId('film');
  const brand = film.brand;
  const beats = film.beats;
  const end = film.endCard;
  const captures = Array.isArray(film.states) && film.states.length
    ? film.states
    : beats.filter(beat => beat.screen).map(beat => ({ at: beat.at, src: beat.screen }));
  const captureMode = captures.length > 0;
  const frame = Object.assign({ x: 635, y: 158, width: 900, height: 623 }, film.screenFrame);
  const clicks = film.clicks || [];
  const path = film.pointer || [];
  const windowEl = byId('window');
  const description = byId('description');
  const nodes = Array.from(document.querySelectorAll('.check'));

  Object.entries({ '--paper': brand.paper, '--ink': brand.ink, '--accent': brand.accent })
    .forEach(([name, color]) => { if (color) root.style.setProperty(name, color); });
  document.querySelectorAll('[data-brand]').forEach(el => { el.textContent = brand.name; });
  document.querySelectorAll('[data-mark]').forEach(el => { el.textContent = brand.monogram || brand.name[0]; });
  byId('end-title').textContent = end.title;
  byId('end-action').textContent = end.action;
  if (!end.action) byId('end-action').style.display = 'none';
  if (captureMode) {
    byId('native').style.display = 'none';
    byId('captures').style.display = 'block';
    windowEl.style.width = frame.width + 'px';
    windowEl.style.height = frame.height + 'px';
  }
  const imageNodes = captures.map(capture => {
    const image = new Image();
    image.className = 'capture';
    image.alt = capture.alt || '';
    image.src = capture.src;
    byId('captures').appendChild(image);
    return image;
  });

  function progress(time, start, finish) {
    return Math.max(0, Math.min(1, (time - start) / Math.max(.0001, finish - start)));
  }
  function smooth(value) { return value * value * (3 - 2 * value); }
  function move(from, to, fraction) { return from + (to - from) * fraction; }
  function pairAt(points, time) {
    let next = 0;
    while (next < points.length && points[next].at <= time) next++;
    const first = points[Math.max(0, next - 1)];
    const last = points[Math.min(next, points.length - 1)];
    const amount = first === last ? 0 : smooth(progress(time, first.at, last.at));
    return { first, last, amount };
  }

  let shown = -1;
  function paintCopy(time) {
    let index = 0;
    while (index + 1 < beats.length && time >= beats[index + 1].at) index++;
    const beat = beats[index];
    if (shown !== index) {
      byId('headline').textContent = beat.headline;
      description.textContent = beat.detail || '';
      shown = index;
    }
    const enter = index === 0 ? 1 : smooth(progress(time, beat.at, beat.at + .36));
    const next = index + 1 < beats.length ? beats[index + 1].at : end.at;
    const exit = smooth(progress(time, next - .21, next));
    byId('copy').style.opacity = enter * (1 - exit);
    byId('copy').style.transform = 'translateY(' + ((1 - enter) * 18 - 12 * exit) + 'px)';
  }

  function paintCaptures(time) {
    let active = 0;
    while (active + 1 < captures.length && captures[active + 1].at <= time) active++;
    imageNodes.forEach((el, index) => {
      el.style.display = index === active ? 'block' : 'none';
    });
    const camera = film.camera || [];
    let x = frame.x, y = frame.y, scale = 1;
    if (camera.length) {
      const { first, last, amount } = pairAt(camera, time);
      x = move(first.x, last.x, amount);
      y = move(first.y, last.y, amount);
      scale = move(first.scale, last.scale, amount);
    }
    windowEl.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
  }

  // This authored fixture illustrates a queue with its detail panel mounted in place.
  // User projects can supply dated captures or replace this function and the native DOM.
  function paintQueue(time) {
    const open = beats[1].at, run = beats[2].at, add = beats[3].at;
    const expanded = smooth(progress(time, open - .08, open + .52)) * (1 - smooth(progress(time, add + .14, add + .82)));
    const ready = time >= add + .12;
    const finished = run + (add - run) * .64;
    const pass = smooth(progress(time, run + .15, finished));
    const preflightCount = Math.floor(pass * 3);

    const proof = byId('proof');
    proof.style.clipPath = 'inset(0 0 ' + (100 * (1 - expanded)) + '% 0)';
    proof.style.visibility = expanded > 0 ? 'visible' : 'hidden';
    proof.style.opacity = Math.min(1, expanded * 2.8);
    [byId('row-two'), byId('row-three')].forEach(el => { el.style.transform = 'translateY(' + (expanded * 146) + 'px)'; });
    nodes.forEach((el, index) => el.classList.toggle('passed', index < preflightCount));
    byId('row-main').style.background = expanded > .2 ? '#f1eef5' : '#fffefd';
    const pill = byId('pill');
    pill.textContent = ready ? 'Ready' : 'Needs review';
    pill.classList.toggle('pending', !ready);
    byId('ready-count').textContent = ready ? '03' : '02';
    byId('wait-count').textContent = ready ? '00' : '01';
    const action = byId('action');
    const label = time < run ? 'Run preflight ↗' : time < finished ? 'Checking…' : 'Add to release ↗';
    action.textContent = label;
    action.style.color = time >= finished ? 'var(--ink)' : 'white';
    action.style.background = time >= finished ? 'var(--accent)' : 'var(--ink)';
    const x = move(645, 629, expanded), y = move(161, 148, expanded);
    windowEl.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + move(.975, 1, expanded) + ')';
  }

  function paintPointer(time) {
    const arrow = byId('pointer'), ring = byId('click-ring');
    if (!path.length) { arrow.style.display = 'none'; ring.style.display = 'none'; return; }
    const { first, last, amount } = pairAt(path, time);
    const x = move(first.x, last.x, amount), y = move(first.y, last.y, amount);
    const show = 1 - smooth(progress(time, end.at - .48, end.at - .04));
    let press = 0, age = Infinity;
    for (const click of clicks) {
      press = Math.max(press, 1 - Math.min(1, Math.abs(time - click) / .13));
      if (time >= click) age = time - click;
    }
    arrow.style.opacity = show;
    arrow.style.transform = 'translate(' + (x - 5) + 'px,' + (y - 5) + 'px) scale(' + (1 - .18 * press) + ')';
    ring.style.display = age < .38 && show > .01 ? 'block' : 'none';
    if (age < .38) {
      const size = move(.22, 1.04, smooth(progress(age, 0, .38)));
      ring.style.transformOrigin = '50% 50%';
      ring.style.transform = 'translate(' + (x - 29) + 'px,' + (y - 29) + 'px) scale(' + size + ')';
      ring.style.opacity = (1 - age / .38) * .55;
    }
  }

  const closing = byId('outro');
  function paint(time) {
    paintCopy(time);
    if (captureMode) paintCaptures(time); else paintQueue(time);
    paintPointer(time);
    const reveal = smooth(progress(time, end.at, Math.min(end.at + .64, film.duration)));
    closing.style.display = time >= end.at ? 'block' : 'none';
    closing.style.clipPath = 'inset(0 ' + ((1 - reveal) * 100) + '% 0 0)';
    closing.querySelector('.end-copy').style.transform = 'translateX(' + (11 * (1 - reveal)) + 'px)';
  }
  window.addEventListener('hf-seek', event => paint(event.detail.time));
  const playhead = { get seconds() { return this.value || 0; }, set seconds(t) { this.value = t; paint(t); } };
  const timeline = gsap.timeline({ paused: true });
  timeline.fromTo(playhead, { seconds: 0 }, { seconds: film.duration, duration: film.duration, ease: 'none' }, 0);
  window.launchTimeline = timeline;
  paint(0);
})();
