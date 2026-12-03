/* Strip drift: [vci-carousel="true"] on a row of photos (image_strip's image-strip_list). The photos drift
   slowly and continuously to the left along the arch Webflow lays out: each photo's position, size and
   height are worked out from where it is along the row: size and height follow one smooth swell that
   peaks at the middle place and runs out to just past each edge (sizes and gap measured from Webflow's
   layout), and positions are chained from the photo nearest the middle so neighbours keep Webflow's exact
   gap. A photo grows, rises and comes into focus as it nears the middle, and blurs and settles lower as it
   heads out.
   The one leaving the left edge comes back round (out of sight) to wait off the right edge.
   Extra photos carry .is-queued (display none) and wait off screen. Webflow's layout is what the Designer,
   no-script and reduced-motion visitors see. Off on phones (767px and down), where the row is a swipe
   carousel holding every photo. Eases to a stop while the row is off screen or the tab is hidden. */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var SECONDS_PER_PLACE = 18; // how long a photo takes to drift from one place to the next
  var BLUR = 8;               // px of blur a photo has at the very edge (0 in the middle)
  var phone = matchMedia('(max-width: 767px)');

  Array.prototype.forEach.call(document.querySelectorAll('[vci-carousel="true" i]'), function (list) {
    var items = Array.prototype.slice.call(list.children).filter(function (el) { return el.firstElementChild; });
    var n = items.length, pts = [], V = 0, gap = 0, on = false, seen = true;
    var t = 0, speed = 0, last = 0, raf = 0;

    function clear() {
      list.style.position = list.style.height = '';
      items.forEach(function (it) {
        ['position', 'left', 'top', 'margin', 'width', 'height', 'transform', 'display', 'zIndex', 'willChange', 'filter']
          .forEach(function (k) { it.style[k] = ''; });
        it.firstElementChild.style.height = '';
      });
    }

    // Read the places Webflow laid out, plus one waiting off each side. pts[0] is off the left,
    // pts[1..V] the visible places, pts[V+1] off the right. Needs every place filled plus one
    // photo waiting off each side.
    function measure() {
      clear();
      var box = list.getBoundingClientRect();
      var s = items.filter(function (it) { return it.offsetWidth; }).map(function (it) {
        var r = it.getBoundingClientRect();
        return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height, z: +getComputedStyle(it).zIndex || 1 };
      });
      V = s.length;
      if (V < 2 || n < V + 2) return false;
      gap = s[1].x - (s[0].x + s[0].w);
      var a = s[0], b = s[V - 1];
      pts = [{ x: a.x - a.w - gap, y: a.y, w: a.w, h: a.h, z: 0 }].concat(s, [{ x: b.x + b.w + gap, y: b.y, w: b.w, h: b.h, z: 0 }]);
      list.style.position = 'relative';
      list.style.height = box.height + 'px';
      return true;
    }

    // Size and height: one raised-cosine swell across the whole trip, 1 at the middle place and 0 at the
    // places waiting off each edge, so a photo starts growing the moment it comes into view and is still
    // shrinking as it leaves. Calibrated so the outer visible places keep Webflow's outer size (photos
    // off screen are a little smaller still). Widths, heights and how far the bottom drops all follow it.
    function swell(q) {
      var mid = (V + 1) / 2, e = Math.max(-1, Math.min(1, (q - mid) / mid));
      return 0.5 * (1 + Math.cos(Math.PI * e));
    }
    function size(q) {
      var mid = (V + 1) / 2, big = pts[Math.round(mid)], small = pts[1];
      var f1 = swell(1), f = swell(q);
      function lerp(lo, hi) { var min = (lo - f1 * hi) / (1 - f1); return min + (hi - min) * f; }
      var w = lerp(small.w, big.w), h = lerp(small.h, big.h), bottom = lerp(small.y + small.h, big.y + big.h);
      return { w: w, h: h, y: bottom - h, z: Math.round(1 + 2 * f), f: f };
    }

    // Positions: the photo nearest the middle is the anchor; it moves at a steady pace and every other
    // photo is chained off it (neighbour's width + Webflow's gap), so gaps stay exact while sizes change.
    // The pace (one place = half the two neighbouring widths + gap, at half a place either side of the
    // middle) makes the hand-over to the next anchor seamless, and the swell's symmetry keeps it smooth.
    function draw() {
      var mid = (V + 1) / 2, big = pts[Math.round(mid)];
      var qs = items.map(function (it, i) { return ((i + 1 - t) % n + n) % n; }); // 0 off left .. V+1 off right, beyond waits
      var a = 0, best = 1e9;
      qs.forEach(function (q, i) { var d = Math.abs(q - mid); if (q <= V + 1 && d < best) { best = d; a = i; } });
      var pace = size(mid + 0.5).w + gap;
      var pos = {}, sz = {};
      sz[a] = size(qs[a]);
      pos[a] = big.x + big.w / 2 + (qs[a] - mid) * pace;
      // chain right (higher q), then left
      for (var j = 1, prev = a; j < n; j++) {
        var i = (a + j) % n; if (qs[i] > V + 1 || qs[i] < qs[a]) break;
        sz[i] = size(qs[i]); pos[i] = pos[prev] + (sz[prev].w + sz[i].w) / 2 + gap; prev = i;
      }
      for (j = 1, prev = a; j < n; j++) {
        i = (a - j + n) % n; if (qs[i] > qs[a]) break;
        sz[i] = size(qs[i]); pos[i] = pos[prev] - (sz[prev].w + sz[i].w) / 2 - gap; prev = i;
      }
      items.forEach(function (it, i) {
        var s = sz[i] || size(V + 1), x = i in pos ? pos[i] - s.w / 2 : list.offsetWidth + 400; // waiting: out of sight
        it.style.width = s.w.toFixed(1) + 'px';
        it.style.height = s.h.toFixed(1) + 'px';
        it.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px,0)';
        it.style.zIndex = i in pos ? s.z : 0;
        var blur = BLUR * (1 - s.f) * (1 - s.f); // soft focus toward the edges, sharp in the middle
        it.style.filter = blur > 0.05 ? 'blur(' + blur.toFixed(2) + 'px)' : '';
      });
    }

    function frame(now) {
      raf = 0;
      var dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      var want = on && seen && !document.hidden ? 1 / SECONDS_PER_PLACE : 0;
      speed += (want - speed) * Math.min(dt * 1.5, 1); // ease in and out of motion
      t += speed * dt;
      draw();
      if (want || speed > 1e-4) raf = requestAnimationFrame(frame); else { speed = 0; last = 0; }
    }
    function go() { if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); } }

    function setup() {
      on = !phone.matches && measure();
      if (!on) { clear(); return; }
      items.forEach(function (it) {
        var img = it.querySelector('img'); if (img) img.loading = 'eager';
        it.style.position = 'absolute';
        it.style.left = it.style.top = '0';
        it.style.margin = '0';
        it.style.display = 'flex';
        it.style.willChange = 'transform';
        it.firstElementChild.style.height = '100%';
      });
      draw();
      go();
    }

    if (window.IntersectionObserver) {
      new IntersectionObserver(function (e) { seen = e[0].isIntersecting; go(); }).observe(list);
    }
    document.addEventListener('visibilitychange', go);
    if (phone.addEventListener) phone.addEventListener('change', setup);
    var rt = 0;
    addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(setup, 200); });
    setup();
  });
})();
