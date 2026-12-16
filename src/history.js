/* History timeline (/history): [vci-history="section"] scrolls the track sideways at 768px and wider; narrower, panels stack in Webflow.
   Starts Lenis if the page loads it; sideways trackpad swipes move it only while it is on screen.
   vci-history-layout / vci-history-photo (CMS options) become .is-<option> / .is-photo-<option> on the entry and its history_ parts.
   Every photo is a polaroid (.history_image-wrapper); they get .is-tilt-1..5 in turn so neighbours lean opposite ways.
   Each entry's year ([vci-history="year"]) sits large and faint behind its text. Wide only: [vci-history="scrub"] gets one jump link per year (cloned from [vci-history="scrub-link"])
   joined by [vci-history="scrub-line"], whose first child fills with progress; the one background starts white, is paper by 1908,
   then eases toward brand-200; each .history_dot fills (.is-filled) as the progress line reaches it; text lags the track a little,
   and entries with long text (or too tall for the screen) get .is-long: their later paragraphs move to .history_content.is-more, after the photos.
   [vci-history="gap"] vci-history-after="1908" moves the gap panel after that year's entry; its era photos
   (.history_image-wrapper.is-era) get .is-shown one at a time, oldest first, as the panel crosses the screen.
   [vci-history="line-start"] marks where the line begins (the intro's date label); without it the line starts at the left edge. */
(function () {
  var LONG_TEXT = 800; // characters of body text past which an entry runs two columns
  var section = document.querySelector('[vci-history="section"]');
  if (!section) return;
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // wide layout only: is the timeline on screen?
  function sideways() {
    if (!dist) return false;
    var r = section.getBoundingClientRect();
    return r.top < innerHeight && r.bottom > 0;
  }
  if (window.Lenis && !reduce && !window.__lenis) {
    window.__lenis = new window.Lenis({
      autoRaf: true, lerp: 0.09, gestureOrientation: 'both',
      virtualScroll: function (d) { return Math.abs(d.deltaX) > Math.abs(d.deltaY) ? sideways() : true; }
    });
  } else if (!window.__lenis) {
    addEventListener('wheel', function (e) {
      if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !sideways()) return;
      e.preventDefault();
      scrollBy(0, e.deltaX);
    }, { passive: false });
  }

  function mark(attr, prefix, fallback) {
    each(section.querySelectorAll('[' + attr + ']'), function (item) {
      var v = (item.getAttribute(attr) || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (!v || v === fallback) return;
      var cls = prefix + v;
      item.classList.add(cls);
      each(item.querySelectorAll('*'), function (el) { el.classList.add(cls); });
    });
  }
  mark('vci-history-layout', 'is-', 'image-right');
  mark('vci-history-photo', 'is-photo-', 'inset-below');
  var tilt = 0;
  each(section.querySelectorAll('[vci-history="image"]'), function (w) {
    var img = w.querySelector('img');
    if (!img || img.classList.contains('w-dyn-bind-empty') || !img.getAttribute('src')) return w.classList.add('is-empty');
    if (!w.closest('.is-intro, .is-full-image, [vci-history="gap"]')) w.classList.add('is-tilt-' + (tilt++ % 5 + 1));
  });

  // the gap panel sits after the entry whose year it names
  each(section.querySelectorAll('[vci-history="gap"]'), function (gap) {
    var after = (gap.getAttribute('vci-history-after') || '').trim();
    each(section.querySelectorAll('[vci-history="item"]'), function (it) {
      var y = it.querySelector('[vci-history="year"]');
      if (y && after && y.textContent.trim() === after) it.after(gap);
    });
  });

  var track = section.querySelector('[vci-history="track"]');
  var bar = section.querySelector('[vci-history="progress"]');
  var hint = section.querySelector('[vci-history="hint"]');
  var frame = track && track.closest('[vci-history="sticky"]');
  if (!track || !frame) return;
  var wide = matchMedia('(min-width: 768px)'), dist = 0, queued = false;
  var line = track.querySelector('[vci-history="line"]');
  var path = line && line.querySelector('path:not([vci-history])');
  // brand-green progress path, drawn up to mid-screen
  var prog = line && line.querySelector('[vci-history="line-progress"]');
  var progLen = 0, progXs = [], SAMPLES = 400;
  var items = Array.prototype.slice.call(track.querySelectorAll('[vci-history="item"]'));
  var gaps = Array.prototype.slice.call(track.querySelectorAll('[vci-history="gap"]'));
  var scrub = section.querySelector('[vci-history="scrub"]'), links = [];
  // year stops: { x: entry's centre in the track, year, link, left edge }; "Today" counts to this year
  var stops = [];
  // marker dots: { el, x: centre in the track }; filled once the progress line reaches them
  var dots = [];
  var css = getComputedStyle(document.documentElement);
  var paper = rgb(css.getPropertyValue('--brand--brand-paper')), sage = rgb(css.getPropertyValue('--brand--brand-200')), white = rgb(css.getPropertyValue('--white'));
  var scrubLine = scrub && scrub.querySelector('[vci-history="scrub-line"]'), scrubFill = scrubLine && scrubLine.firstElementChild;
  function mix(a, b, t) { return a.map(function (c, i) { return Math.round(c + (b[i] - c) * t); }); }
  function rgb(hex) { hex = hex.trim().replace('#', ''); if (hex.length === 3) hex = hex.replace(/./g, '$&$&'); return hex.length === 6 ? [0, 2, 4].map(function (i) { return parseInt(hex.substr(i, 2), 16); }) : null; }

  var tpl = scrub && scrub.querySelector('[vci-history="scrub-link"]');
  if (tpl) {
    tpl.remove();
    items.forEach(function (it) {
      var h = it.querySelector('[vci-history="year"]');
      var label = h && h.textContent.trim();
      if (!label) return;
      var a = tpl.cloneNode(true);
      var txt = a.querySelector('[vci-history="scrub-year"]') || a;
      txt.textContent = label;
      a.setAttribute('aria-label', 'Jump to ' + label);
      a.addEventListener('click', function (e) {
        e.preventDefault();
        if (!dist) return it.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
        var y = section.getBoundingClientRect().top + scrollY + Math.min(Math.max(it.offsetLeft + it.offsetWidth / 2 - frame.clientWidth / 2, 0), dist);
        if (window.__lenis) window.__lenis.scrollTo(y); else scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
      });
      scrub.appendChild(a);
      links.push({ el: a, item: it, label: label });
    });
  }

  // Draws the path through every year dot, with rounded 90° turns at panel edges; .is-drawn hides the stand-in line.
  function drawLine() {
    if (!path) return;
    // a dot fewer than MIN_STEP px off the line is nudged onto it, so the line never makes a tiny bump;
    // larger offsets become a real step with corners of at least MIN_STEP / 2
    var dotEls = track.querySelectorAll('[vci-history="dot"]');
    each(dotEls, function (dot) { dot.style.translate = ''; });
    if (!wide.matches) { track.classList.remove('is-drawn'); return; }
    var t = track.getBoundingClientRect(), R = 24, MIN_STEP = 32, cy = null, d = '';
    // [vci-history="line-start"] (the intro's "1904 – Today"): the line begins just past it instead of at the left edge
    var start = track.querySelector('[vci-history="line-start"]'), sr = start && start.getBoundingClientRect();
    if (sr && sr.width) { cy = sr.top + sr.height / 2 - t.top; d = 'M' + (sr.right - t.left + 16).toFixed(1) + ' ' + cy.toFixed(1); }
    each(dotEls, function (dot) {
      var r = dot.getBoundingClientRect();
      if (!r.width) return;
      var panel = dot.closest('[vci-history="item"], [vci-history="gap"]').getBoundingClientRect();
      var x = r.left + r.width / 2 - t.left, y = r.top + r.height / 2 - t.top, edge = panel.left - t.left;
      if (cy !== null && Math.abs(y - cy) < MIN_STEP) { dot.style.translate = '0 ' + (cy - y).toFixed(1) + 'px'; y = cy; }
      if (cy === null) { d = 'M0 ' + y.toFixed(1); }
      else if (Math.abs(y - cy) > 1) {
        var s = y > cy ? 1 : -1, k = Math.min(R, Math.abs(y - cy) / 2);
        d += ' L' + (edge - k).toFixed(1) + ' ' + cy.toFixed(1) +
          ' Q' + edge.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + edge.toFixed(1) + ' ' + (cy + s * k).toFixed(1) +
          ' L' + edge.toFixed(1) + ' ' + (y - s * k).toFixed(1) +
          ' Q' + edge.toFixed(1) + ' ' + y.toFixed(1) + ' ' + (edge + k).toFixed(1) + ' ' + y.toFixed(1);
      }
      d += ' L' + x.toFixed(1) + ' ' + y.toFixed(1);
      cy = y;
    });
    if (cy === null) return;
    d += ' L' + t.width.toFixed(1) + ' ' + cy.toFixed(1);
    path.setAttribute('d', d);
    track.classList.add('is-drawn');
    if (prog) {
      prog.setAttribute('d', d);
      progLen = prog.getTotalLength();
      progXs = [];
      for (var i = 0; i <= SAMPLES; i++) progXs.push(prog.getPointAtLength(progLen * i / SAMPLES).x);
      prog.style.strokeDasharray = progLen + ' ' + progLen;
      progress(0);
    }
  }
  // Length where the line reaches x (x rises with length).
  function progress(x) {
    if (!prog || !progLen) return;
    var lo = 0, hi = SAMPLES;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (progXs[mid] < x) lo = mid + 1; else hi = mid; }
    // interpolate so the stroke doesn't jump per sample
    var f = lo;
    if (lo > 0 && progXs[lo] > progXs[lo - 1]) f = lo - 1 + Math.min(Math.max((x - progXs[lo - 1]) / (progXs[lo] - progXs[lo - 1]), 0), 1);
    progTarget = progLen * f / SAMPLES;
    if (!progRaf) progRaf = requestAnimationFrame(progStep);
  }
  // Ease toward the target so vertical turns draw over a few frames.
  var progCur = 0, progTarget = 0, progRaf = 0;
  function progStep() {
    progRaf = 0;
    var dlt = progTarget - progCur;
    progCur = Math.abs(dlt) < 0.5 ? progTarget : progCur + dlt * (reduce ? 1 : 0.18);
    prog.style.strokeDashoffset = (progLen - progCur).toFixed(1);
    if (progCur !== progTarget) progRaf = requestAnimationFrame(progStep);
  }

  function measure() {
    if (!wide.matches) {
      section.style.height = track.style.transform = '';
      section.style.removeProperty('--brand--brand-paper');
      items.forEach(function (it) { setLong(it, false); drift(it, 0); });
      gaps.forEach(function (g) { drift(g, 0); });
      if (bar) bar.style.transform = '';
      dist = 0;
      drawLine();
      return;
    }
    // long entries flow their text in two columns: anything with a lot of body
    // text, plus anything whose text would not fit the frame at this height
    items.forEach(function (it) { setLong(it, false); drift(it, 0); });
    items.forEach(function (it) {
      var c = it.querySelector('[vci-history="content"]'), b = it.querySelector('[vci-history="body"]'), cs = getComputedStyle(it);
      var wordy = b && b.textContent.trim().length > LONG_TEXT;
      if (wordy || (c && c.offsetHeight > it.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom))) setLong(it, true);
    });
    dist = Math.max(0, track.scrollWidth - frame.clientWidth);
    section.style.height = frame.offsetHeight + dist + 'px';
    drawLine();
    var tr = track.getBoundingClientRect();
    dots = Array.prototype.map.call(track.querySelectorAll('[vci-history="dot"]'), function (d) {
      var r = d.getBoundingClientRect();
      return { el: d, x: r.left + r.width / 2 - tr.left };
    });
    var now = new Date().getFullYear();
    stops = links.length ? links.map(function (l) {
      var n = parseInt(l.label, 10);
      return { x: l.item.offsetLeft + l.item.offsetWidth / 2, left: l.item.offsetLeft, year: isNaN(n) ? now : n, link: l.el };
    }) : [];
    // the scrubber line runs from the first dot to the last
    if (scrubLine && links.length > 1) {
      var sr = scrub.getBoundingClientRect(), dx = function (l) { var r = (l.el.querySelector('[vci-history="scrub-dot"]') || l.el).getBoundingClientRect(); return r.left + r.width / 2 - sr.left; };
      var x0 = dx(links[0]), x1 = dx(links[links.length - 1]);
      scrubLine.style.left = x0 + 'px';
      scrubLine.style.width = (x1 - x0) + 'px';
    }
    update();
  }
  function setLong(it, on) {
    if (!on) split(it, false);
    it.classList.toggle('is-long', on);
    each(it.querySelectorAll('*'), function (el) { el.classList.toggle('is-long', on); });
    if (on) split(it, true);
  }
  // long entries: the second half of the paragraphs moves to .history_content.is-more, which sits after the photos
  function split(it, on) {
    var b = it.querySelector('[vci-history="body"]');
    if (!on) {
      if (it.__more) { each(it.__more.querySelectorAll('[vci-history="body"] > *'), function (el) { b.appendChild(el); }); it.__more.remove(); it.__more = null; }
      return;
    }
    if (it.__more || !b || b.children.length < 2) return;
    var ps = Array.prototype.slice.call(b.children), half = b.textContent.length / 2, run = 0, at = ps.length - 1;
    for (var i = 0; i < ps.length - 1; i++) { run += ps[i].textContent.length; if (run >= half) { at = i + 1; break; } }
    var more = document.createElement('div'), body = document.createElement('div');
    more.className = 'history_content is-more';
    body.className = 'history_body w-richtext';
    ps.slice(at).forEach(function (el) { body.appendChild(el); });
    more.appendChild(body);
    it.appendChild(more);
    it.__more = more;
  }
  // text lags the track a little and its big year lags more; photos run ahead of it, and each photo stacked above another runs further ahead
  function drift(it, o) {
    each(it.querySelectorAll('[vci-history="content"]'), function (text) { text.style.translate = o ? (o * -24).toFixed(1) + 'px 0' : ''; });
    // the big faint year sits furthest back: it lags more than the text it belongs to
    var year = it.querySelector('[vci-history="year"]');
    if (year) year.style.translate = o ? (o * -96).toFixed(1) + 'px 0' : '';
    each(it.querySelectorAll('[vci-history="image"]'), function (w, i) {
      w.style.translate = o ? (o * (48 + i * 40)).toFixed(1) + 'px 0' : '';
    });
  }
  function update() {
    queued = false;
    if (!dist) return;
    var p = Math.min(Math.max(-section.getBoundingClientRect().top / dist, 0), 1);
    track.style.transform = 'translate3d(' + (-p * dist).toFixed(1) + 'px,0,0)';
    if (bar) bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    if (hint && !scrub) hint.classList.toggle('is-done', p > 0.97);
    var mid = p * dist + frame.clientWidth / 2, vw = frame.clientWidth;
    progress(mid);
    dots.forEach(function (d) { d.el.classList.toggle('is-filled', mid >= d.x); });
    if (paper && sage) {
      // one background: white at the top, paper by the time 1908 reaches mid-screen, then easing toward sage
      var s1 = stops[1], tone;
      if (white && s1) {
        var tan = Math.min(Math.max((mid - vw / 2) / (s1.left - vw / 2), 0), 1);
        var on2 = Math.min(Math.max((mid - s1.left) / (dist + vw / 2 - s1.left), 0), 1);
        tone = tan < 1 ? mix(white, paper, tan) : mix(paper, sage, on2);
      } else tone = mix(paper, sage, p);
      section.style.setProperty('--brand--brand-paper', 'rgb(' + tone.join(',') + ')');
    }
    // era photos stack in one by one, oldest first, as the gap panel crosses the screen, so the pile grows with the years
    gaps.forEach(function (g) {
      var gx = g.offsetLeft - p * dist, photos = g.querySelectorAll('[vci-history="image"]'), n = photos.length;
      var f = Math.min(Math.max((vw * 0.95 - gx) / (vw * 0.45 + g.offsetWidth * 0.5), 0), 1);
      var count = gx + g.offsetWidth < 0 ? n : Math.round(f * n);
      if (count === g.__count) return;
      g.__count = count;
      each(photos, function (ph, i) { ph.classList.toggle('is-shown', i < count); });
    });
    if (!reduce) items.concat(gaps).forEach(function (it) {
      var x = it.offsetLeft - p * dist;
      if (x > vw || x + it.offsetWidth < 0) return;
      drift(it, Math.min(Math.max((x + it.offsetWidth / 2 - vw / 2) / vw, -1), 1));
    });
    if (stops.length) {
      var i = 0;
      while (i < stops.length - 1 && stops[i + 1].x <= mid) i++;
      var a = stops[i], b = stops[i + 1] || a, f = b.x > a.x ? Math.min(Math.max((mid - a.x) / (b.x - a.x), 0), 1) : 0;
      var on = mid < a.left ? -1 : f > 0.5 ? i + 1 : i;
      if (scrubFill) scrubFill.style.transform = 'scaleX(' + (mid < a.x ? 0 : (i + f) / Math.max(stops.length - 1, 1)).toFixed(4) + ')';
      stops.forEach(function (s, k) {
        each(s.link.querySelectorAll('[vci-history="scrub-dot"]'), function (el) { el.classList.toggle('is-past', k <= on); });
        s.link.classList.toggle('is-active', k === on);
        each(s.link.querySelectorAll('*'), function (el) { el.classList.toggle('is-active', k === on); });
        if (k === on) s.link.setAttribute('aria-current', 'step'); else s.link.removeAttribute('aria-current');
      });
    }
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }

  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', measure);
  if (wide.addEventListener) wide.addEventListener('change', measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(track); // images loading change its width
  measure();
})();
