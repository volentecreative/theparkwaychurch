/* Strip carousel: [vci-carousel="true"] on a row of photos (image_strip's image-strip_list). Every few
   seconds each photo eases one place to the left, taking on the size and height of the place it moves
   into, so a photo grows as it reaches the middle and settles lower as it heads out. The one leaving the
   left edge slips round (out of sight) to wait off the right edge; the next queued photo slides in.
   The places come from the Webflow layout: whatever items are showing at this breakpoint (five on desktop,
   three on tablet) are measured where Webflow put them; extra photos carry .is-queued (display none) and
   wait off screen. Webflow's layout is what the Designer, no-script and reduced-motion visitors see.
   Off on phones (767px and down), where the row is a swipe carousel holding every photo. Pauses while the
   row is off screen, the tab is hidden, or the pointer is over it. */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var MOVE = 2400;  // ms for one step
  var HOLD = 4200;  // ms resting between steps
  var EASE = 'cubic-bezier(.65,0,.35,1)'; // slow start, slow finish
  var phone = matchMedia('(max-width: 767px)');

  Array.prototype.forEach.call(document.querySelectorAll('[vci-carousel="true" i]'), function (list) {
    var items = Array.prototype.slice.call(list.children).filter(function (el) { return el.firstElementChild; });
    var slots = [], offL, offR, n = items.length, shift = 0, on = false, timer = 0;
    var seen = true, hover = false;

    function clear() {
      list.style.position = list.style.height = '';
      items.forEach(function (it) {
        ['position', 'left', 'top', 'margin', 'width', 'height', 'transform', 'display', 'zIndex', 'transition', 'willChange']
          .forEach(function (k) { it.style[k] = ''; });
        it.firstElementChild.style.height = '';
      });
    }

    // Read the places Webflow laid out. Returns false when there are too few photos to cycle
    // (need every place filled plus one waiting off each side).
    function measure() {
      clear();
      var box = list.getBoundingClientRect();
      slots = items.filter(function (it) { return it.offsetWidth; }).map(function (it) {
        var r = it.getBoundingClientRect();
        return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height, z: getComputedStyle(it).zIndex };
      });
      if (slots.length < 2 || n < slots.length + 2) return false;
      var gap = slots[1].x - (slots[0].x + slots[0].w), a = slots[0], b = slots[slots.length - 1];
      offL = { x: a.x - a.w - gap, y: a.y, w: a.w, h: a.h, z: 0 };
      offR = { x: b.x + b.w + gap, y: b.y, w: b.w, h: b.h, z: 0 };
      list.style.position = 'relative';
      list.style.height = box.height + 'px';
      return true;
    }

    // Ring position p: 0..V-1 are the places on screen, n-1 waits off the left, the rest off the right.
    function place(p) { return p < slots.length ? slots[p] : p === n - 1 ? offL : offR; }
    function pos(i) { return ((i - shift) % n + n) % n; }

    function draw(animate) {
      items.forEach(function (it, i) {
        var p = pos(i), s = place(p), prev = place(((p + 1) % n));
        // Coming round from the left edge to the right: jump, it's out of sight either way.
        var jump = !animate || (prev === offL && s === offR);
        it.style.transition = jump ? 'none' : ['transform', 'width', 'height'].map(function (k) { return k + ' ' + MOVE + 'ms ' + EASE; }).join(',');
        it.style.position = 'absolute';
        it.style.left = it.style.top = '0';
        it.style.margin = '0';
        it.style.display = 'flex';
        it.style.willChange = 'transform';
        it.style.width = s.w + 'px';
        it.style.height = s.h + 'px';
        it.style.transform = 'translate3d(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px,0)';
        it.style.zIndex = s.z;
        it.firstElementChild.style.height = '100%';
      });
    }

    function step() { shift++; draw(true); }
    function running() { return on && seen && !hover && !document.hidden; }
    function schedule() {
      clearTimeout(timer);
      if (running()) timer = setTimeout(function () { step(); schedule(); }, MOVE + HOLD);
    }

    function setup() {
      clearTimeout(timer);
      on = !phone.matches && measure();
      if (!on) { clear(); return; }
      items.forEach(function (it) { var img = it.querySelector('img'); if (img) img.loading = 'eager'; });
      draw(false);
      schedule();
    }

    if (window.IntersectionObserver) {
      new IntersectionObserver(function (e) { seen = e[0].isIntersecting; schedule(); }).observe(list);
    }
    list.addEventListener('pointerenter', function () { hover = true; schedule(); });
    list.addEventListener('pointerleave', function () { hover = false; schedule(); });
    document.addEventListener('visibilitychange', schedule);
    if (phone.addEventListener) phone.addEventListener('change', setup);
    var t = 0;
    addEventListener('resize', function () { clearTimeout(t); t = setTimeout(setup, 200); });
    setup();
  });
})();
