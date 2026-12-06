/* Engagement – tap, the ring box opens, and the film stops on its last frame. As the film
   finishes, the names (each with their family) are written into its gold circle, and from that
   moment the page can be scrolled, even while the film plays on.
   Everything the couple changes is in content.js. No inline scripts: the site's security
   policy blocks them. */
(function () {
  'use strict';

  var C = window.INVITE || {};
  var DV = window.DV || { mid: false, reduce: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) };
  var root = document.documentElement;
  var film = document.querySelector('.film'), video = document.getElementById('film');
  var START = 0.5;      // seconds skipped at the start (the box standing still); keep #t= in index.html the same
  var WRITE_AT = 1.85;  // the names start writing this many seconds before the film ends: the gold
                        // circle is clear of the sparkles from 6.05 s of the 7.92 s film
  var opened = false, done = false, rolling = false, written = false;

  // the page starts at the film, and stays there until the names are being written
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  root.classList.add('is-locked');

  // the ring box fades in out of the cream only once its picture is fully drawn, so it never shows
  // half-loaded (the homepage fades to this same cream before it opens this page, so the two
  // fades run straight into each other). A picture that fails still lets the page show.
  (function ready() {
    var first = film.querySelector('.film__still--first'), shown = false;
    function show() {
      if (shown) return;
      shown = true;
      requestAnimationFrame(function () { film.classList.add('is-ready'); });
    }
    if (!first) { show(); return; }
    if (first.complete) {
      if (first.decode && first.naturalWidth) first.decode().then(show, show); else show();
      return;
    }
    first.addEventListener('load', function () {
      if (first.decode) first.decode().then(show, show); else show();
    });
    first.addEventListener('error', show);
    setTimeout(show, 2500);
  })();

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = String(text);
    return n;
  }

  /* ---------- the names and families, from content.js ---------- */
  // each name with "Daughter of" / "Son of" and the parents under it, "&" between the two; k is
  // the class the lines get (fd: in the film's gold circle, ic: in the gold frame after it)
  function couple(box, k) {
    var order = Array.isArray(C.order) && C.order.length === 2 ? C.order : ['bride', 'groom'];
    var names = C.couple || {}, fam = C.families || {}, done = [];
    order.forEach(function (key) {
      var name = String(names[key] || '').trim();
      if (!name) return;
      if (done.length) box.appendChild(el('p', k + ' ' + k + '--amp', '&'));
      done.push(name);
      box.appendChild(el('p', k + ' ' + k + '--name', name));
      var f = fam[key] || {};
      if (!f.parents) return;
      if (f.relation) box.appendChild(el('p', k + ' ' + k + '--rel', f.relation));
      // the parents in two parts, broken after the "&" (in the film always; in the frame only
      // when they don't fit on one line)
      var p = el('p', k + ' ' + k + '--parents'), parts = String(f.parents).split(/\s+&\s+/);
      parts.forEach(function (part, i) {
        if (i) p.appendChild(document.createTextNode(' '));
        p.appendChild(el('span', null, part + (i < parts.length - 1 ? ' &' : '')));
      });
      box.appendChild(p);
    });
    // each line appears a moment after the one above it
    var lines = box.querySelectorAll('.' + k);
    for (var i = 0; i < lines.length; i++) lines[i].style.setProperty('--i', i);
    return done;
  }

  function details() {
    var names = couple(document.getElementById('details'), 'fd');
    if (names.length) document.title = names.join(' & ') + ' · Engagement';
  }

  /* ---------- the invitation in the gold frame, after the film ---------- */
  function card() {
    var box = document.getElementById('card'), inv = C.invite || {};
    if (inv.heading) box.appendChild(el('h2', 'ic ic--heading', inv.heading));
    if (inv.intro) box.appendChild(el('p', 'ic ic--intro', inv.intro));
    box.appendChild(el('div', 'ic ic--rule'));
    couple(box, 'ic');
  }
  // the frame and the medallion's title appear as they scroll into view (and stay); watched only once
  // the film is over, as the top of the frame reaches up into the foot of the film's screen
  function reveal(sec) {
    if (!('IntersectionObserver' in window)) { sec.classList.add('is-shown'); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { sec.classList.add('is-shown'); io.disconnect(); }
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    io.observe(sec);
  }
  function showCard() {
    reveal(document.getElementById('couple'));
    reveal(document.getElementById('date'));
    reveal(document.getElementById('event'));
    reveal(document.getElementById('thanks'));
  }

  /* ---------- the song ----------
     media/song.mp3 already starts where the couple want it (0:23 of the song) and fades in over
     its first 3 seconds in the file itself (iPhones ignore a volume set by script, so a fade made
     here would not be heard on them); it fades out at its end, so it loops softly. It starts with
     the tap that opens the ring box, and the round button in the corner pauses or plays it. While
     the page waits for that tap, only the song's first few seconds are fetched; the rest downloads
     once the page has loaded (DV.preloadLater), so it never slows the film. */
  var song = null, songOn = true, songAway = false;
  function prepareSong() {
    var M = C.music || {};
    if (!M.src) return;
    song = new Audio();
    song.preload = 'metadata';
    song.loop = true;
    song.src = M.src;
    if (DV.preloadLater) DV.preloadLater(song);
  }
  function startSong() {
    if (!song) return;
    var M = C.music || {};
    try { song.volume = Math.max(0, Math.min(1, Number(M.volume) || .7)); } catch (e) { /* iPhones */ }
    var p = song.play();
    if (p && p.then) p.then(songButton, function () { /* not allowed: no button */ });
    else songButton();
  }
  // the round button in the corner: pauses the song or plays it again; the song also rests while
  // the page is in the background (another app, the phone locked)
  function songButton() {
    var btn = document.getElementById('music-btn');
    if (!btn || !btn.hidden) return;
    btn.hidden = false;
    function set(on) {
      songOn = on;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', on ? 'Pause the music' : 'Play the music');
      btn.classList.toggle('is-off', !on);
    }
    btn.addEventListener('click', function () {
      if (songOn) { song.pause(); set(false); }
      else { var p = song.play(); if (p && p.catch) p.catch(function () { set(false); }); set(true); }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (songOn && !song.paused) { songAway = true; song.pause(); } }
      else if (songAway) { songAway = false; if (songOn) song.play(); }
    });
  }

  /* ---------- the ending: the words above the garden swing ---------- */
  function closing() {
    var sec = document.getElementById('thanks');
    if (!sec) return;
    var K = C.closing || {};
    var order = Array.isArray(C.order) && C.order.length === 2 ? C.order : ['bride', 'groom'];
    var names = order.map(function (k) { return String((C.couple || {})[k] || '').trim(); }).filter(Boolean);
    [['end-title', K.heading], ['end-text', K.text], ['end-names', names.join(' & ')], ['end-families', K.families], ['end-date', C.dateLong]].forEach(function (p) {
      var n = document.getElementById(p[0]);
      if (p[1]) n.textContent = String(p[1]); else n.hidden = true;
    });
    var ins = sec.querySelectorAll('.e-in');
    for (var i = 0; i < ins.length; i++) ins[i].style.setProperty('--i', i);
  }

  /* ---------- the ring ceremony: the film in the gold frame, when and where, the countdown ---------- */
  function ceremony() {
    var E = C.event || {}, D = C.date || {};
    [['event-eyebrow', E.eyebrow], ['event-title', E.title]].forEach(function (p) {
      var n = document.getElementById(p[0]);
      if (p[1]) n.textContent = String(p[1]); else n.hidden = true;
    });
    coupleFilm(E);

    var box = document.getElementById('event-details'), lines = [];
    function line(cls, text, tag) {
      var n = el(tag || 'p', 'ev ev--' + cls, text);
      n.style.setProperty('--i', lines.length);
      lines.push(n); box.appendChild(n);
      return n;
    }
    var when = [D.weekday, [D.day, D.month, D.year].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    if (when) line('when', when);
    if (D.time) line('time', D.time);
    if (E.venue || E.address) line('rule', '', 'div');
    if (E.venue) line('venue', E.venue);
    if (E.address) line('address', E.address);

    // Get directions (Google Maps)
    var q = E.mapsQuery || [E.venue, E.address].filter(Boolean).join(', ');
    if (E.mapsUrl || q) {
      var acts = line('actions', '', 'div'), a = el('a', 'ev-btn', 'Get directions');
      a.href = E.mapsUrl || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
      a.target = '_blank'; a.rel = 'noopener';
      acts.appendChild(a);
    }
    countdown();
  }

  /* the couple's film: silent, on a loop. It loads only as it comes near (so it never competes
     with the opening film), and plays only while it is on the screen: a video playing off-screen
     still keeps the phone decoding it, which shows as stutter while scrolling. Guests who asked
     their device for less motion, and a low-end phone or one saving data (DV.lite), see its first
     frame with a small play mark; a tap plays it (and only then is it downloaded). */
  function coupleFilm(E) {
    var v = document.getElementById('event-vid');
    if (!v) return;
    if (E.poster) v.poster = E.poster;
    var src = E.video, loaded = false, seen = false, chosen = false;
    if (!src) return;
    var tapOnly = DV.reduce || DV.lite, fig = v.parentNode;
    v.addEventListener('playing', function () { fig.classList.add('is-playing'); });
    v.addEventListener('pause', function () { fig.classList.remove('is-playing'); });
    function load() {
      if (loaded) return;
      loaded = true;
      var s = document.createElement('source');
      s.src = src; s.type = 'video/mp4';
      v.appendChild(s);
      v.preload = 'auto';
      try { v.load(); } catch (e) { /* ignore */ }
    }
    function play() { var p = v.play(); if (p && p.catch) p.catch(function () { /* not allowed yet */ }); }
    if (tapOnly) {
      fig.classList.add('is-tap');
      v.addEventListener('click', function () { load(); chosen = !chosen; if (chosen) play(); else v.pause(); });
    }
    if (!('IntersectionObserver' in window)) { if (!tapOnly) { load(); play(); } return; }
    // near: start loading, a screen and a half ahead
    if (!tapOnly) {
      var nearIO = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { load(); nearIO.disconnect(); }
      }, { rootMargin: '150% 0px' });
      nearIO.observe(v);
    }
    // on the screen: play; off it: pause
    new IntersectionObserver(function (en) {
      seen = en[0].isIntersecting;
      if (seen && (!tapOnly || chosen)) { load(); play(); }
      else if (!seen) v.pause();
    }, { threshold: .15 }).observe(v);
  }

  /* the countdown in the four hanging gold frames: days, hours, minutes and seconds to
     countdown.to, changing on each new second (timed to the clock's own second, so it never
     skips or doubles a number). Each number that changes fades in afresh. */
  function countdown() {
    var box = document.getElementById('countdown'), K = C.countdown || {};
    var to = K.to ? new Date(K.to).getTime() : NaN;
    if (!box || !isFinite(to)) { if (box) box.hidden = true; return; }
    var labels = Array.isArray(K.labels) && K.labels.length === 4 ? K.labels : ['Days', 'Hours', 'Minutes', 'Seconds'];
    var cells = labels.map(function (label, i) {
      var c = el('div', 'count__cell count__cell--' + i);
      var n = el('span', 'count__num', '0');
      c.appendChild(n);
      c.appendChild(el('span', 'count__label', label));
      box.appendChild(c);
      return { n: n, v: null, flip: false };
    });
    var doneLine = null;
    function set(cell, val) {
      if (cell.v === val) return;
      var first = cell.v === null;
      cell.v = val;
      cell.n.textContent = val;
      if (first || DV.reduce) return;
      // two names for the same fade, used in turn, so it starts again on every change
      cell.flip = !cell.flip;
      cell.n.style.animationName = cell.flip ? 'countA' : 'countB';
    }
    function pad(x) { return x < 10 ? '0' + x : String(x); }
    // it ticks only while it is near the screen (nothing changes on a page nobody is looking at);
    // coming back, it jumps straight to the right time
    var near = true, timer = 0;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        var was = near;
        near = en[0].isIntersecting;
        if (near && !was) { clearTimeout(timer); tick(); }
      }, { rootMargin: '25% 0px' }).observe(box);
    }
    function tick() {
      timer = 0;
      var left = Math.max(0, to - Date.now()), s = Math.floor(left / 1000);
      set(cells[0], String(Math.floor(s / 86400)));
      set(cells[1], pad(Math.floor(s / 3600) % 24));
      set(cells[2], pad(Math.floor(s / 60) % 60));
      set(cells[3], pad(s % 60));
      box.setAttribute('aria-label', Math.floor(s / 86400) + ' days, ' + (Math.floor(s / 3600) % 24) + ' hours, ' + (Math.floor(s / 60) % 60) + ' minutes to go');
      if (left <= 0) {
        if (K.done && !doneLine) { doneLine = el('p', 'count__done', K.done); box.appendChild(doneLine); }
        return;
      }
      // the next tick lands just after the next whole second
      if (near) timer = setTimeout(tick, (left % 1000) + 20);
    }
    tick();
  }

  /* ---------- the date: scratch the locket cover away ----------
     The cover is drawn on a canvas (720 × 720, scaled to the medallion's opening by the stylesheet):
     gold at once, then the locket picture over it as soon as it has loaded. Scratching rubs it out
     along the finger's path. A coarse grid keeps count of how much is gone (reading the canvas
     back is refused for pages opened straight from the disk); past half, the rest melts away. */
  function scratch() {
    var sec = document.getElementById('date'), cv = document.getElementById('medal-foil');
    var S = C.scratch || {}, D = C.date || {};
    [['medal-eyebrow', S.eyebrow], ['medal-title', S.title], ['medal-hint', S.hint]].forEach(function (p) {
      var n = document.getElementById(p[0]);
      if (p[1]) n.textContent = String(p[1]); else n.hidden = true;
    });

    // the date, under the cover
    var box = document.getElementById('medal-date'), said = [];
    [['weekday', D.weekday], ['day', D.day], ['month', [D.month, D.year].filter(Boolean).join(' ')], ['time', D.time]]
      .forEach(function (p) {
        var t = String(p[1] || '').trim();
        if (!t) return;
        box.appendChild(el('span', 'ld ld--' + p[0], t));
        said.push(t);
      });

    var revealed = false;
    function done() {
      if (revealed) return;
      revealed = true;
      sec.classList.add('is-scratched', 'is-revealed');
      cv.setAttribute('tabindex', '-1');
      cv.setAttribute('aria-label', 'The date: ' + said.join(', '));
    }
    cv.setAttribute('aria-label', 'Scratch the gold to reveal the date, or press Enter');
    cv.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); done(); }
    });

    var ctx = cv.getContext && cv.getContext('2d');
    if (!ctx) { done(); return; }
    var W = cv.width, R = W / 2;
    function layer() { var c = document.createElement('canvas'); c.width = c.height = W; return c; }

    /* Three layers, put together on the visible canvas (paint()):
       base:  the cover itself, gold straight away (so the date is never seen early), then the
              locket picture once it has loaded;
       zari:  tiny glints and little four-point stars that twinkle over it, like gold thread work;
       cut:   everything scratched so far, rubbed out of the two above. */
    var base = layer(), bctx = base.getContext('2d');
    bctx.beginPath(); bctx.arc(R, R, R, 0, 2 * Math.PI); bctx.clip();
    var g = bctx.createRadialGradient(R * .8, R * .7, R * .1, R, R, R);
    g.addColorStop(0, '#F3D58E'); g.addColorStop(.6, '#C99A45'); g.addColorStop(1, '#8E6626');
    bctx.fillStyle = g; bctx.fillRect(0, 0, W, W);
    // Use the generated gold cover: no external cover artwork required.

    var cut = layer(), cctx = cut.getContext('2d');
    cctx.lineCap = 'round'; cctx.lineJoin = 'round';

    // the zari: where each glint and star sits (inside the part of the opening that shows), how big
    // it is, and its own pace, so they flash one here, one there, never all at once
    var few = DV.mid, glints = [], k;
    function spot() {
      var a = Math.random() * 2 * Math.PI, d = Math.sqrt(Math.random()) * R * .9;
      return { x: R + Math.cos(a) * d, y: R + Math.sin(a) * d, phase: Math.random() * 6.3, pace: .8 + Math.random() * 1.6 };
    }
    for (k = 0; k < (few ? 45 : 80); k++) { var s1 = spot(); s1.size = 1.6 + Math.random() * 2.4; s1.star = false; glints.push(s1); }
    for (k = 0; k < (few ? 9 : 16); k++) { var s2 = spot(); s2.size = 9 + Math.random() * 13; s2.star = true; glints.push(s2); }

    function star(c, x, y, L, a) {
      // a soft glow, then four thin rays
      var glow = c.createRadialGradient(x, y, 0, x, y, L * .7);
      glow.addColorStop(0, 'rgba(255, 244, 205, ' + (.75 * a) + ')');
      glow.addColorStop(1, 'rgba(255, 220, 140, 0)');
      c.fillStyle = glow; c.beginPath(); c.arc(x, y, L * .7, 0, 2 * Math.PI); c.fill();
      c.fillStyle = 'rgba(255, 252, 238, ' + a + ')';
      var w = L * .13;
      c.beginPath();
      c.moveTo(x, y - L); c.quadraticCurveTo(x + w, y - w, x + L, y); c.quadraticCurveTo(x + w, y + w, x, y + L);
      c.quadraticCurveTo(x - w, y + w, x - L, y); c.quadraticCurveTo(x - w, y - w, x, y - L);
      c.fill();
    }
    function paint(t) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, W);
      ctx.drawImage(base, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < glints.length; i++) {
        var p = glints[i];
        // a quick flash, then a while dark: sin, sharpened
        var a = Math.pow(Math.max(0, Math.sin(t * p.pace + p.phase)), moving() ? 6 : 3);
        if (a < .02) continue;
        if (p.star) star(ctx, p.x, p.y, p.size * (.75 + .25 * a), a);
        else { ctx.fillStyle = 'rgba(255, 246, 214, ' + (.9 * a) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 2 * Math.PI); ctx.fill(); }
      }
      // a slow gleam across the cover, every 3.6 s, until the first scratch (drawn here rather
      // than as a moving CSS background, which the phone would repaint on every frame)
      var ph = (t % 3.6) / 3.6;
      if (moving() && ph < .55 && !sec.classList.contains('is-scratched')) {
        var gx = -W * .4 + (W * 1.8) * (ph / .55);
        ctx.save();
        ctx.translate(gx, R); ctx.rotate(-.44);
        var sh = ctx.createLinearGradient(-W * .13, 0, W * .13, 0);
        sh.addColorStop(0, 'rgba(255, 246, 214, 0)'); sh.addColorStop(.5, 'rgba(255, 246, 214, .32)'); sh.addColorStop(1, 'rgba(255, 246, 214, 0)');
        ctx.fillStyle = sh; ctx.fillRect(-W * .13, -W, W * .26, W * 2);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(cut, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }
    function now() { return (window.performance ? performance.now() : Date.now()) / 1000; }

    // twinkles about 30 times a second while the medallion is on the screen, and stops once the
    // date is revealed. A canvas redrawn on every frame keeps the whole page drawing (README,
    // "Keeping the motion smooth", rule 9), so on a modest phone (DV.mid, which DV.adapt can also
    // switch on mid-visit) and for guests who asked for less motion, the zari is drawn once and
    // stays still: still sparkling, just not moving.
    function moving() { return !DV.reduce && !DV.mid; }
    var near = false, raf = 0, last = 0;
    function tick(ms) {
      raf = 0;
      if (revealed || !near) return;
      if (!moving()) { paint(2); return; }
      if (ms - last > 32) { last = ms; paint(ms / 1000); }
      raf = requestAnimationFrame(tick);
    }
    function wake() { if (!raf && near && !revealed && moving()) raf = requestAnimationFrame(tick); }
    paint(moving() ? now() : 2);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { near = en[0].isIntersecting; wake(); }, { rootMargin: '10% 0px' }).observe(cv);
    } else { near = true; wake(); }

    // the grid that keeps count: only cells well inside the opening (the edge is under the frame)
    var N = 24, cell = W / N, seen = new Uint8Array(N * N), total = 0, gone = 0, i, j;
    function inside(ci, cj) { var dx = (ci + .5) * cell - R, dy = (cj + .5) * cell - R; return dx * dx + dy * dy < (R * .88) * (R * .88); }
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) if (inside(i, j)) total++;

    var brush = W * .075;   // the finger's radius on the canvas
    function rub(x, y) {
      var i0 = Math.max(0, Math.floor((x - brush) / cell)), i1 = Math.min(N - 1, Math.floor((x + brush) / cell));
      var j0 = Math.max(0, Math.floor((y - brush) / cell)), j1 = Math.min(N - 1, Math.floor((y + brush) / cell));
      for (var cj = j0; cj <= j1; cj++) for (var ci = i0; ci <= i1; ci++) {
        var k = cj * N + ci, dx = (ci + .5) * cell - x, dy = (cj + .5) * cell - y;
        if (!seen[k] && inside(ci, cj) && dx * dx + dy * dy <= brush * brush) { seen[k] = 1; gone++; }
      }
    }
    function stroke(x0, y0, x1, y1) {
      cctx.lineWidth = brush * 2;
      cctx.beginPath(); cctx.moveTo(x0, y0); cctx.lineTo(x1 + .01, y1); cctx.stroke();
      if (!raf) paint(moving() ? now() : 2);   // (when it isn't twinkling, show the scratch at once)
      var d = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(d / (brush / 2)));
      for (var s = 0; s <= steps; s++) rub(x0 + (x1 - x0) * s / steps, y0 + (y1 - y0) * s / steps);
      if (gone / total > .5) done();
    }

    var down = false, lx = 0, ly = 0;
    function at(e) {
      var r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * W / r.height];
    }
    cv.addEventListener('pointerdown', function (e) {
      if (revealed) return;
      e.preventDefault();
      down = true;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      sec.classList.add('is-scratched');
      var p = at(e); lx = p[0]; ly = p[1];
      stroke(lx, ly, lx, ly);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!down || revealed) return;
      var p = at(e);
      stroke(lx, ly, p[0], p[1]);
      lx = p[0]; ly = p[1];
    });
    function up() { down = false; }
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('lostpointercapture', up);

  }

  /* ---------- the film ---------- */
  // start from START, the frame film-first.webp shows, so nothing jumps when the video takes over
  function skipStill() {
    if (video.readyState >= 1 && video.currentTime < START - .05) { try { video.currentTime = START; } catch (e) { /* not loaded yet */ } }
  }

  // the names are written while the film is still playing, so when it stops they are already
  // there; from then on the page can be scrolled
  function write() {
    if (written) return;
    written = true;
    film.classList.add('is-written');
    root.classList.remove('is-locked');
    smoothScroll();
    showCard();
    // a moment after the page opens, it watches its own frames for a second and a half; if this
    // phone falls behind, it switches to the lighter version (html.mid) for the rest of the visit
    if (DV.adapt) DV.adapt(1500);
  }

  /* ---------- smooth scrolling (Lenis) ----------
     On a computer the mouse wheel glides (Lenis) instead of jumping a step at a time.
     Phones keep their own touch scrolling: it runs apart from the page's scripts at the screen's
     full rate (up to 120 frames a second) with its own glide after a flick, while Lenis would move
     the page from script, which Safari caps at 60 (30 in Low Power Mode) and which stutters
     whenever the phone is busy. Tried here with syncTouch: it was visibly less smooth on a phone
     (README, "Keeping the motion smooth on phones", rule 4). Off for guests who asked their
     device for less motion. Started once the page can be scrolled. */
  var lenis = null;
  function smoothScroll() {
    if (lenis || DV.reduce || !window.Lenis) return;
    if (!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches)) return;
    lenis = new window.Lenis({ lerp: .085, smoothWheel: true, syncTouch: false, autoRaf: true });
  }
  function timeToWrite(t) { return t >= (video.duration || 7.92) - WRITE_AT; }

  // follows the film frame by frame: the video replaces the first picture only once it is really
  // playing from START, and the names are written near the end
  function watch(now, frame) {
    if (done || written) return;
    var t = frame && frame.mediaTime !== undefined ? frame.mediaTime : video.currentTime;
    if (!rolling && !video.paused && !video.seeking && video.readyState >= 2 && t > START - .05) {
      rolling = true; film.classList.add('is-rolling');
    }
    if (rolling && timeToWrite(t)) { write(); return; }
    next();
  }
  function next() {
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(watch);
    else requestAnimationFrame(function () { watch(); });
  }

  // played to the end (keep): the video stays paused on its last frame. Skipped, or couldn't
  // play: the last frame as a picture.
  function finish(keep) {
    if (done) return;
    done = true;
    film.classList.remove('can-skip');
    try { video.pause(); } catch (e) { /* ignore */ }
    if (keep) film.classList.add('is-rolling');
    else film.classList.add('is-fallback');
    film.classList.add('is-open');
    write();
  }

  function open() {
    if (opened) return;
    opened = true;
    startSong();   // in the same tap as the film: phones allow sound only from a tap
    if (DV.reduce) { finish(false); return; }
    film.classList.add('is-playing');
    video.muted = true;
    skipStill();
    var p = video.play();
    if (p && p.catch) p.catch(function () { finish(false); });
    next();
    // A stalled video must not lock guests out of the invitation.
    setTimeout(function () { if (!done) finish(false); }, 15000);
    // Skip appears a moment after the tap (so a quick second tap doesn't skip by accident)
    setTimeout(function () { if (!done) film.classList.add('can-skip'); }, 800);
  }

  details();
  card();
  scratch();
  ceremony();
  closing();
  prepareSong();
  // every endless animation (the hint, the hand, the lanterns, the petals) pauses while its part of
  // the page is far off the screen (README, "Keeping the motion smooth", rule 6)
  if (DV.pauseOffscreen) DV.pauseOffscreen('.scroller > section, .scroller > footer');
  video.addEventListener('loadedmetadata', skipStill);
  skipStill();
  // (a backup for the frame-by-frame watch, which a busy phone can fall behind on)
  video.addEventListener('timeupdate', function () { if (rolling && timeToWrite(video.currentTime)) write(); });
  video.addEventListener('ended', function () { finish(true); });
  video.addEventListener('error', function () { if (opened) finish(false); }, true);
  document.getElementById('open').addEventListener('click', open);
  // skipped: the last frame as a picture covers the video, and the names are written at once
  document.getElementById('skip').addEventListener('click', function () { finish(false); });
})();
