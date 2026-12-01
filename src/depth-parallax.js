/* Depth parallax: [vci-depth="true"] (bound to home_hero's Depth effect prop; Webflow writes "True"/"False",
   so the match ignores case) on the wrapper of a photo swaps the photo for antfu's <img-auto-parallax>
   (MIT, https://github.com/antfu/img-auto-parallax), which shifts precomputed depth layers as the pointer
   moves. Attributes on the same wrapper:
     vci-depth-map        URL of the photo's grayscale depth PNG (near = bright). Required: without it the
                          effect stays off, so visitors never download the ~48 MB in-browser depth model.
                          Make one with `npx img-auto-parallax-build precompute photo.jpg` (about 1 s).
     vci-depth-intensity  1-10 (default 3), mapped to the library's strength 0.01-0.10.
     vci-depth-focus      true: keep what's under the pointer sharp and blur the rest by depth.
   Desktop only (hover + fine pointer), off under reduced motion and without WebGPU, where nothing is
   downloaded and the plain photo stays. The library loads from jsDelivr after the page has loaded.
   The new element takes over the photo's classes, so its size, crop and the scroll drift in
   parallax.js (which finds its target on every frame) carry over unchanged. */
(function () {
  if (!('gpu' in navigator) || !window.isSecureContext) return;
  if (!window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  var LIB = 'https://cdn.jsdelivr.net/npm/img-auto-parallax-cdn@0.2.1/dist/define.mjs';
  var wraps = Array.prototype.filter.call(document.querySelectorAll('[vci-depth="true" i]'), function (el) {
    return el.getAttribute('vci-depth-map') && el.querySelector('img');
  });
  if (!wraps.length) return;

  function start() {
    import(LIB).then(function () {
      wraps.forEach(setup);
    }).catch(function () { /* stay a plain photo */ });
  }

  function setup(wrap) {
    var img = wrap.querySelector('img');
    var intensity = parseFloat(wrap.getAttribute('vci-depth-intensity'));
    if (isNaN(intensity)) intensity = 3;
    intensity = Math.min(Math.max(intensity, 1), 10);
    var focus = /^true$/i.test(wrap.getAttribute('vci-depth-focus') || '');

    var el = document.createElement('img-auto-parallax');
    el.setAttribute('src', img.currentSrc || img.src);
    el.setAttribute('src-depth', wrap.getAttribute('vci-depth-map'));
    el.setAttribute('alt', img.getAttribute('alt') || '');
    el.setAttribute('trigger', 'manual');
    el.setAttribute('strength', (intensity / 100).toFixed(3));
    el.setAttribute('smoothing', '300');
    if (focus) el.setAttribute('defocus', '0.4');
    el.className = img.className;
    el.style.cssText = img.style.cssText; // keeps the current scroll-drift transform
    img.replaceWith(el);

    // The hero's text sits over the photo, so steer from the whole section, not just the image.
    var area = wrap.closest('section') || wrap;
    area.addEventListener('pointermove', function (e) {
      var r = area.getBoundingClientRect();
      el.setPointer((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
    }, { passive: true });
    area.addEventListener('pointerleave', function () { el.setPointer(null); });
  }

  if (document.readyState === 'complete') setTimeout(start, 0);
  else addEventListener('load', function () { setTimeout(start, 0); });
})();
