/* Scroll story. A tall [vci-story="component"] section holds a sticky view: as it scrolls, the words (and inline
   icons) of [vci-story="statement"] fill in from faint to full. Each [vci-story="step"]'s vci-story-key names a
   word (e.g. "delight"). Until the fill reaches the first step's word the statement sits centered on its own;
   then each word glides to its place in the left column and the steps appear on the right, each taking over,
   its children cascading in, when the fill reaches its word. Each step gets an equal share of the scroll.
   Reduced motion: words still fill; no glide or cascade. */
(function () {
  var root = document.querySelector('[vci-story="component"]');
  if (!root) return;
  var statement = root.querySelector('[vci-story="statement"]');
  var steps = Array.prototype.slice.call(root.querySelectorAll('[vci-story="step"]'));
  if (!statement || !steps.length) return;
  var column = steps[0].parentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FAINT = 0.2;

  // Split the statement into units: each word becomes a span, each inline svg counts as one unit.
  var units = [];
  function fade(el) {
    el.style.transition = 'opacity .25s linear';
    el.style.display = 'inline-block'; // so each word can glide on its own
    units.push(el);
  }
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

  // The unit each step waits for, and the scroll anchors: a centered fill up to the first step's word,
  // then an equal share of the scroll per step.
  function word(el) { return el.textContent.toLowerCase().replace(/[^a-z]/g, ''); }
  var at = steps.map(function (el) {
    var k = (el.getAttribute('vci-story-key') || '').toLowerCase();
    for (var i = 0; i < units.length; i++) if (word(units[i]) === k) return i;
    return Math.round(units.length * 0.5);
  });
  var n = steps.length, A = [[0, 0]];
  at.forEach(function (u, i) { A.push([0.2 + 0.75 * i / n, u + 1]); });
  A.push([Math.min(0.2 + 0.75 * (n - 0.5) / n, 0.95), units.length]);
  A.push([1, units.length]);
  function lit(p) {
    for (var i = 1; i < A.length; i++) {
      if (p <= A[i][0]) return A[i - 1][1] + (A[i][1] - A[i - 1][1]) * (p - A[i - 1][0]) / (A[i][0] - A[i - 1][0]);
    }
    return units.length;
  }

  // Centered on its own, or split into columns. Each word glides from where it was to where it lands.
  var split = null;
  function layout(on) {
    if (on === split) return;
    var glide = split !== null && !reduce && Element.prototype.animate;
    var from = glide && units.map(function (u) { return u.getBoundingClientRect(); });
    split = on;
    column.style.display = on ? '' : 'none';
    statement.style.textAlign = on ? '' : 'center';
    statement.style.maxWidth = on ? '' : '22em';
    statement.style.marginInline = on ? '' : 'auto';
    if (!glide) return;
    units.forEach(function (u, i) {
      var to = u.getBoundingClientRect(), dx = from[i].left - to.left, dy = from[i].top - to.top;
      if (dx || dy) u.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
        { duration: 700, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
  }

  // Show one step (or none while centered); its children cascade in (not on first paint).
  var shown = null;
  function show(i) {
    if (i === shown) return;
    var first = shown === null;
    shown = i;
    steps.forEach(function (el, j) {
      el.style.display = j === i ? '' : 'none';
      el.classList.toggle('is-current', j === i);
    });
    if (first || i < 0 || reduce || !Element.prototype.animate) return;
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
    var l = lit(p), cur = -1;
    units.forEach(function (u, i) { u.style.opacity = FAINT + (1 - FAINT) * Math.min(Math.max(l - i, 0), 1); });
    at.forEach(function (u, j) { if (l >= u + 1) cur = j; });
    layout(cur >= 0);
    show(cur);
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
})();
