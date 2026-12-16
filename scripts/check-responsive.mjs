// Phone and tablet layout check for every page linked from the home page.
// Flags the three mistakes that kept shipping (see CLAUDE.md, "Every breakpoint"):
//   overflow  the page is wider than the screen, so phones zoom out and scroll sideways
//   order     a flex/grid `order` below 0 moves text above where it sits in the markup (images may move)
//   heading   a section's first heading sits below a large image, so the title comes after the content
//   nav       the header doesn't span the screen, or covers the page title (navbar style and page-wrapper overlay out of step)
// Usage: npm run check:responsive [-- base-url]   (needs `npm install` once for playwright)
import { chromium } from 'playwright';

const base = (process.argv[2] || 'https://theparkwaychurch.webflow.io').replace(/\/$/, '');
const widths = [390, 768, 991];

const home = await (await fetch(base + '/')).text();
const paths = new Set(['/']);
for (const [, href] of home.matchAll(/href="(\/[a-z0-9\-\/]*)"/g)) paths.add(href.replace(/\/$/, '') || '/');

const browser = await chromium.launch();
const problems = [];
for (const width of widths) {
  const phone = width < 480;
  const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: phone, hasTouch: phone });
  for (const path of paths) {
    const res = await page.goto(base + path + '?check=' + Date.now(), { waitUntil: 'load' });
    if (!res || !res.ok()) continue;
    await page.waitForTimeout(1500);
    const found = await page.evaluate(() => {
      const out = [];
      const W = document.documentElement.clientWidth;
      if (window.innerWidth > W + 1) out.push(`overflow: page is ${window.innerWidth}px wide`);
      // a navbar left on "Over hero" without its page-wrapper is-nav-overlay shrinks, and a Plain hero needs both off
      const nav = document.querySelector('[vci-nav="component"]'), title = document.querySelector('h1');
      if (nav) {
        const n = nav.getBoundingClientRect();
        if (n.width < W - 1) out.push(`nav: header is ${Math.round(n.width)}px wide, not the full ${W}px`);
        if (title && title.getBoundingClientRect().height && title.getBoundingClientRect().top < n.bottom) out.push(`nav: the page title starts under the header`);
      }
      const label = (el) => (el.getAttribute('class') || el.tagName.toLowerCase()).split(' ')[0];
      const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      for (const el of document.querySelectorAll('main *')) {
        // an image moved to the top of its own card is fine; moving text (a list, a block of copy) above its heading is not
        if (parseFloat(getComputedStyle(el).order) < 0 && visible(el) && el.textContent.trim()) out.push(`order: .${label(el)} has order ${getComputedStyle(el).order}`);
      }
      for (const section of document.querySelectorAll('main section')) {
        const heading = [...section.querySelectorAll('h1, h2')].find(visible);
        if (!heading) continue;
        const h = heading.getBoundingClientRect();
        const big = [...section.querySelectorAll('img, video, iframe')].find((m) => {
          const r = m.getBoundingClientRect();
          const covers = r.top <= h.top && r.bottom >= h.bottom && r.left <= h.left && r.right >= h.right; // a background photo behind the title is fine
          return visible(m) && !covers && r.height > window.innerHeight * 0.3 && r.bottom <= h.top;
        });
        if (big) out.push(`heading: "${heading.textContent.trim().slice(0, 40)}" sits below a ${Math.round(big.getBoundingClientRect().height)}px .${label(big)}`);
      }
      return out;
    });
    for (const f of found) problems.push(`${width} ${path}  ${f}`);
  }
  await page.close();
}
await browser.close();

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} responsive problem(s).`);
  process.exit(1);
}
console.log(`Responsive OK: ${paths.size} pages at ${widths.join(', ')}px.`);
