// Plays all four levels in a browser, with mistakes on purpose, and checks the rules of skolappar.
// Run with a server in this folder on port 8766: python3 -m http.server 8766 & node verify.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8766/';
let ok = 0, bad = 0;
const check = (cond, what) => { if (cond) ok++; else { bad++; console.log('  FEL:', what); } };
const state = (p) => p.evaluate(() => window.__karta());

async function next(p) { await p.click('#nasta'); await p.waitForTimeout(80); }
async function playFind(p, mistakes) {
  for (let k = 0; k < 20; k++) {
    if (!(await p.isVisible('#spel'))) return;
    const s = await state(p);
    if (mistakes && k === 0) {
      const wrong = s.target === 'park' ? 'sjon' : 'park';
      await p.click(`[data-place="${wrong}"]`);
      check((await state(p)).misses === 1, 'nivå 1: fel tryck räknas');
      check((await p.textContent('#bubbla')).startsWith('Det där är'), 'nivå 1: Kotten säger vad det var');
    }
    await p.click(`[data-place="${s.target}"]`);
    check((await state(p)).done, `nivå 1: ${s.target} hittad`);
    await next(p);
  }
}
async function playDir(p, mistakes) {
  for (let k = 0; k < 20; k++) {
    if (!(await p.isVisible('#spel'))) return;
    const s = await state(p);
    check(await p.isVisible(`[data-place="${s.pair.from}"].ring`), 'nivå 3: platsen frågan gäller är markerad');
    if (mistakes && k === 0) {
      await p.click(`[data-place="${s.pair.from}"]`);
      check(await p.isVisible('.pil'), 'nivå 3: pilen visar riktningen efter ett fel');
    }
    await p.click(`[data-place="${s.pair.to}"]`);
    check((await state(p)).done, `nivå 3: ${s.pair.dir} om ${s.pair.from}`);
    await next(p);
  }
}
async function playWalk(p, mistakes) {
  for (let k = 0; k < 20; k++) {
    if (!(await p.isVisible('#spel'))) return;
    let s = await state(p);
    if (mistakes && k === 0) {
      // a road tile that is not in a straight line from Kotten
      const off = await p.evaluate(({ c, r }) => [...document.querySelectorAll('.vag')].map((v) => [+v.dataset.c, +v.dataset.r]).find(([x, y]) => x !== c && y !== r), s.pos);
      await p.click(`.vag[data-c="${off[0]}"][data-r="${off[1]}"]`);
      await p.click(`.vag[data-c="${off[0]}"][data-r="${off[1]}"]`);
      check((await state(p)).misses === 2, 'nivå 2: ett ställe utanför raka vägen är fel');
      check(await p.isVisible('.vag.prick'), 'nivå 2: prickarna visar vägen efter två fel');
    }
    // walk the shortest way: tap the last tile of each straight piece
    const path = await p.evaluate(() => [...document.querySelectorAll('.vag.prick')].length);
    const legs = await p.evaluate(async (target) => {
      const m = await import('./stad.js');
      const s = window.__karta(); const want = m.PLACES.find((x) => x.id === target);
      const goal = m.DIRS.map((d) => ({ c: want.c + d.dc, r: want.r + d.dr })).filter((x) => m.isRoad(x.c, x.r));
      const key = (x) => `${x.c},${x.r}`; const prev = new Map([[key(s.pos), null]]); const todo = [s.pos]; let end = null;
      while (todo.length) { const cur = todo.shift(); if (goal.some((g) => key(g) === key(cur))) { end = cur; break; }
        for (const d of m.DIRS) { const nx = { c: cur.c + d.dc, r: cur.r + d.dr }; if (m.isRoad(nx.c, nx.r) && !prev.has(key(nx))) { prev.set(key(nx), key(cur)); todo.push(nx); } } }
      const path = []; for (let k = key(end); k; k = prev.get(k)) { const [c, r] = k.split(',').map(Number); path.unshift({ c, r }); }
      const out = [];
      for (let i = 1; i < path.length; i++) {
        const turn = i + 1 < path.length && (path[i + 1].c - path[i].c !== path[i].c - path[i - 1].c || path[i + 1].r - path[i].r !== path[i].r - path[i - 1].r);
        if (turn || i === path.length - 1) out.push(path[i]);
      }
      return out;
    }, s.target);
    void path;
    for (const t of legs) { await p.click(`.vag[data-c="${t.c}"][data-r="${t.r}"]`); await p.waitForTimeout(900); }
    s = await state(p);
    check(s.done, `nivå 2: framme vid ${s.target}`);
    await next(p);
  }
}
async function playMemory(p, mistakes) {
  for (let k = 0; k < 10; k++) {
    if (!(await p.isVisible('#spel'))) return;
    check(!(await p.isVisible('.hus.tom')), 'nivå 4: hela kartan syns först');
    await p.click('#gom');
    let s = await state(p);
    check((await p.$$('.hus.tom')).length === 4 && s.left.length === 4, 'nivå 4: fyra hus försvinner');
    if (mistakes && k === 0) {
      await p.click(`#banken [data-thing="${s.left[0]}"]`);
      await p.click(`[data-place="${s.left[1]}"]`);
      check((await state(p)).misses === 1, 'nivå 4: fel tomt räknas');
      check((await p.textContent('#bubbla')).includes('ligger') || (await p.textContent('#bubbla')).includes('tomt'), 'nivå 4: Kotten ger en ledtråd');
      await p.click(`#banken [data-thing="${s.left[0]}"]`); // unselect
    }
    for (const id of s.left) {
      if (id === s.left[0] && k === 1) {
        // drag this one
        const a = await p.locator(`#banken [data-thing="${id}"]`).boundingBox();
        const b = await p.locator(`[data-place="${id}"]`).boundingBox();
        await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down();
        await p.mouse.move(a.x + 40, a.y + 40, { steps: 3 }); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await p.mouse.up();
      } else {
        await p.click(`#banken [data-thing="${id}"]`);
        await p.click(`[data-place="${id}"]`);
      }
      await p.waitForTimeout(60);
    }
    s = await state(p);
    check(s.done && !(await p.$$('.hus.tom')).length, 'nivå 4: kartan är hel igen');
    await next(p);
  }
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1024, height: 768 } });
  const p = await ctx.newPage();
  const errors = [], audio = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('response', (r) => { if (r.url().includes('/ljud/')) audio.push([r.url(), r.status()]); });
  await p.goto(URL);

  const plays = { 1: playFind, 2: playWalk, 3: playDir, 4: playMemory };
  for (const n of [1, 2, 3, 4]) {
    console.log(`Nivå ${n}`);
    await p.click('#tillbaka').catch(() => {});
    if (!(await p.isVisible('#start'))) await p.click('#hem');
    await p.locator('.niva').nth(n - 1).click();
    await plays[n](p, true);
    check(await p.isVisible('#slut'), `nivå ${n}: rundan tar slut`);
    check((await p.textContent('#kan-nu')).startsWith('Det här kan du nu'), `nivå ${n}: "Det här kan du nu"`);
    // a round without mistakes moves the child on
    await p.click('#igen');
    await plays[n](p, false);
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('kottens-karta')));
    check(saved.best[n] === 3, `nivå ${n}: tre stjärnor utan fel`);
    check(saved.level === Math.min(n + 1, 4), `nivå ${n}: nästa nivå sparas`);
    await p.click('#tillbaka');
  }

  console.log('Ljud och filer');
  await p.waitForTimeout(1500);
  check(audio.length > 20, 'repliker spelas');
  check(audio.every(([, s]) => s === 200 || s === 206 || s === 304), 'alla repliker finns: ' + audio.filter(([, s]) => s >= 400).map(([u]) => u).join(' '));
  const lines = JSON.parse(fs.readFileSync('ljud/lines.json', 'utf8'));
  const missing = Object.keys(lines).filter((k) => !fs.existsSync(`ljud/${k}.mp3`));
  check(!missing.length, 'en fil per replik: ' + missing.join(' '));
  const used = await p.evaluate(async () => (await import('./stad.js')).allLines().map((t) => (window.__lid = 0, t)));
  const ids = await p.evaluate(async (ts) => { const m = await import('./stad.js'); return ts.map(m.lineId); }, used);
  check(ids.every((id) => lines[id]), 'lines.json har alla repliker');
  const src = fs.readFileSync('app.js', 'utf8') + fs.readFileSync('index.html', 'utf8');
  check(!/speechSynthesis/.test(src), 'ingen webbläsarröst');
  check(!/toca/i.test(src + fs.readFileSync('stad.js', 'utf8')), 'inget om Toca');
  check(!errors.length, 'inga fel i konsolen: ' + errors.join(' | '));

  console.log('Kottens hörn');
  for (const [w, h] of [[1024, 768], [768, 1024], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    for (const screen of ['start', 'spel']) {
      if (screen === 'start') { if (!(await p.isVisible('#start'))) await p.click('#hem'); }
      else { await p.locator('.niva').nth(1).click(); await p.waitForTimeout(200); }
      const inCorner = await p.evaluate(() => [...document.querySelectorAll('button, img, h1, h2, p, .karta, .prickar')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.height && getComputedStyle(el).visibility !== 'hidden' && r.left < 80 && r.top < 80 && r.right > 0 && r.bottom > 0; })
        .map((el) => el.id || el.className));
      check(!inCorner.length, `${w}x${h} ${screen}: hörnet är tomt ${inCorner.join(',')}`);
      const small = await p.evaluate(() => [...document.querySelectorAll('button:not(.vag)')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.height && (r.width < 44 || r.height < 44); })
        .map((el) => `${el.id || el.className} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`));
      check(!small.length, `${w}x${h} ${screen}: knappar minst 44 px ${small.join(', ')}`);
      check(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w}x${h} ${screen}: ingen sidledsscroll`);
    }
    await p.click('#hem');
  }

  await b.close();
  console.log(bad ? `${bad} fel av ${ok + bad}` : `${ok} kontroller, alla rätt`);
  process.exit(bad ? 1 : 0);
})();
