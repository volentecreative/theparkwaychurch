/* Accordion: one [vci-accordion="highlight"] glides to the hovered or focused [vci-accordion="item"] (.is-active, .is-instant) and follows it while it opens. */
(function () {
  var hls = document.querySelectorAll('[vci-accordion="highlight"]');
  if (!hls.length) return;
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');

  Array.prototype.forEach.call(hls, function (hl) {
    var frame = hl.parentElement;
    var rows = Array.prototype.map.call(frame.querySelectorAll('[vci-accordion="trigger"]'), function (t) {
      return t.closest('[vci-accordion="item"]') || t;
    });
    if (!rows.length) return;
    var lit = null, over = null, leaveTimer = 0;

    function place(t, glide) {
      var r = t.getBoundingClientRect(), f = frame.getBoundingClientRect();
      if (glide !== null) hl.classList.toggle('is-instant', !glide || !!(reduce && reduce.matches));
      hl.style.width = r.width + 'px';
      hl.style.height = r.height + 'px';
      hl.style.transform = 'translate(' + (r.left - f.left - frame.clientLeft) + 'px,' +
        (r.top - f.top - frame.clientTop) + 'px)';
    }
    function update() {
      var t = over;
      if (t === lit) { if (t) place(t, null); return; }
      var fresh = !lit;
      lit = t;
      if (!t) { hl.classList.remove('is-active'); return; }
      place(t, !fresh);
      hl.classList.add('is-active');
    }
    function enter(t) { clearTimeout(leaveTimer); over = t; update(); }
    // wait a beat so moving to the next row glides instead of re-fading
    function leave(t) {
      if (over !== t) return;
      clearTimeout(leaveTimer);
      leaveTimer = setTimeout(function () { if (over === t) over = null; update(); }, 60);
    }

    rows.forEach(function (t) {
      t.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse' || (fine && fine.matches)) enter(t);
      });
      t.addEventListener('pointerleave', function () { leave(t); });
      t.addEventListener('focusin', function () {
        if (t.matches(':focus-visible') || t.querySelector(':focus-visible')) enter(t);
      });
      t.addEventListener('focusout', function () { leave(t); });
    });
    // While an answer opens/closes, track the row per frame with the glide off (is-instant) to match the accordion's own curve.
    // Glide returns once the row holds still for a few frames.
    var raf = 0;
    function glideBack() { if (!(reduce && reduce.matches)) hl.classList.remove('is-instant'); }
    function follow() {
      cancelAnimationFrame(raf);
      var start = Date.now(), row = lit, lastH = -1, lastY = NaN, still = 0;
      (function tick() {
        if (!lit) { glideBack(); return; }
        if (lit === row) hl.classList.add('is-instant');
        else glideBack();
        place(lit, null);
        var r = lit.getBoundingClientRect(), y = r.top - frame.getBoundingClientRect().top;
        still = Math.abs(r.height - lastH) < 0.5 && Math.abs(y - lastY) < 0.5 ? still + 1 : 0;
        lastH = r.height;
        lastY = y;
        if ((still < 4 || Date.now() - start < 120) && Date.now() - start < 2000) raf = requestAnimationFrame(tick);
        else glideBack();
      })();
    }
    frame.addEventListener('click', follow);
    addEventListener('resize', function () { if (lit) place(lit, null); });
  });
})();
