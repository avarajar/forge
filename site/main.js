const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private mode or storage off: the choice just isn't remembered
  }
}

// Theme: saved choice, else the system setting (the inline script in <head> applies it before paint).
const themeBtn = document.querySelector('[data-theme-toggle]');

function applyTheme(theme) {
  root.dataset.theme = theme;
  themeBtn.textContent = theme === 'light' ? '☾' : '☀';
}

function toggleTheme() {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  store('forge-theme', next);
  applyTheme(next);
}

applyTheme(root.dataset.theme);
themeBtn.addEventListener('click', toggleTheme);
window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
    e.preventDefault();
    toggleTheme();
  }
});

// Start card: classify the input like the console's start card does, and tint the card by type.
const card = document.querySelector('[data-start-card]');
const input = document.querySelector('[data-task]');
const tile = document.querySelector('[data-type-tile]');
const label = document.querySelector('[data-type-label]');
const msg = document.querySelector('[data-type-msg]');

function detect(value) {
  const v = value.trim();
  const dev = { label: 'Dev', glyph: 'D', type: 'task' };
  if (!v) return { ...dev, msg: 'Type a name and Orky starts a dev task on your last project.' };
  const pr = v.match(/github\.com\/[^/]+\/([^/]+)\/pull\/\d+/);
  if (pr) return { label: 'Review', glyph: 'R', type: 'review', msg: `Pull request detected — this becomes a review on ${pr[1]}, run by Codex.` };
  if (/^[A-Z]{2,6}-\d+/.test(v)) return { ...dev, msg: 'Linear issue detected — Orky pulls the title and starts a dev task.' };
  if (/notion\.(so|site)/.test(v)) return { ...dev, msg: 'Notion page detected — Orky reads it and starts a dev task.' };
  if (/^https?:\/\//.test(v)) return { ...dev, msg: 'Link detected — Orky starts a dev task with it as context.' };
  return { ...dev, msg: `Dev task “${v}” on your last project, in its own git worktree.` };
}

function renderDetection() {
  const d = detect(input.value);
  tile.textContent = d.glyph;
  card.dataset.type = d.type;
  label.textContent = d.label;
  msg.textContent = d.msg;
}

input.addEventListener('input', renderDetection);
document.querySelectorAll('[data-try]').forEach((btn) => {
  btn.addEventListener('click', () => {
    input.value = btn.dataset.try;
    renderDetection();
  });
});
renderDetection();

// Copy buttons copy the sibling <code>.
document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const code = btn.parentElement.querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent.trim());
    } catch {
      return;
    }
    btn.textContent = 'Copied';
    clearTimeout(btn._reset);
    btn._reset = setTimeout(() => { btn.textContent = 'Copy'; }, 1400);
  });
});

// Floating session card: a demo context reading that climbs, turns to "Waiting for you" near the top, and resets.
const ctxPct = document.querySelector('[data-ctx-pct]');
const ctxMeta = document.querySelector('[data-ctx-meta]');
const ctxLed = document.querySelector('[data-ctx-led]');
const heroState = document.querySelector('[data-hero-state]');
const heroStateLabel = document.querySelector('[data-hero-state-label]');
const heroDot = heroState.querySelector('.dot');
let ctx = 41;

function renderSession() {
  const waiting = ctx >= 80;
  ctxPct.textContent = ctx;
  ctxMeta.textContent = `${(ctx * 3.1).toFixed(0)}k · $${(ctx * 0.058).toFixed(2)}`;
  ctxLed.style.setProperty('--lc', waiting ? 'var(--state-wait)' : '');
  heroState.style.setProperty('--c', waiting ? 'var(--state-wait)' : 'var(--state-work)');
  heroDot.classList.toggle('live', !waiting);
  heroStateLabel.textContent = waiting ? 'Waiting for you' : 'Working';
}

function stepSession() {
  ctx = ctx >= 92 ? 14 : ctx + 1 + Math.floor(Math.random() * 3);
  renderSession();
}

// the demo only ticks while the hero is on screen
let sessionTimer = 0;
function runSession(on) {
  if (on && !sessionTimer) sessionTimer = setInterval(stepSession, 2200);
  if (!on && sessionTimer) {
    clearInterval(sessionTimer);
    sessionTimer = 0;
  }
}

renderSession();
if (!reduced) {
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => runSession(e.isIntersecting)).observe(document.querySelector('.hero'));
  else runSession(true);
}

// Videos: files and step lists come from videos/manifest.json; a slot it doesn't list keeps its placeholder frame.
const slots = [...document.querySelectorAll('[data-video]')].map((el) => ({
  el,
  id: el.dataset.video,
  autoplay: el.hasAttribute('data-autoplay'),
  video: el.querySelector('video'),
  toggle: el.querySelector('[data-video-toggle]'),
  stepsEl: document.querySelector(`[data-video-steps="${el.dataset.video}"]`),
  meta: null,
  loaded: false,
  failed: false,
  inView: false,
  userPaused: false,
  buttons: [],
  current: -1,
  running: false,
}));
const slotOf = new Map(slots.map((s) => [s.el, s]));

function markReady(s) {
  s.el.classList.add('is-ready');
}

function loadSlot(s) {
  if (s.loaded) return;
  s.loaded = true;
  const base = `videos/${s.id}`;
  const poster = new Image();
  poster.onload = () => { s.video.poster = poster.src; markReady(s); };
  poster.src = `${base}.jpg`;
  const sources = [['webm', 'video/webm'], ['mp4', 'video/mp4']].map(([ext, type]) => {
    const src = document.createElement('source');
    src.src = `${base}.${ext}`;
    src.type = type;
    s.video.append(src);
    return src;
  });
  sources[sources.length - 1].addEventListener('error', () => failSlot(s));
  s.video.addEventListener('error', () => failSlot(s));
  s.video.addEventListener('loadeddata', () => markReady(s), { once: true });
  s.video.preload = s.autoplay ? 'auto' : 'metadata';
  s.video.load();
}

function failSlot(s) {
  s.failed = true;
  s.el.classList.add('is-missing');
  if (s.toggle) s.toggle.hidden = true;
}

function play(s) {
  if (s.failed) return;
  loadSlot(s);
  const p = s.video.play();
  if (p) p.catch(() => {});
}

function pause(s) {
  if (!s.video.paused) s.video.pause();
}

function wantsAutoplay(s) {
  return !reduced && !s.userPaused && s.inView && !document.hidden;
}

function syncToggle(s) {
  if (!s.toggle) return;
  const playing = !s.video.paused;
  s.toggle.textContent = playing ? 'Pause' : 'Play';
  s.toggle.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
}

function togglePlay(s) {
  s.userPaused = !s.video.paused;
  if (s.userPaused) pause(s);
  else play(s);
}

function seek(s, t) {
  loadSlot(s);
  s.userPaused = false;
  const go = () => {
    s.video.currentTime = t;
    play(s);
  };
  if (s.video.readyState >= 1) go();
  else s.video.addEventListener('loadedmetadata', go, { once: true });
  highlight(s, t);
}

function highlight(s, t) {
  const steps = s.meta?.steps;
  if (!steps?.length) return;
  let i = 0;
  while (i + 1 < steps.length && steps[i + 1].start <= t + 0.05) i++;
  const end = steps[i + 1]?.start ?? s.meta.duration ?? s.video.duration;
  const span = end - steps[i].start;
  const p = span > 0 ? Math.min(1, Math.max(0, (t - steps[i].start) / span)) : 0;
  if (i !== s.current) {
    s.buttons[s.current]?.removeAttribute('aria-current');
    s.buttons[i].setAttribute('aria-current', 'step');
    s.current = i;
  }
  s.buttons[i].style.setProperty('--p', p.toFixed(3));
}

function renderSteps(s) {
  const steps = s.meta?.steps;
  if (!s.stepsEl || !steps?.length) return;
  s.stepsEl.replaceChildren(...steps.map((step, i) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'step-btn';
    btn.innerHTML = '<span class="step-n"></span><span class="step-label"></span><span class="step-bar" aria-hidden="true"><i></i></span>';
    btn.querySelector('.step-n').textContent = String(i + 1);
    btn.querySelector('.step-label').textContent = step.label;
    btn.addEventListener('click', () => seek(s, step.start));
    li.append(btn);
    return li;
  }));
  s.buttons = [...s.stepsEl.querySelectorAll('.step-btn')];
  s.current = -1;
  s.stepsEl.hidden = false;
  highlight(s, 0);
}

function track(s) {
  const tick = () => highlight(s, s.video.currentTime);
  if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
    // one loop per video: a play while a callback is still pending doesn't start a second
    const loop = () => {
      tick();
      if (s.video.paused) s.running = false;
      else s.video.requestVideoFrameCallback(loop);
    };
    s.video.addEventListener('play', () => {
      if (s.running) return;
      s.running = true;
      s.video.requestVideoFrameCallback(loop);
    });
  } else {
    s.video.addEventListener('timeupdate', tick);
  }
  s.video.addEventListener('seeked', tick);
}

function setupSlot(s) {
  s.video.muted = true;
  s.video.loop = !reduced;
  if (s.meta?.width && s.meta?.height) s.el.style.setProperty('--ar', `${s.meta.width} / ${s.meta.height}`);
  renderSteps(s);
  track(s);
  s.video.addEventListener('play', () => syncToggle(s));
  s.video.addEventListener('pause', () => syncToggle(s));
  s.toggle?.addEventListener('click', () => togglePlay(s));
  s.el.querySelector('.vid-stage').addEventListener('click', () => togglePlay(s));
  if (s.toggle) s.toggle.hidden = false;
  syncToggle(s);
}

// a poster set in the HTML (the hero's) shows before the manifest arrives
slots.forEach((s) => {
  if (!s.video.getAttribute('poster')) return;
  const img = new Image();
  img.onload = () => markReady(s);
  img.src = s.video.getAttribute('poster');
});

async function readManifest() {
  try {
    const r = await fetch('videos/manifest.json', { cache: 'no-cache' });
    if (!r.ok) return null;
    const data = await r.json();
    return data && typeof data.videos === 'object' ? data.videos : null;
  } catch {
    return null;
  }
}

readManifest().then((videos) => {
  if (!videos) return;
  const listed = slots.filter((s) => videos[s.id]);
  listed.forEach((s) => {
    s.meta = videos[s.id];
    setupSlot(s);
    if (s.autoplay) loadSlot(s);
  });
  if (!('IntersectionObserver' in window)) {
    listed.forEach(loadSlot);
    return;
  }
  const near = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      loadSlot(slotOf.get(e.target));
      near.unobserve(e.target);
    });
  }, { rootMargin: '600px 0px' });
  const half = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const s = slotOf.get(e.target);
      s.inView = s.autoplay ? e.isIntersecting : e.intersectionRatio >= 0.5;
      if (wantsAutoplay(s)) play(s);
      else if (!s.inView) pause(s);
    });
  }, { threshold: [0, 0.5] });
  listed.forEach((s) => {
    near.observe(s.el);
    half.observe(s.el);
  });
  document.addEventListener('visibilitychange', () => {
    listed.forEach((s) => {
      if (document.hidden) pause(s);
      else if (wantsAutoplay(s)) play(s);
    });
  });
});

// Real star count; the counters stay hidden when it can't be read or is zero.
fetch('https://api.github.com/repos/avarajar/orky')
  .then((r) => (r.ok ? r.json() : null))
  .then((repo) => {
    const n = repo?.stargazers_count;
    if (!n) return;
    const text = n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
    document.querySelectorAll('[data-stars]').forEach((el) => {
      el.querySelector('[data-stars-n]').textContent = text;
      el.hidden = false;
    });
  })
  .catch(() => {});

// Reveal on scroll. The hidden state is set here so the page reads fine without JS.
if (!reduced && 'IntersectionObserver' in window) {
  const targets = [...document.querySelectorAll('[data-reveal] > *')];
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.style.opacity = '1';
      e.target.style.transform = 'none';
      // Hand the element back to its stylesheet transitions (card hover lifts).
      e.target.addEventListener('transitionend', () => e.target.removeAttribute('style'), { once: true });
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
  targets.forEach((el, i) => {
    const delay = (i % 4) * 70;
    el.style.opacity = '0';
    el.style.transform = 'translateY(16px)';
    el.style.transition = `opacity .6s var(--ease) ${delay}ms, transform .6s var(--ease) ${delay}ms`;
    io.observe(el);
  });
}
