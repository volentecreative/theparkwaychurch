/* Strip drift: [vci-carousel="true"] on a row of photos (image_strip's image-strip_list). The photos drift
   slowly and continuously to the left along the arch Webflow lays out: each photo's position, size and
   height are worked out from where it is along the row, on a smooth curve through the places Webflow put
   the visible items, so a photo grows and rises as it nears the middle and settles lower as it heads out.
   The one leaving the left edge comes back round (out of sight) to wait off the right edge.
   Extra photos carry .is-queued (display none) and wait off screen. Webflow's layout is what the Designer,
   no-script and reduced-motion visitors see. Off on phones (767px and down), where the row is a swipe
   carousel holding every photo. Eases to a stop while the row is off screen or the tab is hidden. */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var SECONDS_PER_PLACE = 9; // how long a photo takes to drift from one place to the next
  var phone = matchMedia('(max-width: 767px)');

  Array.prototype.forEach.call(document.querySelectorAll('[vci-carousel="true" i]'), function (list) {
    var items = Array.prototype.slice.call(list.children).filter(function (el) { return el.firstElementChild; });
    var n = items.length, pts = [], V = 0, on = false, seen = true;
    var t = 0, speed = 0, last = 0, raf = 0;

    function clear() {
      list.style.position = list.style.height = '';
      items.forEach(function (it) {
        ['position', 'left', 'top', 'margin', 'width', 'height', 'transform', 'display', 'zIndex', 'willChange']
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
      var gap = s[1].x - (s[0].x + s[0].w), a = s[0], b = s[V - 1];
      pts = [{ x: a.x - a.w - gap, y: a.y, w: a.w, h: a.h, z: 0 }].concat(s, [{ x: b.x + b.w + gap, y: b.y, w: b.w, h: b.h, z: 0 }]);
      list.style.position = 'relative';
      list.style.height = box.height + 'px';
      return true;
    }

    // Catmull-Rom through the places, so speed and size change smoothly instead of kinking at each place.
    function cr(p0, p1, p2, p3, u) {
      return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
    }
    function pt(k) { return pts[Math.max(0, Math.min(pts.length - 1, k))]; }
    // q runs from 0 (off the left) to V+1 (off the right).
    function at(q) {
      var k = Math.floor(q), u = q - k, a = pt(k - 1), b = pt(k), c = pt(k + 1), d = pt(k + 2), o = {};
      ['x', 'y', 'w', 'h'].forEach(function (key) { o[key] = cr(a[key], b[key], c[key], d[key], u); });
      o.z = (u < 0.5 ? b : c).z;
      return o;
    }

    function draw() {
      items.forEach(function (it, i) {
        // Ring position: 0..V+1 is the trip across (off left .. off right); beyond that it waits off the right.
        var r = ((i + 1 - t) % n + n) % n, s = at(Math.min(r, V + 1));
        it.style.width = s.w.toFixed(1) + 'px';
        it.style.height = s.h.toFixed(1) + 'px';
        it.style.transform = 'translate3d(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px,0)';
        it.style.zIndex = s.z;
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
