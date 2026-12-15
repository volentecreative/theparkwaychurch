/* Scroll-driven icon morph. A sticky <svg vci-morph="icon"> tweens between the mission marks as the centres of
   [vci-morph="item"][vci-morph-shape="delight|display|declare"] blocks pass the middle of the screen.
   Each item is a full screen tall with its text centred, so a shape is whole while its text sits mid-screen and
   tweens to the next as the next block's text comes up.
   The svg needs as many <path> children as the shapes have (two). Snaps instead of tweening for reduced motion. */
(function () {
  var SHAPES = {
    delight: [
      'M4.4,15.97C1.07,12.64-.17,7.85,1.08,3.18l.44-1.66,1.66-.44c1.18-.32,2.38-.48,3.58-.48,1.86,0,3.7.4,5.38,1.15,1.67-.75,3.51-1.15,5.37-1.15,1.2,0,2.41.16,3.59.48l1.65.44.45,1.66c1.25,4.68.01,9.46-3.32,12.79l-7.74,7.74L4.4,15.97Z',
      'M7.18,13.19c-2.2-2.2-3.090-5.32-2.43-8.45.66-.14,1.34-.21,2.01-.21,1.3,0,2.6.28,3.76.8l1.62.73,1.61-.73c1.17-.52,2.47-.8,3.76-.8.67,0,1.35.07,2.02.22.66,3.12-.23,6.24-2.43,8.44l-4.96,4.96L7.18,13.19Z'
    ],
    display: [
      'M19.4,10.95c3.49,2.12,5.56,5.88,5.56,10.11v.73s-.64.37-.64.37c-3.66,2.11-7.96,2.19-11.54.23h0c-3.59,1.96-7.880,1.88-11.54-.23l-.64-.37v-.73c0-4.24,2.08-8,5.57-10.12h0c.1-4.09,2.31-7.76,5.98-9.88l.63-.37.64.37c3.66,2.12,5.88,5.8,5.97,9.88h0Z',
      'M12.78,5.41c1.67,1.44,2.63,3.42,2.68,5.62l.05,2.05,1.77,1.18.08.05c1.88,1.14,3.11,2.96,3.52,5.12-.84.29-1.72.44-2.59.44-1.27,0-2.49-.31-3.62-.93l-1.9-1.04-1.9,1.05c-1.11.61-2.33.92-3.6.92-.87,0-1.74-.15-2.59-.44.41-2.16,1.65-3.98,3.53-5.12l1.9-1.15v-2.22C10.15,8.81,11.11,6.84,12.78,5.41Z'
    ],
    declare: [
      'M21.88,12.16c1.79-2.95,2.31-6.56,1.37-10.11l-.21-.77-.78-.21c-3.55-.95-7.15-.43-10.1,1.37C9.21.64,5.6.12,2.05,1.07l-.77.21-.21.77c-.95,3.55-.43,7.16,1.37,10.11C.64,15.11.12,18.71,1.07,22.26l.21.78.77.21c3.55.95,7.16.42,10.11-1.37,2.95,1.79,6.55,2.31,10.1,1.37l.78-.21.21-.78C24.2,18.71,23.67,15.11,21.88,12.16Z',
      'M5.56,19.78c-.32,0-.65-.02-.97-.05-.21-1.96.2-3.88,1.21-5.53l1.24-2.04-1.24-2.05c-1.01-1.65-1.42-3.57-1.22-5.53.33-.03.65-.05.98-.05,1.62,0,3.2.44,4.550,1.27l2.05,1.24,2.04-1.24c1.36-.83,2.93-1.27,4.56-1.27.32,0,.64.02.97.05.2,1.96-.21,3.88-1.21,5.53l-1.25,2.05,1.25,2.04c1,1.65,1.42,3.57,1.21,5.53-.32.03-.65.05-.97.05h0c-1.63,0-3.2-.44-4.56-1.26l-2.04-1.25-2.05,1.25C8.76,19.35,7.18,19.78,5.56,19.78Z'
    ]
  };
  var N = 160; // sample points per path
  var SVG_NS = 'http://www.w3.org/2000/svg';

  // Sample each shape into N evenly spaced points per path, in an offscreen svg so lengths resolve.
  var probe, sampled;
  // Even samples miss the corners and cut across them, so sample densely, find the sharp turns, and pin the
  // nearest even sample to each exact corner. Keeps the point count equal across shapes (needed to tween).
  var DENSE = 1600, K = 4, CORNER = Math.PI / 6; // 30 degrees
  function sample(d) {
    var p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    probe.appendChild(p);
    var len = p.getTotalLength(), pts = [], dense = [], i;
    for (i = 0; i < N; i++) { var q = p.getPointAtLength(len * i / N); pts.push([q.x, q.y]); }
    for (i = 0; i < DENSE; i++) { var r = p.getPointAtLength(len * i / DENSE); dense.push([r.x, r.y]); }
    probe.removeChild(p);
    function turn(j) {
      var a = dense[(j - K + DENSE) % DENSE], b = dense[j], c = dense[(j + K) % DENSE];
      var ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
      var m = Math.hypot(ux, uy) * Math.hypot(vx, vy);
      return m ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / m))) : 0;
    }
    var angles = [];
    for (i = 0; i < DENSE; i++) angles.push(turn(i));
    var pinned = {};
    for (i = 0; i < DENSE; i++) {
      if (angles[i] < CORNER) continue;
      var peak = true;
      for (var o = 1; o <= K && peak; o++) {
        if (angles[(i + o) % DENSE] > angles[i] || angles[(i - o + DENSE) % DENSE] >= angles[i]) peak = false;
      }
      if (!peak) continue;
      var j = Math.round(i * N / DENSE) % N;
      if (pinned[j]) j = pinned[(j + 1) % N] ? (j - 1 + N) % N : (j + 1) % N;
      pinned[j] = true;
      pts[j] = dense[i];
    }
    return pts;
  }
  function sampleAll() {
    if (sampled) return sampled;
    probe = document.createElementNS(SVG_NS, 'svg');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.appendChild(probe);
    sampled = {};
    Object.keys(SHAPES).forEach(function (k) { sampled[k] = SHAPES[k].map(sample); });
    document.body.removeChild(probe);
    return sampled;
  }

  // Rotate (and maybe reverse) b's points so each lands near its partner in a: keeps the tween from twisting.
  function align(a, b) {
    var best = null, bestCost = Infinity;
    [b, b.slice().reverse()].forEach(function (seq) {
      for (var off = 0; off < N; off++) {
        var cost = 0;
        for (var i = 0; i < N; i++) {
          var p = seq[(i + off) % N], dx = p[0] - a[i][0], dy = p[1] - a[i][1];
          cost += dx * dx + dy * dy;
          if (cost >= bestCost) break;
        }
        if (cost < bestCost) { bestCost = cost; best = { seq: seq, off: off }; }
      }
    });
    var out = [];
    for (var i = 0; i < N; i++) out.push(best.seq[(i + best.off) % N]);
    return out;
  }
  function toPath(pts) {
    var d = 'M' + pts[0][0].toFixed(2) + ',' + pts[0][1].toFixed(2);
    for (var i = 1; i < N; i++) d += 'L' + pts[i][0].toFixed(2) + ',' + pts[i][1].toFixed(2);
    return d + 'Z';
  }
  // Returns draw(a, b, t): the svg's paths tweened t of the way from shape order[a] to order[b].
  function makeMorph(icon, order) {
    var all = sampleAll(), frames = [], lastKey = '';
    var targets = Array.prototype.slice.call(icon.querySelectorAll('path'));
    order.forEach(function (key, idx) {
      var paths = all[key] || all[order[0]];
      frames.push(idx === 0 ? paths : paths.map(function (pts, pi) { return align(frames[idx - 1][pi], pts); }));
    });
    return function draw(a, b, t) {
      var key = a + ':' + b + ':' + t.toFixed(3);
      if (key === lastKey) return;
      lastKey = key;
      targets.forEach(function (path, pi) {
        var A = frames[a][pi], B = frames[b][pi], pts = [];
        for (var i = 0; i < N; i++) pts.push([A[i][0] + (B[i][0] - A[i][0]) * t, A[i][1] + (B[i][1] - A[i][1]) * t]);
        path.setAttribute('d', toPath(pts));
      });
    };
  }
  window.vciMarks = SHAPES; // scroll-story.js draws the marks inline

  var icon = document.querySelector('[vci-morph="icon"]');
  var items = Array.prototype.slice.call(document.querySelectorAll('[vci-morph="item"]'));
  if (!icon || items.length < 2) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var draw = makeMorph(icon, items.map(function (el) { return el.getAttribute('vci-morph-shape'); }));
  function ease(t) { return t * t * (3 - 2 * t); }
  function setCurrent(i) {
    items.forEach(function (el, j) { el.classList.toggle('is-current', j === i); });
  }

  var queued = false;
  function update() {
    queued = false;
    var mid = window.innerHeight / 2;
    var tops = items.map(function (el) { var r = el.getBoundingClientRect(); return r.top + r.height / 2; });
    var i = 0;
    while (i < tops.length - 1 && mid > tops[i + 1]) i++;
    var t = 0;
    if (i < tops.length - 1 && mid > tops[i]) t = (mid - tops[i]) / (tops[i + 1] - tops[i]);
    t = Math.min(Math.max(t, 0), 1);
    var nearest = t < 0.5 ? i : Math.min(i + 1, tops.length - 1);
    setCurrent(nearest);
    if (reduce) draw(nearest, nearest, 0);
    else draw(i, Math.min(i + 1, tops.length - 1), ease(t));
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
})();
