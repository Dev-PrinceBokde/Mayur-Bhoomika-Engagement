/* Invitation helpers: device adaptation, animation visibility, media and calendar utilities. */
(() => {
  'use strict';
  const root = document.documentElement;
  const nav = navigator, conn = nav.connection || {}, q = location.search;
  const mem = nav.deviceMemory, cores = nav.hardwareConcurrency;   /* deviceMemory: Chrome only */
  const full = /[?&]full\b/.test(q);
  const lite = !full && !!(/[?&]lite\b/.test(q) || (mem && mem <= 2) || (mem && mem <= 4 && cores && cores <= 4) ||
    conn.saveData || /(^|-)2g/.test(conn.effectiveType || ''));
  let slowBefore = false;   /* this phone already struggled earlier in the session (DV.adapt) */
  try { slowBefore = sessionStorage.getItem('dv-mid') === '1'; } catch (e) { /* storage blocked */ }
  const mid = !full && !!(lite || /[?&]mid\b/.test(q) || (mem && mem <= 4) || slowBefore);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.toggle('lite', lite);
  root.classList.toggle('mid', mid);

  const onScreen = (elements, className = 'is-near', margin = '20% 0px') => {
    const list = typeof elements === 'string' ? document.querySelectorAll(elements) : elements;
    if (!('IntersectionObserver' in window)) {
      list.forEach(el => el.classList.add(className));
      return null;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => en.target.classList.toggle(className, en.isIntersecting));
    }, { rootMargin: margin });
    list.forEach(el => io.observe(el));
    return io;
  };

  let pauseRule = false;
  const pauseOffscreen = (elements, margin = '30% 0px') => {
    if (!('IntersectionObserver' in window)) return null;
    if (!pauseRule) {
      pauseRule = true;
      const st = document.createElement('style');
      st.textContent = '.dv-paused, .dv-paused *, .dv-paused *::before, .dv-paused *::after { animation-play-state: paused !important; }';
      document.head.appendChild(st);
    }
    const list = typeof elements === 'string' ? document.querySelectorAll(elements) : elements;
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => en.target.classList.toggle('dv-paused', !en.isIntersecting));
    }, { rootMargin: margin });
    list.forEach(el => io.observe(el));
    return io;
  };

  const download = (blob, fileName) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };

  /* events: [{ uid, start, end, title, location, description }]
     start/end: a Date, a timestamp or an ISO date-time; end defaults to 3 hours after start.
     Times are written in UTC, so every phone shows them right wherever the guest lives. */
  const calendar = (events, fileName = 'celebrations', appName = 'Invitation') => {
    const stamp = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const text = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//MayurBhumika//${appName}//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    const now = stamp(Date.now());
    events.forEach((ev, i) => {
      const start = new Date(ev.start).getTime();
      if (!isFinite(start)) return;
      const end = ev.end ? new Date(ev.end).getTime() : start + 3 * 3600e3;
      lines.push('BEGIN:VEVENT',
        `UID:${ev.uid || `${start}-${i}`}@mayur-bhumika`,
        `DTSTAMP:${now}`,
        `DTSTART:${stamp(start)}`,
        `DTEND:${stamp(end)}`,
        `SUMMARY:${text(ev.title)}`);
      if (ev.location) lines.push(`LOCATION:${text(ev.location)}`);
      if (ev.description) lines.push(`DESCRIPTION:${text(ev.description)}`);
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const name = String(fileName).replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'celebrations';
    download(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }), `${name}.ics`);
  };

  const afterLoad = fn => {
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 400));
    if (document.readyState === 'complete') idle();
    else addEventListener('load', idle, { once: true });
  };

  const preloadLater = media => afterLoad(() => {
    if (!media || !media.paused || media.currentTime > 0 || media.preload === 'auto') return;
    media.preload = 'auto';
    media.load();   /* changing preload alone does not resume a download the browser has parked */
  });

  let adapting = false;
  const adapt = (delayMs = 0) => {
    if (full || reduce || adapting || root.classList.contains('mid') || /[?&](mid|lite)\b/.test(q)) return;
    adapting = true;
    setTimeout(() => {
      const gaps = [];
      let last = 0;
      const step = t => {
        if (document.hidden) return;   /* a hidden tab says nothing about the phone */
        if (last) gaps.push(t - last);
        last = t;
        if (gaps.length < 90) { requestAnimationFrame(step); return; }
        /* the screen's own rhythm (60, 90 or 120 Hz) is about the 20th-percentile gap; "late" is 1.7 times that */
        const sorted = gaps.slice().sort((a, b) => a - b), beat = sorted[Math.floor(sorted.length * .2)];
        const late = gaps.filter(g => g > beat * 1.7).length / gaps.length;
        if (late > 1 / 3) {
          root.classList.add('mid');
          try { sessionStorage.setItem('dv-mid', '1'); } catch (e) { /* storage blocked */ }
        }
      };
      requestAnimationFrame(step);
    }, delayMs);
  };

  window.DV = Object.freeze({
    lite, reduce, onScreen, pauseOffscreen, calendar, download, afterLoad, preloadLater, adapt,
    /* true from the start on a modest phone, or once DV.adapt has seen this one struggle */
    get mid() { return mid || root.classList.contains('mid'); }
  });
})();
