// The engine: screens, the map, Kotten's voice and the round. What is on the map is in stad.js.
import { COLS, ROWS, PLACES, DIRS, PAIRS, LEVELS, SAY, isRoad, placeAt, neighbour, lineId } from './stad.js';

const $ = (id) => document.getElementById(id);
const P = (id) => PLACES.find((p) => p.id === id);
const D = (id) => DIRS.find((d) => d.id === id);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const slow = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- kept on this device only ----
const KEY = 'kottens-karta';
const store = {
  read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } },
  write(patch) { try { localStorage.setItem(KEY, JSON.stringify({ ...this.read(), ...patch })); } catch { /* private mode */ } },
};
const report = (name, value) => window.skolappar?.event(name, value);

// ---- the revision, from <head> ----
(() => {
  const meta = (n) => document.querySelector(`meta[name="skolappar:${n}"]`)?.content?.trim();
  if (meta('version')) $('version').textContent = `Version ${meta('version')}${meta('updated') ? ` · uppdaterad ${meta('updated')}` : ''}`;
})();

// ---- sound: tones made in the browser ----
let soundOn = store.read().sound !== false;
let actx;
function tone(notes) {
  if (!soundOn) return;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    let at = actx.currentTime;
    for (const [hz, s] of notes) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = hz; g.gain.setValueAtTime(0.12, at); g.gain.exponentialRampToValueAtTime(0.001, at + s);
      o.connect(g).connect(actx.destination); o.start(at); o.stop(at + s); at += s * 0.8;
    }
  } catch { /* no sound here */ }
}
const sounds = {
  right: () => tone([[660, 0.1], [880, 0.16]]),
  wrong: () => tone([[260, 0.18], [220, 0.22]]),
  step: () => tone([[520, 0.04]]),
  done: () => tone([[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.3]]),
};

// ---- Kotten's voice: recorded lines (ljud/<id>.mp3), played one after another (a queue). Only what the
// child just did may cut a line off. No browser speech: a line without a file is only shown. ----
let queue = [];
let playing = null;
function playNext() {
  if (playing || !queue.length) return;
  const text = queue.shift();
  if (!soundOn) { queue = []; return; }
  const a = new Audio(`ljud/${lineId(text)}.mp3`);
  playing = a;
  const next = () => { if (playing === a) { playing = null; playNext(); } };
  a.addEventListener('ended', next);
  a.addEventListener('error', next);
  a.play().catch(next);
}
function stopVoice() { queue = []; if (playing) { playing.pause(); playing = null; } }
function say(lines, { mood, now = false, good = false } = {}) {
  lines = (Array.isArray(lines) ? lines : [lines]).filter(Boolean);
  if (now) stopVoice();
  $('bubbla').textContent = lines.join(' ');
  $('bubbla').classList.toggle('bra', good);
  if (mood) $('kotten').src = `kotten/${mood}.svg`;
  queue.push(...lines);
  playNext();
}

function paintSound() {
  for (const b of [$('ljud1'), $('ljud2')]) {
    b.textContent = soundOn ? '🔊' : '🔇';
    b.setAttribute('aria-pressed', String(soundOn));
    b.setAttribute('aria-label', soundOn ? 'Ljud på' : 'Ljud av');
  }
}
for (const b of [$('ljud1'), $('ljud2')]) b.addEventListener('click', () => {
  soundOn = !soundOn; store.write({ sound: soundOn });
  if (!soundOn) { stopVoice(); report('sound_off'); }
  paintSound();
});

// ---- screens ----
const show = (name) => ['start', 'spel', 'slut'].forEach((s) => { $(s).hidden = s !== name; });

function paintLevels() {
  const saved = store.read();
  const cur = saved.level || 1;
  const box = $('nivaer');
  box.replaceChildren();
  for (const l of LEVELS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'niva';
    b.setAttribute('aria-current', String(l.n === cur));
    const best = saved.best?.[l.n] || 0;
    b.innerHTML = `<b>${l.n}. ${l.name}</b><span>${l.short}</span><span class="st" aria-label="${best} av 3 stjärnor">${'★'.repeat(best)}${'☆'.repeat(3 - best)}</span>`;
    b.addEventListener('click', () => startRound(l.n));
    box.append(b);
  }
}

// ---- the map: built once, the same town in every level ----
const tileEl = (c, r) => document.querySelector(`#rutor [data-c="${c}"][data-r="${r}"]`);
const placeEl = (id) => document.querySelector(`#rutor [data-place="${id}"]`);
(function buildMap() {
  const box = $('rutor');
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.c = c; b.dataset.r = r;
    if (isRoad(c, r)) {
      b.className = 'vag'; b.tabIndex = -1; b.setAttribute('aria-label', 'Väg');
      b.addEventListener('click', () => onRoad(c, r));
    } else {
      const p = placeAt(c, r);
      b.className = 'hus'; b.dataset.place = p.id; b.setAttribute('aria-label', p.name);
      b.innerHTML = `<img src="bilder/${p.id}.svg" alt=""><span class="namn">${p.label || p.name}</span>`;
      b.addEventListener('click', () => onPlace(p.id));
    }
    box.append(b);
  }
})();

function clearMap() {
  const map = $('karta');
  map.className = 'karta';
  document.querySelectorAll('#rutor .hus').forEach((h) => {
    h.classList.remove('ring', 'ratt', 'fel', 'visa', 'tom', 'hittad', 'mal-over');
    h.querySelector('.pil')?.remove();
  });
  document.querySelectorAll('#rutor .vag').forEach((v) => { v.classList.remove('prick'); v.tabIndex = -1; });
}
function flash(el, cls, ms = 450) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }

// ---- Kotten on the map (level 2) ----
let pos = { c: 1, r: 0 }; // on the road outside Kotten's house
function placeFigure() {
  const t = tileEl(pos.c, pos.r), map = $('karta');
  if (!t) return;
  $('figur').style.left = `${((t.offsetLeft + t.offsetWidth / 2) / map.clientWidth) * 100}%`;
  $('figur').style.top = `${((t.offsetTop + t.offsetHeight / 2) / map.clientHeight) * 100}%`;
}
addEventListener('resize', placeFigure);

const roadsAround = (p) => DIRS.map((d) => ({ c: p.c + d.dc, r: p.r + d.dr })).filter((x) => isRoad(x.c, x.r));
const at = (a, b) => a.c === b.c && a.r === b.r;
const beside = (spot, p) => roadsAround(p).some((x) => at(x, spot));
// the shortest walk from `from` to a road beside place p, as a list of tiles
function route(from, p) {
  const goal = roadsAround(p);
  const seen = new Map([[`${from.c},${from.r}`, null]]);
  const todo = [from];
  while (todo.length) {
    const cur = todo.shift();
    if (goal.some((g) => at(g, cur))) {
      const out = [];
      for (let k = `${cur.c},${cur.r}`; k; k = seen.get(k)) { const [c, r] = k.split(',').map(Number); out.unshift({ c, r }); }
      return out;
    }
    for (const d of DIRS) {
      const nx = { c: cur.c + d.dc, r: cur.r + d.dr };
      const k = `${nx.c},${nx.r}`;
      if (isRoad(nx.c, nx.r) && !seen.has(k)) { seen.set(k, `${cur.c},${cur.r}`); todo.push(nx); }
    }
  }
  return [from];
}
// the tiles from pos to (c, r) in a straight line along the road, or null
function straight(c, r) {
  if (c !== pos.c && r !== pos.r) return null;
  const dc = Math.sign(c - pos.c), dr = Math.sign(r - pos.r);
  const out = [];
  for (let x = pos.c + dc, y = pos.r + dr; ; x += dc, y += dr) {
    if (!isRoad(x, y)) return null;
    out.push({ c: x, r: y });
    if (x === c && y === r) return out;
  }
}

// ---- the round ----
let round = null; // { level, list, at, clean, missed, extra }
let task = null;  // { kind, target, pair, misses, done, phase, hidden, left, sel, wrongs }
let busy = false;

function startRound(n) {
  const level = LEVELS.find((l) => l.n === n);
  store.write({ level: n });
  let list;
  if (level.kind === 'find') list = shuffle(PLACES.map((p) => p.id)).slice(0, level.count);
  else if (level.kind === 'dir') {
    // no two questions in a row about the same place
    const pool = shuffle(PAIRS.map((_, i) => i));
    list = [];
    for (const i of pool) { if (list.length === level.count) break; if (!list.length || PAIRS[list[list.length - 1]].from !== PAIRS[i].from) list.push(i); }
  } else list = Array(level.count).fill(null);
  round = { level, list, at: 0, clean: 0, missed: [], extra: false };
  pos = { c: 1, r: 0 };
  show('spel');
  $('niva-namn').innerHTML = `Nivå ${n}<span class="lang"> · ${level.name}</span>`;
  report('round_start');
  report('level', n);
  stopVoice();
  say(level.intro, { mood: 'hej' });
  startTask();
}

function paintDots() {
  const box = $('prickar');
  box.replaceChildren();
  for (let k = 0; k < round.list.length; k++) {
    const i = document.createElement('i');
    if (k < round.at) i.className = 'gjord'; else if (k === round.at) i.className = 'nu';
    box.append(i);
  }
  box.setAttribute('aria-valuemax', String(round.list.length));
  box.setAttribute('aria-valuenow', String(round.at));
}

function startTask() {
  const kind = round.level.kind;
  task = { kind, misses: 0, done: false, wrongs: {} };
  busy = false;
  clearMap();
  paintDots();
  for (const id of ['mal', 'kompass', 'banken', 'gom', 'nasta']) $(id).hidden = true;
  $('figur').hidden = kind !== 'walk';
  $('kompass').className = 'kompass stor-kompass';
  const first = round.at === 0 && !round.extra;
  const pre = first ? [round.level.intro] : [];
  if (kind === 'find') {
    task.target = round.list[round.at];
    $('karta').classList.add('utan-namn', 'fraga-hus');
    ask(SAY.find(P(task.target)), pre);
  } else if (kind === 'walk') {
    $('karta').classList.add('ga');
    document.querySelectorAll('#rutor .vag').forEach((v) => { v.tabIndex = 0; });
    const far = PLACES.filter((p) => route(pos, p).length >= 4);
    task.target = shuffle(far)[0].id;
    const p = P(task.target);
    $('mal').hidden = false;
    $('mal-bild').src = `bilder/${p.id}.svg`;
    $('mal-namn').textContent = p.name;
    placeFigure();
    ask(SAY.goTo(p), pre);
  } else if (kind === 'dir') {
    task.pair = PAIRS[round.list[round.at]];
    $('karta').classList.add('fraga-hus');
    placeEl(task.pair.from).classList.add('ring');
    $('kompass').hidden = false;
    ask(SAY.ask(task.pair), pre);
  } else {
    task.phase = 'look';
    $('gom').hidden = false;
    ask(SAY.titta, first ? [round.level.intro, SAY.gom] : [SAY.gom]);
  }
}
function ask(text, before = []) {
  task.text = text;
  $('fraga').textContent = text;
  say([...before.filter((t) => t !== text), text], { mood: 'vantar' });
}

// a task is done: what happened stays on the map until the child presses Nästa
function taskDone(line) {
  task.done = true;
  busy = true;
  sounds.done();
  say(line, { now: true, mood: 'jublar', good: true });
  const isExtra = round.extra && round.at === round.list.length - 1;
  if (!isExtra) {
    if (task.misses === 0) round.clean += 1;
    else if (round.list[round.at] !== null) round.missed.push(round.list[round.at]);
  }
  $('nasta').hidden = false;
  $('nasta').focus({ preventScroll: true });
}
function miss(lines, el) {
  task.misses += 1;
  sounds.wrong();
  if (el) flash(el, 'fel');
  say(lines, { now: true, mood: 'forsok' });
}

$('nasta').addEventListener('click', () => {
  round.at += 1;
  // what was hard comes back once, at the end of the round
  if (round.at === round.list.length && !round.extra && round.missed.length) {
    round.extra = true;
    round.list.push(round.missed[0]);
    stopVoice();
    say(SAY.enGang, { mood: 'vantar' });
  }
  if (round.at >= round.list.length) return endRound();
  startTask();
});

// ---- a tap on a place ----
function onPlace(id) {
  if (!task || task.done || busy) return;
  const el = placeEl(id), p = P(id);
  if (task.kind === 'find') {
    const want = P(task.target);
    if (id === task.target) {
      el.classList.add('ratt', 'hittad');
      sounds.right();
      return taskDone(SAY.found(want));
    }
    el.classList.add('hittad');
    miss([SAY.thatIs(p), SAY.find(want)], el);
    if (task.misses === 2) { flash(placeEl(task.target), 'visa', 2100); report('hint'); }
  } else if (task.kind === 'walk') {
    if (id === task.target) return say(SAY.trycka, { now: true, mood: 'vantar' });
    miss([SAY.thatIs(p), SAY.goTo(P(task.target))], el);
    walkHint();
  } else if (task.kind === 'dir') {
    const x = task.pair;
    if (id === x.to) {
      el.classList.add('ratt');
      sounds.right();
      return taskDone(SAY.lies(x.to, x.dir, x.from));
    }
    // say where the tapped place lies, when it is next to the place asked about
    const other = PAIRS.find((y) => y.from === x.from && y.to === id);
    miss([other ? SAY.lies(id, other.dir, x.from) : SAY.thatIs(p), D(x.dir).hint, SAY.ask(x)], el);
    const ref = placeEl(x.from);
    if (!ref.querySelector('.pil')) {
      const s = document.createElement('span');
      s.className = `pil ${x.dir}`; s.textContent = { norr: '↑', söder: '↓', öster: '→', väster: '←' }[x.dir];
      ref.append(s);
      $('kompass').classList.add(`visa-${x.dir}`);
      report('hint');
    }
  } else if (task.kind === 'memory' && task.phase === 'place') {
    if (!el.classList.contains('tom')) return;
    if (!task.sel) { $('banken').querySelectorAll('.sak').forEach((s) => flash(s, 'vald', 600)); return; }
    attempt(task.sel, id);
  }
}

// ---- level 2: walking on the road ----
async function onRoad(c, r) {
  if (!task || task.kind !== 'walk' || task.done || busy) return;
  const path = straight(c, r);
  if (!path) { miss(SAY.bara, tileEl(c, r)); walkHint(); return; }
  busy = true;
  const want = P(task.target);
  for (const step of path) {
    pos = step;
    placeFigure();
    sounds.step();
    tileEl(step.c, step.r).classList.remove('prick');
    await wait(slow() ? 170 : 20);
    if (beside(pos, want)) break;
  }
  busy = false;
  if (beside(pos, want)) {
    placeEl(want.id).classList.add('ratt');
    taskDone([SAY.framme, SAY.found(want)]);
  }
}
function walkHint() {
  if (task.misses < 2 || document.querySelector('#rutor .vag.prick')) return;
  for (const t of route(pos, P(task.target)).slice(1)) tileEl(t.c, t.r).classList.add('prick');
  say(SAY.visa, { mood: 'vantar' });
  report('hint');
}

// ---- level 4: remember the map ----
$('gom').addEventListener('click', () => {
  if (!task || task.kind !== 'memory' || task.phase !== 'look') return;
  task.phase = 'place';
  task.hidden = shuffle(PLACES.map((p) => p.id)).slice(0, round.level.hide);
  task.left = task.hidden.slice();
  task.sel = null;
  for (const id of task.hidden) placeEl(id).classList.add('tom');
  $('gom').hidden = true;
  $('banken').hidden = false;
  paintBench();
  ask(SAY.borta);
});
function paintBench() {
  const box = $('banken');
  box.replaceChildren();
  for (const id of shuffle(task.left)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sak'; b.dataset.thing = id;
    b.setAttribute('aria-label', P(id).name);
    b.innerHTML = `<img src="bilder/${id}.svg" alt="">`;
    if (task.sel === id) b.classList.add('vald');
    wireDrag(b, id);
    box.append(b);
  }
}
function attempt(thing, lot) {
  if (thing === lot) {
    const el = placeEl(lot);
    el.classList.remove('tom');
    el.classList.add('ratt');
    setTimeout(() => el.classList.remove('ratt'), 700);
    sounds.right();
    task.left = task.left.filter((x) => x !== thing);
    task.sel = null;
    paintBench();
    if (!task.left.length) return taskDone(SAY.hel);
    say(SAY.ratt, { now: true, mood: 'gillar', good: true });
    return;
  }
  task.wrongs[thing] = (task.wrongs[thing] || 0) + 1;
  // a hint from a place that is on the map: "Bageriet ligger öster om parken."
  const clue = shuffle(PAIRS.filter((y) => y.to === thing && !task.left.includes(y.from)))[0];
  miss(clue ? SAY.lies(thing, clue.dir, clue.from) : SAY.tom, placeEl(lot));
  if (task.wrongs[thing] === 2) { flash(placeEl(thing), 'visa', 2100); report('hint'); }
}

// dragging a house from the bench, or a tap on it and a tap on the empty lot
let drag = null;
function wireDrag(el, id) {
  el.addEventListener('pointerdown', (e) => {
    if (busy) return;
    drag = { el, id, x: e.clientX, y: e.clientY, moved: false, ghost: null };
    try { el.setPointerCapture(e.pointerId); } catch { /* fine */ }
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag || drag.el !== el) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10) {
      drag.moved = true;
      const g = document.createElement('div');
      g.className = 'drar';
      g.innerHTML = `<img src="bilder/${id}.svg" alt="">`;
      document.body.append(g);
      drag.ghost = g;
    }
    if (drag.moved) {
      drag.ghost.style.left = `${e.clientX}px`; drag.ghost.style.top = `${e.clientY}px`;
      const over = lotAt(e.clientX, e.clientY);
      document.querySelectorAll('.hus.mal-over').forEach((h) => { if (h !== over) h.classList.remove('mal-over'); });
      over?.classList.add('mal-over');
    }
  });
  const end = (e, cancel) => {
    if (!drag || drag.el !== el) return;
    const d = drag; drag = null;
    d.ghost?.remove();
    document.querySelectorAll('.hus.mal-over').forEach((h) => h.classList.remove('mal-over'));
    if (cancel) return;
    if (d.moved) { const over = lotAt(e.clientX, e.clientY); if (over) attempt(id, over.dataset.place); }
    else select(id);
  };
  el.addEventListener('pointerup', (e) => end(e, false));
  el.addEventListener('pointercancel', (e) => end(e, true));
  el.addEventListener('click', (e) => { if (e.detail === 0) select(id); });
}
function select(id) {
  if (!task || task.done) return;
  task.sel = task.sel === id ? null : id;
  $('banken').querySelectorAll('.sak').forEach((s) => s.classList.toggle('vald', s.dataset.thing === task.sel));
}
const lotAt = (x, y) => document.elementsFromPoint(x, y).map((el) => el.closest?.('.hus.tom')).find(Boolean) || null;

// ---- the end of a round ----
function endRound() {
  const n = round.level.n, count = round.level.count, clean = round.clean;
  const stars = clean >= count ? 3 : clean >= count / 2 ? 2 : 1;
  const saved = store.read();
  const best = { ...(saved.best || {}) };
  best[n] = Math.max(best[n] || 0, stars);
  const next = n < LEVELS.length && clean >= count * 0.75 ? n + 1 : n;
  store.write({ best, level: next });
  report('round_done', Math.round((clean / count) * 100));
  show('slut');
  $('slut-stjarnor').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  $('slut-stjarnor').setAttribute('aria-label', `${stars} av 3 stjärnor`);
  $('slut-rad').textContent = `${clean} av ${count} utan fel.`;
  $('kan-nu').textContent = round.level.learned;
  $('vidare').hidden = n >= LEVELS.length;
  stopVoice();
  $('bubbla').textContent = '';
  queue.push(SAY.rundaKlar, round.level.learned);
  playNext();
}
$('igen').addEventListener('click', () => startRound(round.level.n));
$('vidare').addEventListener('click', () => startRound(Math.min(round.level.n + 1, LEVELS.length)));
$('tillbaka').addEventListener('click', () => { stopVoice(); paintLevels(); show('start'); });
$('hem').addEventListener('click', () => { stopVoice(); busy = false; paintLevels(); show('start'); });
$('las').addEventListener('click', () => { if (task?.text) say(task.text, { now: true }); });
$('spela').addEventListener('click', () => startRound(store.read().level || 1));

paintSound();
paintLevels();
show('start');

// test hook
window.__karta = () => ({
  level: round?.level.n, kind: task?.kind, at: round?.at, target: task?.target, pair: task?.pair,
  pos, phase: task?.phase, left: task?.left, done: task?.done, misses: task?.misses,
  round: round && { list: round.list, clean: round.clean },
});
