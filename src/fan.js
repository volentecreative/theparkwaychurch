/* [vci-fan="true"] row of photos: side photos start pulled toward the featured one ([vci-fan="featured"], else middle) and spread as the row scrolls in.
   Writes transform on each item's first child only (reveal.js may animate the item). Off at 767px and down and under reduced motion. */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var REACH = 0.5;   // how far toward the featured photo a side photo starts (1 = fully behind it)
  var SCALE = 0.06;  // how much smaller a photo is at its starting point
  var EASE = 0.06;   // smoothing: share of the remaining distance covered each frame (lower = softer)
  var rows = Array.prototype.map.call(document.querySelectorAll('[vci-fan="true" i]'), function (el) {
    var kids = Array.prototype.slice.call(el.children);
    var hub = kids.filter(function (k) { return k.getAttribute('vci-fan') === 'featured'; })[0] || kids[Math.floor(kids.length / 2)];
    return hub && { el: el, hub: hub, items: kids.filter(function (k) { return k !== hub && k.firstElementChild; }) };
  }).filter(Boolean);
  if (!rows.length) return;

  var phone = matchMedia('(max-width: 767px)');
  var queued = false;
  rows.forEach(function (row) { row.cur = null; });

  // offsetLeft ignores transforms, so this reads the resting layout even mid-fan
  function measure() {
    rows.forEach(function (row) {
      var hubX = row.hub.offsetLeft + row.hub.offsetWidth / 2;
      row.items.forEach(function (it) { it._fanDx = hubX - (it.offsetLeft + it.offsetWidth / 2); });
    });
  }

  // Ease drawn progress (cur) toward scroll progress; frames run until it settles
  function update() {
    queued = false;
    if (phone.matches) return;
    var vh = innerHeight, moving = false;
    rows.forEach(function (row) {
      var r = row.el.getBoundingClientRect();
      // 0 as the row top enters the bottom of the screen, 1 when its bottom is 90% down
      var p = Math.min(Math.max((vh - r.top) / (vh * 0.1 + r.height), 0), 1);
      var target = p * p * (3 - 2 * p); // ease in and out
      var far = r.bottom < -vh || r.top > vh * 2;
      if (row.cur === null || far) row.cur = target; // first frame or off screen: jump, no glide
      else row.cur += (target - row.cur) * EASE;
      if (Math.abs(target - row.cur) < 0.001) row.cur = target; else moving = true;
      if (far) return;
      var away = (1 - row.cur) * REACH;
      row.items.forEach(function (it) {
        if (!it.offsetWidth) return; // hidden at this breakpoint
        it.firstElementChild.style.transform = away > 0.0005
          ? 'translate3d(' + (it._fanDx * away).toFixed(1) + 'px,0,0) scale(' + (1 - SCALE * (1 - row.cur)).toFixed(4) + ')'
          : '';
      });
    });
    if (moving) queue();
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
  function arm() {
    rows.forEach(function (row) {
      row.items.forEach(function (it) {
        var w = it.firstElementChild;
        w.style.willChange = phone.matches ? '' : 'transform';
        if (phone.matches) w.style.transform = '';
      });
    });
    measure();
    queue();
  }
  if (phone.addEventListener) phone.addEventListener('change', arm);
  arm();
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', function () { measure(); queue(); });
  // fonts and images can shift the row
  addEventListener('load', function () { measure(); queue(); });
})();
