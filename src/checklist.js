/* Checklist: bullet lists inside [vci-checklist] (the checklist component's rich text) show as checkmarks.
   Each li gets a Lucide check whose stroke matches the stem of the text beside it, and its text is wrapped
   so long items wrap under themselves. Styles live in Webflow: checklist_list / _item / _icon / _text. */
(function () {
  var items = [];
  Array.prototype.forEach.call(document.querySelectorAll('[vci-checklist] ul'), function (ul) {
    ul.classList.add('checklist_list');
    ul.setAttribute('role', 'list'); // list-style none drops list semantics in Safari
    Array.prototype.forEach.call(ul.children, function (li) {
      if (li.tagName !== 'LI' || li.querySelector(':scope > .checklist_icon')) return;
      var text = document.createElement('span');
      text.className = 'checklist_text';
      while (li.firstChild) text.appendChild(li.firstChild);
      var icon = document.createElement('span');
      icon.className = 'checklist_icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
      li.classList.add('checklist_item');
      li.append(icon, text);
      items.push(li);
    });
  });
  if (!items.length) return;

  // stroke = stem width of an "l" in the item's font, in the icon's 24-unit grid (icon is 1em)
  var ctx = document.createElement('canvas').getContext('2d'), stems = {};
  function stroke(li) {
    var cs = getComputedStyle(li), size = parseFloat(cs.fontSize);
    var font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    if (!(font in stems)) {
      ctx.font = font;
      var m = ctx.measureText('l');
      stems[font] = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    }
    return Math.max(stems[font] * 24 / size, 0.75).toFixed(2);
  }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () {
    items.forEach(function (li) { li.querySelector('.checklist_icon svg').setAttribute('stroke-width', stroke(li)); });
  });
})();
