/* Scroll story. A tall [vci-story="component"] section holds a sticky view: as it scrolls, the words (and inline
   icons) of [vci-story="statement"] fill in from faint to full. Each [vci-story="step"]'s vci-story-key names a
   word (e.g. "delight"); the first step shows from the start, and each later one takes over, its children
   cascading in, when the fill reaches its word. Each step gets an equal share of the scroll.
   Reduced motion: words still fill; no cascade. */
(function () {
  var root = document.querySelector('[vci-story="component"]');
  if (!root) return;
  var statement = root.querySelector('[vci-story="statement"]');
  var steps = Array.prototype.slice.call(root.querySelectorAll('[vci-story="step"]'));
  if (!statement || !steps.length) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FAINT = 0.2;

  // Split the statement into units: each word becomes a span, each inline svg counts as one unit.
  var units = [];
  function fade(el) { el.style.transition = 'opacity .25s linear'; units.push(el); }
  (function walk(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType === 1) return n.tagName.toLowerCase() === 'svg' ? fade(n) : walk(n);
      if (n.nodeType !== 3) return;
      var frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(part));
        var s = document.createElement('span');
        s.textContent = part;
        frag.appendChild(s);
        fade(s);
      });
      n.parentNode.replaceChild(frag, n);
    });
  })(statement);

  // The unit each step waits for, and the scroll anchors: a quick fill up to the second step's word,
  // then an equal share of the scroll per step.
  function word(el) { return el.textContent.toLowerCase().replace(/[^a-z]/g, ''); }
  var at = steps.map(function (el) {
    var k = (el.getAttribute('vci-story-key') || '').toLowerCase();
    for (var i = 0; i < units.length; i++) if (word(units[i]) === k) return i;
    return Math.round(units.length * 0.5);
  });
  var n = steps.length, A = [[0, 0]];
  at.forEach(function (u, i) { A.push([0.05 + 0.85 * i / n, u + 1]); });
  A.push([Math.min(0.05 + 0.85 * (n - 0.5) / n, 0.95), units.length]);
  A.push([1, units.length]);
  function lit(p) {
    for (var i = 1; i < A.length; i++) {
      if (p <= A[i][0]) return A[i - 1][1] + (A[i][1] - A[i - 1][1]) * (p - A[i - 1][0]) / (A[i][0] - A[i - 1][0]);
    }
    return units.length;
  }

  // Show one step; its children cascade in (not on first paint).
  var shown = null;
  function show(i) {
    if (i === shown) return;
    var first = shown === null;
    shown = i;
    steps.forEach(function (el, j) {
      el.style.display = j === i ? '' : 'none';
      el.classList.toggle('is-current', j === i);
    });
    if (first || reduce || !Element.prototype.animate) return;
    Array.prototype.slice.call(steps[i].children).forEach(function (c, k) {
      c.animate([{ opacity: 0, transform: 'translateY(0.75rem)' }, { opacity: 1, transform: 'none' }],
        { duration: 550, delay: 120 + k * 100, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
    });
  }

  var queued = false;
  function update() {
    queued = false;
    var r = root.getBoundingClientRect(), span = r.height - window.innerHeight;
    var p = span > 0 ? Math.min(Math.max(-r.top / span, 0), 1) : 1;
    var l = lit(p), cur = 0;
    units.forEach(function (u, i) { u.style.opacity = FAINT + (1 - FAINT) * Math.min(Math.max(l - i, 0), 1); });
    at.forEach(function (u, j) { if (l >= u + 1) cur = j; });
    show(cur);
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
})();
