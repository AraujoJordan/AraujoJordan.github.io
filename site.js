(() => {
  'use strict';
  const root = document.documentElement;
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const isIos = () => root.dataset.platform === 'ios';
  const forward = root.dir === 'rtl' ? -1 : 1; // Arabic and Urdu run right to left, and so does the phone.

  // ---- Spring ------------------------------------------------------------
  // Used where a value must be grabbed or redirected mid-flight and keep its speed.
  // z = damping ratio, k = stiffness, mass 1. Same numbers as the curves in site.css.
  const SPRINGS = {
    android: { z: 0.8, k: 380 },
    ios: { z: 1, k: (2 * Math.PI / 0.42) ** 2 },
  };
  class Spring {
    constructor(value, apply) { this.x = value; this.v = 0; this.goal = value; this.apply = apply; this.frame = 0; }
    set(x) { this.stop(); this.x = this.goal = x; this.v = 0; this.apply(x); }
    stop() { cancelAnimationFrame(this.frame); this.frame = 0; }
    to(goal, { z, k }, velocity = this.v, done) {
      this.stop();
      this.goal = goal; this.v = velocity;
      const slack = Math.max(Math.abs(goal - this.x) * 0.001, 1e-4);
      let last = performance.now();
      const step = now => {
        let dt = Math.min((now - last) / 1000, 1 / 20); last = now;
        const c = 2 * z * Math.sqrt(k);
        while (dt > 0) {
          const h = Math.min(dt, 1 / 240);
          this.v += (-k * (this.x - goal) - c * this.v) * h;
          this.x += this.v * h;
          dt -= h;
        }
        if (Math.abs(this.x - goal) < slack && Math.abs(this.v) < slack * 40) {
          this.x = goal; this.v = 0; this.frame = 0; this.apply(goal); done?.();
          return;
        }
        this.apply(this.x);
        this.frame = requestAnimationFrame(step);
      };
      this.frame = requestAnimationFrame(step);
    }
  }

  // ---- Background shape: 0 is the Material cookie, 1 is the iOS squircle ---
  const shapeEl = $('shape'), portraitEl = $('portrait-shape'); // The portrait near the end is cut to the same outline.
  const STEPS = 216;
  const outline = Array.from({ length: STEPS }, (_, i) => {
    const a = i / STEPS * 2 * Math.PI;
    return {
      a,
      cookie: 91 + 6.5 * Math.cos(9 * a),
      squircle: 84 / (Math.abs(Math.cos(a)) ** 4.6 + Math.abs(Math.sin(a)) ** 4.6) ** (1 / 4.6),
    };
  });
  const drawShape = t => {
    const turn = (1 - t) * 0.42;
    let d = '';
    for (const p of outline) {
      const r = p.cookie + (p.squircle - p.cookie) * t;
      d += (d ? 'L' : 'M') + (r * Math.cos(p.a + turn)).toFixed(2) + ' ' + (r * Math.sin(p.a + turn)).toFixed(2);
    }
    shapeEl.setAttribute('d', d + 'Z');
    portraitEl.setAttribute('d', d + 'Z');
  };
  const shape = new Spring(isIos() ? 1 : 0, drawShape);
  drawShape(shape.x);

  // ---- Platform switch ----------------------------------------------------
  const words = [...document.querySelectorAll('.word')];
  const thumb = document.querySelector('.thumb');
  const screen = $('screen');
  let swapTimer = 0;

  const placeThumb = () => {
    const word = words.find(w => w.dataset.set === root.dataset.platform);
    thumb.style.width = word.offsetWidth + 'px';
    thumb.style.height = word.offsetHeight + 'px';
    thumb.style.translate = `${word.offsetLeft}px ${word.offsetTop}px`;
  };
  const markWords = () => words.forEach(w => w.setAttribute('aria-pressed', String(w.dataset.set === root.dataset.platform)));

  const setPlatform = platform => {
    if (platform === root.dataset.platform) return;
    root.dataset.platform = platform;
    markWords();
    placeThumb();
    if (still.matches) shape.set(platform === 'ios' ? 1 : 0);
    else shape.to(platform === 'ios' ? 1 : 0, SPRINGS[platform]);
    // Safe to call again mid-switch: shapes retarget, and the type settles on the latest choice.
    root.classList.add('swapping');
    clearTimeout(swapTimer);
    swapTimer = setTimeout(() => {
      root.dataset.type = root.dataset.platform;
      root.classList.remove('swapping');
    }, 100);
  };

  markWords();
  thumb.classList.add('ready');
  new ResizeObserver(() => {
    thumb.classList.remove('live');
    placeThumb();
    requestAnimationFrame(() => requestAnimationFrame(() => thumb.classList.add('live')));
  }).observe($('platforms'));

  // The one entrance: the phone changes to the visitor's own platform, once, unless they act first.
  let introTimer = 0;
  const endIntro = () => { clearTimeout(introTimer); introTimer = -1; };
  const startIntro = () => {
    if (introTimer !== 0 || document.hidden) return;
    introTimer = setTimeout(() => setPlatform(root.dataset.native), 1100);
  };
  if (root.dataset.platform !== root.dataset.native) {
    document.fonts.ready.then(startIntro);
    document.addEventListener('visibilitychange', startIntro);
  }
  words.forEach(word => word.addEventListener('click', () => { endIntro(); setPlatform(word.dataset.set); }));
  ['pointerdown', 'keydown'].forEach(type => screen.addEventListener(type, endIntro, { once: true }));

  // ---- Tabs ---------------------------------------------------------------
  const tabs = [...document.querySelectorAll('.tab')];
  const mark = $('tab-mark');
  const selectTab = (tab, viaKeyboard) => {
    if (tab.getAttribute('aria-selected') === 'true') return;
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    });
    mark.style.setProperty('--i', tabs.indexOf(tab));
    if (isIos() || still.matches || viaKeyboard) return; // iOS swaps tabs at once and slides the marker in CSS.
    mark.firstElementChild.animate([{ scale: '.4 1', opacity: 0 }, { scale: '1 1', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2, 0, 0, 1)' });
    $(tab.getAttribute('aria-controls')).animate([{ opacity: 0, scale: '.97' }, { opacity: 1, scale: '1' }], { duration: 200, easing: 'cubic-bezier(.2, 0, 0, 1)' });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      const next = { ArrowRight: i + forward, ArrowLeft: i - forward, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      const target = tabs[(next + tabs.length) % tabs.length];
      target.focus();
      selectTab(target, true);
    });
  });

  // ---- Sheet --------------------------------------------------------------
  const sheet = $('sheet'), scrim = $('scrim'), body = $('sheet-body'), handle = $('handle');
  const app = $('app'), tabBar = $('tabs');
  let opener = null, isOpen = false, travel = 1;
  const sheetY = new Spring(0, y => {
    sheet.style.transform = `translateY(${y}px)`;
    scrim.style.opacity = Math.max(0, Math.min(1, 1 - y / travel)) * (isIos() ? 0.24 : 0.36);
  });

  const openSheet = row => {
    const wasHidden = !isOpen && !sheetY.frame;
    opener = row;
    body.replaceChildren($('d-' + row.dataset.open).content.cloneNode(true));
    travel = sheet.offsetHeight + 24;
    if (wasHidden) sheetY.set(travel);
    isOpen = true;
    sheet.style.visibility = 'visible';
    sheet.inert = false; app.inert = true; tabBar.inert = true;
    scrim.classList.add('on');
    handle.focus({ preventScroll: true });
    if (still.matches) {
      sheetY.set(0);
      sheet.animate([{ opacity: 0 }, { opacity: 1 }], 150);
    } else sheetY.to(0, SPRINGS[root.dataset.platform]);
  };
  const closeSheet = velocity => {
    if (!isOpen) return;
    isOpen = false;
    sheet.inert = true; app.inert = false; tabBar.inert = false;
    scrim.classList.remove('on');
    opener?.focus({ preventScroll: true });
    travel = sheet.offsetHeight + 24;
    const hide = () => { if (!isOpen) sheet.style.visibility = 'hidden'; };
    if (still.matches) { sheetY.set(travel); hide(); return; }
    sheetY.to(travel, { z: 1, k: 420 }, velocity, hide);
  };

  document.querySelectorAll('.row').forEach(row => row.addEventListener('click', () => openSheet(row)));
  handle.addEventListener('click', () => closeSheet());
  $('sheet-x').addEventListener('click', () => closeSheet());
  scrim.addEventListener('click', () => closeSheet());
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeSheet(); });

  let drag = null, swallowClick = false;
  sheet.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button) return;
    swallowClick = false;
    drag = { id: event.pointerId, from: event.clientY, base: sheetY.x, moved: false, trail: [] };
  });
  // Followed on the window, because a fast flick can leave the sheet before the drag starts.
  addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dy = event.clientY - drag.from;
    if (!drag.moved) {
      if (Math.abs(dy) < 4) return;
      drag.moved = true;
      sheetY.stop();
      drag.base = sheetY.x; drag.from = event.clientY;
      sheet.setPointerCapture(drag.id);
      sheet.classList.add('dragging');
      return;
    }
    let y = drag.base + dy;
    if (y < 0) y = -(1 - 1 / (-y * 0.55 / 90 + 1)) * 90; // Past the top it resists, and never moves more than 90px.
    drag.trail.push({ y, t: event.timeStamp });
    while (drag.trail.length > 2 && event.timeStamp - drag.trail[0].t > 90) drag.trail.shift();
    sheetY.x = sheetY.goal = y;
    sheetY.apply(y);
  });
  const release = event => {
    if (!drag || event.pointerId !== drag.id) return;
    const { moved, trail } = drag;
    drag = null;
    sheet.classList.remove('dragging');
    if (!moved) return;
    swallowClick = true; // The click that ends a drag must not press the link under it.
    setTimeout(() => { swallowClick = false; }, 60);
    const a = trail[0], b = trail[trail.length - 1];
    const held = b && event.timeStamp - b.t > 90;
    const v = a && b && b.t > a.t && !held ? (b.y - a.y) / (b.t - a.t) * 1000 : 0;
    const landing = sheetY.x + v * 0.16; // Decide by where the throw is heading, not where the finger let go.
    if (event.type === 'pointerup' && landing > travel * 0.45) closeSheet(v);
    else if (still.matches) sheetY.set(0);
    else sheetY.to(0, SPRINGS[root.dataset.platform], v);
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  sheet.addEventListener('click', event => {
    if (swallowClick) { event.preventDefault(); event.stopPropagation(); swallowClick = false; }
  }, true);
  sheet.addEventListener('dragstart', event => event.preventDefault());

  // ---- Material ripple ----------------------------------------------------
  screen.addEventListener('pointerdown', event => {
    const row = event.target.closest('.row');
    if (!row || isIos() || still.matches) return;
    const box = row.getBoundingClientRect();
    const size = box.width * 2.1;
    const dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.cssText = `width:${size}px;height:${size}px;left:${event.clientX - box.left - size / 2}px;top:${event.clientY - box.top - size / 2}px`;
    row.append(dot);
    dot.animate([{ transform: 'scale(.12)', opacity: 0.12 }, { transform: 'scale(1)', opacity: 0.1, offset: 0.6 }, { transform: 'scale(1)', opacity: 0 }],
      { duration: 480, easing: 'cubic-bezier(.2, 0, 0, 1)' }).onfinish = () => dot.remove();
  });

  // ---- Copy the address ---------------------------------------------------
  const copy = $('copy');
  if (copy && navigator.clipboard) {
    const { copied, failed } = copy.dataset, idle = copy.textContent;
    let reset = 0;
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      copy.textContent = await navigator.clipboard.writeText(copy.previousElementSibling.textContent).then(() => copied, () => failed);
      clearTimeout(reset);
      reset = setTimeout(() => { copy.textContent = idle; }, 2500);
    });
  }

  // ---- Language menu ------------------------------------------------------
  // The links work on their own. This remembers the choice for the plain address, and closes the menu.
  const lang = $('lang');
  lang.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    try { localStorage.setItem('language', link.pathname.slice(1)); } catch { /* The plain address keeps following the device. */ }
    link.hash = location.hash;
  });
  document.addEventListener('pointerdown', event => { if (!lang.contains(event.target)) lang.open = false; });
  lang.addEventListener('focusout', event => { if (event.relatedTarget && !lang.contains(event.relatedTarget)) lang.open = false; });
  lang.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !lang.open) return;
    lang.open = false;
    lang.firstElementChild.focus();
  });

  // ---- Clock and theme ----------------------------------------------------
  const tick = () => {
    const now = new Date();
    $('time').textContent = `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')}`;
    setTimeout(tick, (60 - now.getSeconds()) * 1000);
  };
  tick();

  const theme = $('theme'), systemDark = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : systemDark.matches;
  const labelTheme = () => theme.setAttribute('aria-label', isDark() ? theme.dataset.light : theme.dataset.dark);
  labelTheme();
  theme.hidden = false;
  systemDark.addEventListener('change', labelTheme);
  theme.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try { localStorage.setItem('color-scheme', root.dataset.theme); } catch { /* The choice lasts for this visit. */ }
    labelTheme();
  });
})();
