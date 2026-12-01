/* Depth parallax: [vci-depth="true"] (Webflow writes "True"/"False", so the match ignores case) on the
   wrapper of a photo swaps the photo for antfu's <img-auto-parallax> (MIT,
   https://github.com/antfu/img-auto-parallax), which shifts precomputed depth layers as the pointer moves
   over that photo. Used on the /about/history timeline (wrappers bound to the History collection's
   "Image depth map" / "Image 2 depth map" fields). Attributes on the same wrapper:
     vci-depth-map        URL of the photo's grayscale depth PNG (near = bright). Required: without it the
                          photo stays plain, so visitors never download the ~48 MB in-browser depth model.
                          Make one with `npx img-auto-parallax-build precompute photo.jpg` (about 1 s).
     vci-depth-intensity  1-10 (default 3), mapped to the library's strength 0.01-0.10.
     vci-depth-focus      true: keep what's under the pointer sharp and blur the rest by depth (off by default).
     vci-depth-focus-x/-y Resting focus point, in % of the photo (default 50/50), read from the depth map.
   Desktop only (hover + fine pointer), off under reduced motion and without WebGPU, where nothing is
   downloaded and the plain photo stays. The library loads from jsDelivr after the page has loaded, and each
   photo starts only as it nears the viewport. The pointer is tracked on the window and tested against each
   photo's box, so text laid over a photo doesn't interrupt it. The new element takes over the photo's
   classes, so size, crop and the scroll drift in parallax.js carry over unchanged. */
(function () {
  if (!('gpu' in navigator) || !window.isSecureContext) return;
  if (!window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  var LIB = 'https://cdn.jsdelivr.net/npm/img-auto-parallax-cdn@0.2.1/dist/define.mjs';
  var wraps = Array.prototype.filter.call(document.querySelectorAll('[vci-depth="true" i]'), function (el) {
    var img = el.querySelector('img');
    return el.getAttribute('vci-depth-map') && img && img.getAttribute('src');
  });
  if (!wraps.length) return;

  var lib, live = [];

  function start() {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        lib = lib || import(LIB);
        lib.then(function () { setup(e.target); }).catch(function () { /* stay a plain photo */ });
      });
    }, { rootMargin: '300px 0px' });
    wraps.forEach(function (w) { io.observe(w); });

    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      live.forEach(function (it) {
        var r = it.el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) { it.on = true; it.el.setPointer(x * 2 - 1, y * 2 - 1); }
        else if (it.on) { it.on = false; it.el.setPointer(null); }
      });
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () {
      live.forEach(function (it) { if (it.on) { it.on = false; it.el.setPointer(null); } });
    });
  }

  function setup(wrap) {
    var img = wrap.querySelector('img');
    var intensity = parseFloat(wrap.getAttribute('vci-depth-intensity'));
    if (isNaN(intensity)) intensity = 3;
    intensity = Math.min(Math.max(intensity, 1), 10);

    var el = document.createElement('img-auto-parallax');
    el.setAttribute('src', img.currentSrc || img.src);
    el.setAttribute('src-depth', wrap.getAttribute('vci-depth-map'));
    el.setAttribute('alt', img.getAttribute('alt') || '');
    el.setAttribute('trigger', 'manual');
    el.setAttribute('strength', (intensity / 100).toFixed(3));
    el.setAttribute('smoothing', '300');
    if (/^true$/i.test(wrap.getAttribute('vci-depth-focus') || '')) {
      el.setAttribute('defocus', '0.4');
      focusAt(wrap, el);
    }
    el.className = img.className;
    el.style.cssText = img.style.cssText; // keeps any current scroll-drift transform
    img.replaceWith(el);
    live.push({ el: el, on: false });
  }

  // Resting focus: sample the depth map around the focus point and hand that depth to focus-depth.
  function focusAt(wrap, el) {
    var fx = pct(wrap.getAttribute('vci-depth-focus-x')), fy = pct(wrap.getAttribute('vci-depth-focus-y'));
    var map = new Image();
    map.crossOrigin = 'anonymous';
    map.onload = function () {
      var w = map.naturalWidth, h = map.naturalHeight, c = document.createElement('canvas');
      c.width = w; c.height = h;
      var ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(map, 0, 0);
      var px = Math.round(fx * (w - 1)), py = Math.round(fy * (h - 1)), x0 = Math.max(px - 2, 0), y0 = Math.max(py - 2, 0);
      var d = ctx.getImageData(x0, y0, Math.min(5, w - x0), Math.min(5, h - y0)).data, sum = 0;
      for (var i = 0; i < d.length; i += 4) sum += d[i];
      el.setAttribute('focus-depth', (sum / (d.length / 4) / 255).toFixed(3));
    };
    map.src = wrap.getAttribute('vci-depth-map');
  }
  function pct(v) {
    var n = parseFloat(v);
    return isNaN(n) ? 0.5 : Math.min(Math.max(n, 0), 100) / 100;
  }

  if (document.readyState === 'complete') setTimeout(start, 0);
  else addEventListener('load', function () { setTimeout(start, 0); });
})();
