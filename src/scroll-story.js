/* Scroll story. A tall [vci-story="component"] section holds a sticky view: as it scrolls, the words of
   [vci-story="statement"] fill in from faint to full. Each [vci-story="step"]'s vci-story-key names a word
   (e.g. "delight"); the matching mark (icon-morph.js, loaded first, provides vciMarks) is drawn inline before
   that word, and when the fill reaches it that step shows and its children cascade in.
   Each step gets an equal share of the scroll. Reduced motion: words still fill; no cascade. */
(function () {
  var root = document.querySelector('[vci-story="component"]');
  if (!root) return;
  var statement = root.querySelector('[vci-story="statement"]');
  var steps = Array.prototype.slice.call(root.querySelectorAll('[vci-story="step"]'));
  if (!statement || !steps.length) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FAINT = 0.2;

  // Split the statement's text into word spans; inner markup is kept, spaces stay real text.
  var words = [];
  (function walk(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType === 1) return walk(n);
      if (n.nodeType !== 3) return;
      var frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(part));
        var s = document.createElement('span');
        s.textContent = part;
        s.style.transition = 'opacity .25s linear';
        frag.appendChild(s);
        words.push(s);
      });
      n.parentNode.replaceChild(frag, n);
    });
  })(statement);

  // Draw each step's mark inline before its key word, kept on the same line, and fill it with that word.
  var SVG_NS = 'http://www.w3.org/2000/svg', marks = window.vciMarks || {};
  function keyOf(span) { return span.textContent.toLowerCase().replace(/[^a-z]/g, ''); }
  steps.forEach(function (el) {
    var k = (el.getAttribute('vci-story-key') || '').toLowerCase(), paths = marks[k];
    var i = words.findIndex(function (w) { return keyOf(w) === k; });
    if (!paths || i < 0) return;
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '-1 -1 27.56 26.56');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.style.cssText = 'height:.9em;width:auto;vertical-align:-.08em;overflow:visible;transition:opacity .25s linear';
    paths.forEach(function (d) {
      var p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    });
    words[i].parentNode.insertBefore(svg, words[i]);
    words[i].parentNode.insertBefore(document.createTextNode('\u00a0'), words[i]);
    words.splice(i, 0, svg);
  });

  // The word each step waits for, and the scroll anchors: a quick fill up to the first key word,
  // then an equal share of the scroll per step.
  var keys = steps.map(function (el) { return (el.getAttribute('vci-story-key') || '').toLowerCase(); });
  var at = keys.map(function (k) {
    for (var i = 0; i < words.length; i++) if (keyOf(words[i]) === k) return i;
    return Math.round(words.length * 0.5);
  });
  var n = steps.length, A = [[0, 0]];
  at.forEach(function (w, i) { A.push([0.1 + 0.8 * i / n, w + 1]); });
  A.push([Math.min(0.1 + 0.8 * (n - 0.5) / n, 0.95), words.length]);
  A.push([1, words.length]);
  function lit(p) {
    for (var i = 1; i < A.length; i++) {
      if (p <= A[i][0]) return A[i - 1][1] + (A[i][1] - A[i - 1][1]) * (p - A[i - 1][0]) / (A[i][0] - A[i - 1][0]);
    }
    return words.length;
  }

  // Show one step (or none before the first key word); its children cascade in.
  var shown = null;
  function show(i) {
    if (i === shown) return;
    shown = i;
    steps.forEach(function (el, j) {
      el.style.display = j === i ? '' : 'none';
      el.classList.toggle('is-current', j === i);
    });
    if (i < 0) return;
    if (!reduce && Element.prototype.animate) {
      Array.prototype.slice.call(steps[i].children).forEach(function (c, k) {
        c.animate([{ opacity: 0, transform: 'translateY(0.75rem)' }, { opacity: 1, transform: 'none' }],
          { duration: 550, delay: 120 + k * 100, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
      });
    }
  }

  var queued = false;
  function update() {
    queued = false;
    var r = root.getBoundingClientRect(), span = r.height - window.innerHeight;
    var p = span > 0 ? Math.min(Math.max(-r.top / span, 0), 1) : 1;
    var l = lit(p), cur = -1;
    words.forEach(function (w, i) { w.style.opacity = FAINT + (1 - FAINT) * Math.min(Math.max(l - i, 0), 1); });
    at.forEach(function (w, j) { if (l >= w + 1) cur = j; });
    show(cur);
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
})();
