/* Nav dropdowns drawn as part of the pill, sliding between tabs with a gliding highlight and safe triangle.
   Classes .is-connected / .is-open / .is-instant / .is-glide carry the styles. */
(function () {
  'use strict';

  var SLIDE = 0.22; // seconds
  var OPEN_IN = 280; // ms
  var DRIFT_MS = 220; // ms
  var EASE = 'cubic-bezier(.2,.7,.2,1)';
  var SAFE_REST = 120; // ms
  var SAFE_SLOPE = 0.35; // min dy/dx to count as aiming at the panel
  var SAFE_PAD = 12; // px

  // buttons.js draws the SVG and may not have run yet
  function shapeOf(pill) {
    var svg = pill.querySelector('[vci-nav="pill-shape"]');
    return svg && svg.viewBox && svg.querySelector('[vci-nav="pill-fill"]') ? svg : null;
  }

  function init(pill) {
    var svg = shapeOf(pill);
    var lists = Array.prototype.slice.call(pill.querySelectorAll('.w-dropdown-list'));
    if (!svg || !lists.length) return;
    var hasPointer = !!window.PointerEvent;

    var TRAVEL = 16; // px
    var CROSSFADE = 110; // ms

    var icons = lists.map(function (l) {
      return l.parentElement.querySelector('.w-icon-dropdown-toggle');
    });
    // Style-panel top padding, read fresh each time, before the bridge (see measure) is added.
    function ownPad(l) {
      var inline = l.style.paddingTop;
      l.style.paddingTop = '';
      var pad = parseFloat(getComputedStyle(l).paddingTop) || 0;
      l.style.paddingTop = inline;
      return pad;
    }
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('class', 'nav_pill-drop');
    path.setAttribute('fill', getComputedStyle(svg.querySelector('[vci-nav="pill-fill"]')).fill);

    var cur = { x0: 0, x1: 0, h: 0 };
    var tgt = { x0: 0, x1: 0, h: 0 };
    var raf = 0;
    var last = 0;
    var active = null; // list owning the panel
    var prev = null; // list being left during a switch
    var switching = false; // panel still travelling
    var sig = '';
    var radius = 20;
    var running = []; // link animations in flight
    var hovers = []; // one gliding highlight per list
    var tabs = { update: function () {} }; // gliding highlight behind the top-level tabs
    var hovered = null; // list whose dropdown the pointer is on
    var pending = null; // list waiting to take over (safe triangle)
    var pendingTimer = 0;
    var booting = true; // first pass: adopt open state, no animation
    var pt = null; // pointer now
    var anchor = null; // pointer a few px ago
    var apex = null; // older still: safe triangle tip

    function isOpen(l) {
      return l.classList.contains('w--open');
    }

    // Write only on change: no-op classList writes still fire the observer (infinite loop).
    function setClass(el, name, on) {
      if (el && el.classList.contains(name) !== on) el.classList.toggle(name, on);
    }

    // Collapsed (tablet/mobile) menu is in-flow: stay stock.
    function enabled() {
      return getComputedStyle(lists[0]).position === 'absolute';
    }

    // ---- fluid hover -------------------------------------------------------
    // One highlight per dropdown, shared by its tab and links; look lives in .nav_dropdown-highlight in Webflow.
    //   .is-active shown; .is-instant jumps without gliding; .nav_dropdown-link.is-glide drops link's own hover bg
    // Moved into .nav_links (behind tabs) on desktop, else the list would cover the tab label.
    // No highlight element: native :hover stays.
    function fluidHover(list) {
      var hl = list.querySelector('[vci-nav="dropdown-highlight"]');
      var bar = pill.querySelector('[vci-nav="links"]');
      var dd = list.parentElement;
      var tab = dd.querySelector('.w-dropdown-toggle');
      var none = { clear: function () {}, engage: function () {}, refresh: function () {}, owns: false };
      if (!hl || !bar || !tab || !hasPointer) return none;
      if (hl.parentNode !== bar) bar.insertBefore(hl, bar.firstChild);
      var lit = null;
      var engaged = false;
      var leaveTimer = 0;
      var range = document.createRange();

      function links() {
        return Array.prototype.slice.call(list.querySelectorAll('a'));
      }

      // Target box in .nav_links coordinates; tab = label + links' padding.
      function box(target) {
        var b = bar.getBoundingClientRect();
        if (target !== tab) {
          var r = target.getBoundingClientRect();
          return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height };
        }
        var link = links()[0];
        var lc = link ? getComputedStyle(link) : null;
        var px = function (v) {
          return parseFloat(v) || 0;
        };
        var pt = lc ? px(lc.paddingTop) : 10;
        var pr = lc ? px(lc.paddingRight) : 12;
        var pb = lc ? px(lc.paddingBottom) : 10;
        var pl = lc ? px(lc.paddingLeft) : 12;
        range.selectNodeContents(tab);
        var c = range.getBoundingClientRect();
        return { x: c.left - b.left - pl, y: c.top - b.top - pt, w: c.width + pl + pr, h: c.height + pt + pb };
      }

      function place(target) {
        var r = box(target);
        hl.style.width = r.w + 'px';
        hl.style.height = r.h + 'px';
        hl.style.transform = 'translate(' + r.x + 'px,' + r.y + 'px)';
      }

      function show(target) {
        clearTimeout(leaveTimer);
        if (target === lit) return;
        var fresh = !lit;
        lit = target;
        if (!target) {
          setClass(hl, 'is-active', false);
          return;
        }
        // fresh entry fades in; after that it travels
        setClass(hl, 'is-instant', fresh || reduce.matches);
        place(target);
        setClass(hl, 'is-active', true);
      }

      // delay so crossing a gap doesn't blink
      function hide() {
        clearTimeout(leaveTimer);
        leaveTimer = setTimeout(function () {
          show(null);
        }, 60);
      }

      // nearest link, so gaps stay lit
      function nearest(y) {
        var best = null;
        var bestDist = Infinity;
        links().forEach(function (a) {
          var r = a.getBoundingClientRect();
          var d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
          if (d < bestDist) {
            bestDist = d;
            best = a;
          }
        });
        return best;
      }

      tab.addEventListener('pointerenter', function (e) {
        if (engaged && e.pointerType === 'mouse') show(tab);
      });
      list.addEventListener('pointermove', function (e) {
        if (!engaged || e.pointerType !== 'mouse' || list !== active) return;
        // bridge strip belongs to the tab
        show(e.clientY < pill.getBoundingClientRect().bottom ? tab : nearest(e.clientY));
      });
      dd.addEventListener('pointerleave', function () {
        if (engaged) hide();
      });
      tab.addEventListener('focusin', function () {
        if (engaged && tab.matches(':focus-visible')) show(tab);
      });
      list.addEventListener('focusin', function (e) {
        var a = e.target.closest && e.target.closest('a');
        if (engaged && a) show(a);
      });
      dd.addEventListener('focusout', function (e) {
        if (!dd.contains(e.relatedTarget)) hide();
      });

      return {
        owns: true,
        clear: function () {
          clearTimeout(leaveTimer);
          show(null);
        },
        // re-measure without re-fading
        refresh: function () {
          if (lit) place(lit);
        },
        // Engaged replaces links' hover bg; mobile menu uses native :hover.
        engage: function (on) {
          if (on === engaged) return;
          engaged = on;
          links().forEach(function (a) {
            setClass(a, 'is-glide', on);
          });
          if (!on) show(null);
        }
      };
    }

    // ---- tab highlight -----------------------------------------------------
    // Gliding highlight behind top-level tabs; look lives in .nav_links-highlight in Webflow.
    //   .is-active shown; .is-instant jumps without gliding
    // Sized as label + dropdown links' padding. Fades when the pointer enters the links.
    // No element: tabs keep native hover.
    function tabHover() {
      var bar = pill.querySelector('[vci-nav="links"]');
      var hl = bar && bar.querySelector('[vci-nav="links-highlight"]');
      if (!hl || !hasPointer) return { update: function () {} };
      var lit = null;
      var over = null; // tab under pointer/focus
      var leaveTimer = 0;
      var tabs = Array.prototype.slice.call(bar.querySelectorAll('[vci-nav="tab"]'));
      if (!tabs.length) return { update: function () {} };
      var range = document.createRange();

      function place(tab, glide) {
        var link = lists[0].querySelector('a');
        var lc = link ? getComputedStyle(link) : null;
        var px = function (v) {
          return parseFloat(v) || 0;
        };
        // label box, without the tab's wider padding
        range.selectNodeContents(tab);
        var c = range.getBoundingClientRect();
        var b = bar.getBoundingClientRect();
        var pt = lc ? px(lc.paddingTop) : 10;
        var pr = lc ? px(lc.paddingRight) : 12;
        var pb = lc ? px(lc.paddingBottom) : 10;
        var pl = lc ? px(lc.paddingLeft) : 12;
        // glide: true slides, false jumps, null re-measures
        if (glide !== null) setClass(hl, 'is-instant', !glide || reduce.matches);
        hl.style.width = c.width + pl + pr + 'px';
        hl.style.height = c.height + pt + pb + 'px';
        hl.style.transform = 'translate(' + (c.left - b.left - pl) + 'px,' + (c.top - b.top - pt) + 'px)';
      }
      function update() {
        var tab = enabled() ? over : null;
        if (tab === lit) {
          if (tab) place(tab, null); // re-measure in place
          return;
        }
        var fresh = !lit;
        lit = tab;
        if (!tab) {
          setClass(hl, 'is-active', false);
          return;
        }
        place(tab, !fresh);
        setClass(hl, 'is-active', true);
      }
      function enter(tab) {
        clearTimeout(leaveTimer);
        over = tab;
        update();
      }
      // delay so moving to the next tab glides, not re-fades
      function leave(tab) {
        if (over !== tab) return;
        clearTimeout(leaveTimer);
        leaveTimer = setTimeout(function () {
          if (over === tab) over = null;
          update();
        }, 60);
      }
      tabs.forEach(function (tab) {
        tab.addEventListener('pointerenter', function (e) {
          if (e.pointerType === 'mouse') enter(tab);
        });
        tab.addEventListener('pointerleave', function () {
          leave(tab);
        });
        tab.addEventListener('focusin', function () {
          if (tab.matches(':focus-visible')) enter(tab);
        });
        tab.addEventListener('focusout', function () {
          leave(tab);
        });
      });
      return { update: update };
    }

    // ---- link transitions --------------------------------------------------
    function animate(list, frames, timing) {
      if (reduce.matches || !list.animate) return;
      Array.prototype.forEach.call(list.children, function (el) {
        if (el.getAttribute('vci-nav') === 'dropdown-highlight') return; // fade is in Webflow
        running.push(el.animate(frames, timing));
      });
    }

    function setClip(l, value) {
      if (l.style.clipPath === value) return;
      l.style.webkitClipPath = value; // Safari before 13.1
      l.style.clipPath = value;
    }

    function release(l) {
      setClip(l, '');
      l.style.visibility = '';
      l.style.display = '';
    }

    function commit(next) {
      if (next === active) return;
      var dir = active && next ? (lists.indexOf(next) > lists.indexOf(active) ? 1 : -1) : 0;
      running.forEach(function (a) {
        a.cancel();
      });
      running = [];
      if (prev && prev !== next) release(prev);
      prev = dir ? active : null;
      switching = !!dir;

      if (booting) {
        // already open on load: take over as is
      } else if (next && !dir) {
        // fresh open: links ease in
        animate(next, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: OPEN_IN, easing: EASE, fill: 'backwards' });
      } else if (dir) {
        // Switch: old/new crossfade and drift the same way; panel slides underneath.
        var t = TRAVEL * dir;
        animate(prev, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(' + -t + 'px)' }], { duration: CROSSFADE, easing: 'linear', fill: 'forwards' });
        animate(next, [{ opacity: 0 }, { opacity: 1 }], { duration: CROSSFADE, easing: 'linear', fill: 'backwards' });
        animate(next, [{ transform: 'translateX(' + t + 'px)' }, { transform: 'none' }], { duration: Math.max(CROSSFADE, DRIFT_MS), easing: EASE, fill: 'backwards' });
      }
      active = next;
    }

    function apply() {
      var on = enabled();
      lists.forEach(function (l, i) {
        setClass(l, 'is-connected', on);
        setClass(l, 'is-leaving', on && isOpen(l) && l !== active);
        // Mirror w--open (not styleable) as is-open in the collapsed menu; on desktop the chevron follows the active tab.
        setClass(l, 'is-open', !on && isOpen(l));
        setClass(icons[i], 'is-open', on ? l === active : isOpen(l));
        l.style.pointerEvents = on && l !== active ? 'none' : '';
        hovers[i].engage(on);
        // tab may light before its list takes the panel (safe triangle)
        if (l !== active && hovered !== l) hovers[i].clear();
        else hovers[i].refresh();
      });
      tabs.update();
      measure();
    }

    // ---- safe triangle ------------------------------------
    // Pointer inside the triangle from its earlier position to the panel's top corners = aiming; don't switch tabs.
    function side(p, a, b) {
      return (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);
    }
    function aiming() {
      if (!active || !apex || !pt || cur.h < 1) return false;
      var p = pill.getBoundingClientRect();
      var l = { x: p.left + tgt.x0 - SAFE_PAD, y: p.bottom };
      var r = { x: p.left + tgt.x1 + SAFE_PAD, y: p.bottom };
      if (pt.y >= p.bottom) return false;
      // Must head clearly down, else a low pointer makes a flat triangle and holds sideways moves.
      if (pt.y - apex.y < SAFE_SLOPE * Math.abs(pt.x - apex.x) || pt.y - apex.y < 1) return false;
      var d1 = side(pt, apex, l);
      var d2 = side(pt, l, r);
      var d3 = side(pt, r, apex);
      return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
    }

    function takeOver(l) {
      pending = null;
      clearTimeout(pendingTimer);
      if (!isOpen(l)) return;
      commit(l);
      apply();
    }

    // Another tab wants the panel; true if held back
    function hold(l) {
      if (!aiming()) return false;
      pending = l;
      clearTimeout(pendingTimer);
      // still there after the wait: switch
      pendingTimer = setTimeout(function () {
        if (pending === l && hovered === l) takeOver(l);
        else if (pending === l) pending = null;
      }, SAFE_REST);
      return true;
    }

    pill.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var p = { x: e.clientX, y: e.clientY };
      if (!anchor) anchor = apex = p;
      var dx = p.x - anchor.x;
      var dy = p.y - anchor.y;
      if (dx * dx + dy * dy > 36) {
        apex = anchor;
        anchor = p;
      }
      pt = p;
      // held, still on tab, no longer heading to panel: switch
      if (pending && hovered === pending && !aiming()) takeOver(pending);
    });

    function sync() {
      var on = enabled();
      var open = lists.map(function (l) {
        return on && isOpen(l);
      });
      // raw states so collapsed-menu taps reach apply()
      var nextSig = on + ':' + lists.map(isOpen).join();
      if (nextSig === sig) return; // stops our own class writes
      var was = sig ? sig.split(':')[1].split(',') : [];
      sig = nextSig;

      var want = active && open[lists.indexOf(active)] ? active : null;
      var newest = null;
      lists.forEach(function (l, i) {
        if (open[i] && was[i] !== 'true') newest = l; // latest-opened tab wins
      });
      if (newest && newest !== active && !(want && hold(newest))) want = newest;
      if (!want) want = (pending && isOpen(pending) && on ? pending : lists[open.indexOf(true)]) || null;
      if (want === pending) pending = null;
      commit(want);
      apply();
    }

    // ---- geometry ----------------------------------------------------------
    function measure() {
      if (!enabled()) {
        lists.forEach(function (l) {
          l.style.top = l.style.paddingTop = l.style.borderTopLeftRadius = l.style.borderTopRightRadius = '';
          release(l);
        });
        cur.h = tgt.h = 0;
        path.setAttribute('d', '');
        return;
      }
      var p = pill.getBoundingClientRect();
      lists.forEach(function (l, i) {
        // Bridge: top padding covers the gap so the pointer never leaves (Webflow's hover-out timer isn't cancelled by re-entry).
        var dd = l.parentElement.getBoundingClientRect();
        l.style.top = dd.height + 'px';
        l.style.paddingTop = ownPad(l) + Math.max(0, p.bottom - dd.bottom) + 'px';
        l.style.borderTopLeftRadius = l.style.borderTopRightRadius = '0';
      });
      if (active) {
        var r = active.getBoundingClientRect();
        radius = parseFloat(getComputedStyle(active).borderBottomLeftRadius) || radius;
        tgt.x0 = r.left - p.left;
        tgt.x1 = r.right - p.left;
        tgt.h = r.bottom - p.bottom; // panel starts at pill's bottom edge
        if (cur.h < 0.5) {
          cur.x0 = tgt.x0;
          cur.x1 = tgt.x1;
        }
      } else {
        tgt.h = 0;
      }
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    }

    // Show/hide/clip lists per frame; clipped to the panel so links stay inside mid-slide.
    function layout(moving) {
      var p = pill.getBoundingClientRect();
      var sL = p.left + cur.x0;
      var sR = p.left + cur.x1;
      var sB = p.bottom + cur.h;
      // corners keep width, flatten below two radii
      var rx = radius.toFixed(1);
      var ry = Math.min(radius, cur.h / 2).toFixed(1);
      if (!moving) switching = false;
      // read all rects, then write: one layout per frame
      var jobs = lists.map(function (l) {
        var leaving = l === prev && switching;
        if (!isOpen(l) && !leaving) return 'release';
        if (l === active && !moving) return 'settle';
        if (l !== active && !leaving) return 'hide';
        return { leaving: leaving, rect: l.getBoundingClientRect() };
      });
      lists.forEach(function (l, i) {
        var job = jobs[i];
        if (job === 'release') {
          release(l);
        } else if (job === 'settle') {
          // settled: unclipped for focus rings
          setClip(l, '');
          l.style.visibility = '';
        } else if (job === 'hide') {
          // held open by Webflow's hover delay, not in this transition
          l.style.visibility = 'hidden';
          if (l === prev) l.style.display = '';
        } else {
          // keep outgoing list visible for the crossfade
          if (job.leaving && l.style.display !== 'block') l.style.display = 'block';
          l.style.visibility = '';
          var r = job.rect;
          var left = Math.max(0, sL - r.left).toFixed(1);
          var right = Math.max(0, r.right - sR).toFixed(1);
          var bottom = Math.max(0, r.bottom - sB).toFixed(1);
          setClip(l, 'inset(0px ' + right + 'px ' + bottom + 'px ' + left + 'px round 0px 0px ' + rx + 'px ' + rx + 'px / 0px 0px ' + ry + 'px ' + ry + 'px)');
        }
      });
    }

    function draw(moving) {
      if (!svg.isConnected) svg = shapeOf(pill) || svg; // SVG replaced
      if (path.parentNode !== svg) svg.appendChild(path);
      layout(moving);
      if (cur.h < 0.5) {
        path.setAttribute('d', '');
        return;
      }
      // px to viewBox units
      var vb = svg.viewBox.baseVal;
      var k = vb.height / svg.getBoundingClientRect().height;
      var y0 = vb.height - 0.6;
      // Shorter than two radii, corners keep width (rx) and lose height (ry), avoiding a square notch.
      var rx = radius * k;
      var ry = Math.min(radius, cur.h / 2) * k;
      var x0 = cur.x0 * k;
      var x1 = cur.x1 * k;
      var y1 = y0 + cur.h * k;
      var f = function (n) {
        return n.toFixed(2);
      };
      var arc = function (sweep, x, y) {
        return ' A' + f(rx) + ' ' + f(ry) + ' 0 0 ' + sweep + ' ' + f(x) + ' ' + f(y);
      };
      path.setAttribute(
        'd',
        'M' + f(x0 - rx) + ' ' + f(y0 - 2) + ' L' + f(x0 - rx) + ' ' + f(y0) +
          arc(1, x0, y0 + ry) + // concave, pill to left side
          ' L' + f(x0) + ' ' + f(y1 - ry) + arc(0, x0 + rx, y1) +
          ' L' + f(x1 - rx) + ' ' + f(y1) + arc(0, x1, y1 - ry) +
          ' L' + f(x1) + ' ' + f(y0 + ry) + arc(1, x1 + rx, y0) + // concave, right side to pill
          ' L' + f(x1 + rx) + ' ' + f(y0 - 2) + ' Z'
      );
    }

    function tick(now) {
      var a = reduce.matches ? 1 : 1 - Math.exp(-((now - last) / 1000) / (SLIDE / 4));
      last = now;
      var moving = false;
      ['x0', 'x1', 'h'].forEach(function (key) {
        var d = tgt[key] - cur[key];
        if (Math.abs(d) > 0.3) {
          cur[key] += d * a;
          moving = true;
        } else {
          cur[key] = tgt[key];
        }
      });
      draw(moving);
      raf = moving ? requestAnimationFrame(tick) : 0;
    }

    // ---- wiring ------------------------------------------------------------
    hovers = lists.map(fluidHover);
    tabs = tabHover();

    var mo = new MutationObserver(sync);
    lists.forEach(function (l) {
      mo.observe(l, { attributes: true, attributeFilter: ['class'] });
      var dd = l.parentElement;
      dd.addEventListener('pointerenter', function () {
        hovered = l;
        if (l === active) {
          // reached panel or back on tab: drop held switch
          pending = null;
          clearTimeout(pendingTimer);
          return;
        }
        // list never closed (A, B, A within hover delay)
        if (!enabled() || !isOpen(l)) return;
        if (active && isOpen(active) && hold(l)) return;
        commit(l);
        apply();
      });
      dd.addEventListener('pointerleave', function () {
        if (hovered === l) hovered = null;
      });
    });
    var relayout = function () {
      sync();
      apply();
    };
    window.addEventListener('resize', relayout);
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(pill);
    relayout();
    cur.x0 = tgt.x0;
    cur.x1 = tgt.x1;
    cur.h = tgt.h;
    booting = false;
  }

  function safeInit(pill) {
    try {
      init(pill);
    } catch (e) {
      // don't break the nav; stock dropdown still works
      if (window.console) console.warn('[nav-dropdown] disabled:', e);
    }
  }

  function start() {
    var pill = document.querySelector('[vci-nav="pill"]');
    // no pill, old engine, or double include: stay stock
    if (!pill || !window.MutationObserver || !window.requestAnimationFrame || !pill.classList || pill.__dropdown) return;
    pill.__dropdown = true;
    if (shapeOf(pill)) return safeInit(pill);
    // pill not drawn yet: connect once it is
    var wait = new MutationObserver(function () {
      if (!shapeOf(pill)) return;
      wait.disconnect();
      safeInit(pill);
    });
    wait.observe(pill, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
