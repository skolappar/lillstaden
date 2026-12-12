// What the game is about: the map of Lillstaden, its places, the levels and what Kotten says.
// The engine is app.js.

// The map is a grid of 7 x 5 tiles. A tile with an odd column or an odd row is road;
// the twelve places stand on the tiles where both are even.
export const COLS = 7;
export const ROWS = 5;

// name: shown on the map (label: the same, with places where it may break), def: in a sentence ("Var är biblioteket?")
export const PLACES = [
  { id: 'hem', name: 'Kottens hus', def: 'Kottens hus', c: 0, r: 0 },
  { id: 'skola', name: 'Skolan', def: 'skolan', c: 2, r: 0 },
  { id: 'bibliotek', name: 'Biblioteket', label: 'Biblio\u00ADteket', def: 'biblioteket', c: 4, r: 0 },
  { id: 'brandstation', name: 'Brandstationen', label: 'Brand\u00ADstationen', def: 'brandstationen', c: 6, r: 0 },
  { id: 'affar', name: 'Affären', def: 'affären', c: 0, r: 2 },
  { id: 'park', name: 'Parken', def: 'parken', c: 2, r: 2 },
  { id: 'bageri', name: 'Bageriet', def: 'bageriet', c: 4, r: 2 },
  { id: 'vardcentral', name: 'Vårdcentralen', label: 'Vård\u00ADcentralen', def: 'vårdcentralen', c: 6, r: 2 },
  { id: 'buss', name: 'Busshållplatsen', label: 'Buss\u00ADhållplatsen', def: 'busshållplatsen', c: 0, r: 4 },
  { id: 'pizzeria', name: 'Pizzerian', def: 'pizzerian', c: 2, r: 4 },
  { id: 'frisor', name: 'Frisören', def: 'frisören', c: 4, r: 4 },
  { id: 'sjon', name: 'Sjön', def: 'sjön', c: 6, r: 4 },
];

export const isRoad = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS && (c % 2 === 1 || r % 2 === 1);
export const placeAt = (c, r) => PLACES.find((p) => p.c === c && p.r === r) || null;

// north is up on the map
export const DIRS = [
  { id: 'norr', dc: 0, dr: -1, hint: 'Norr är uppåt på kartan.' },
  { id: 'söder', dc: 0, dr: 1, hint: 'Söder är nedåt på kartan.' },
  { id: 'öster', dc: 1, dr: 0, hint: 'Öster är åt höger på kartan.' },
  { id: 'väster', dc: -1, dr: 0, hint: 'Väster är åt vänster på kartan.' },
];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// the place next to `p` in direction d (two tiles away, across the road), or null
export function neighbour(p, d) {
  return placeAt(p.c + 2 * d.dc, p.r + 2 * d.dr);
}
// every pair (from, direction, to) where `to` is the next place from `from` that way
export const PAIRS = PLACES.flatMap((p) => DIRS.map((d) => ({ from: p.id, dir: d.id, to: neighbour(p, d)?.id })).filter((x) => x.to));

const P = (id) => PLACES.find((p) => p.id === id);
export const SAY = {
  find: (p) => `Var är ${p.def}?`,
  found: (p) => `Där är ${p.def}.`,
  thatIs: (p) => `Det där är ${p.def}.`,
  goTo: (p) => `Gå till ${p.def}.`,
  ask: (pair) => `Vad ligger ${pair.dir} om ${P(pair.from).def}?`,
  // "Bageriet ligger öster om parken." – said as a hint and as an answer
  lies: (to, dir, from) => `${cap(P(to).def)} ligger ${dir} om ${P(from).def}.`,
  ratt: 'Rätt!',
  framme: 'Framme!',
  bara: 'Kotten går bara på vägen, rakt fram.',
  trycka: 'Tryck på vägen, så går Kotten dit.',
  visa: 'Följ prickarna.',
  titta: 'Titta på kartan. Kom ihåg var husen ligger.',
  gom: 'Tryck på Göm husen när du är redo.',
  borta: 'Nu har några hus försvunnit. Sätt tillbaka dem.',
  tom: 'Titta var det är tomt.',
  hel: 'Kartan är hel igen!',
  enGang: 'Den här tar vi en gång till.',
  rundaKlar: 'Rundan är klar!',
};

export const LEVELS = [
  {
    n: 1, name: 'Hitta på kartan', short: 'Vad betyder bilderna?', kind: 'find', count: 6,
    intro: 'Här är kartan över Lillstaden. Varje bild är ett hus. Hitta det Kotten frågar efter.',
    learned: 'Det här kan du nu: hitta platser på en karta med hjälp av bilderna.',
  },
  {
    n: 2, name: 'Gå dit', short: 'Gå på vägarna', kind: 'walk', count: 4,
    intro: 'Kotten ska gå till olika ställen. Tryck på vägen, så går Kotten dit.',
    learned: 'Det här kan du nu: hitta en väg på kartan från ett ställe till ett annat.',
  },
  {
    n: 3, name: 'Väderstreck', short: 'Norr, söder, öster, väster', kind: 'dir', count: 6,
    intro: 'Norr är uppåt på kartan, söder nedåt, öster åt höger och väster åt vänster.',
    learned: 'Det här kan du nu: använda väderstrecken norr, söder, öster och väster på en karta.',
  },
  {
    n: 4, name: 'Kom ihåg kartan', short: 'Rita kartan i huvudet', kind: 'memory', count: 3, hide: 4,
    intro: 'Titta noga på kartan. Sedan försvinner några hus, och du sätter tillbaka dem.',
    learned: 'Det här kan du nu: komma ihåg en karta och säga var husen ligger.',
  },
];

// ---- recorded lines: the file name of a line ----
export function lineId(text) {
  return text.toLowerCase().replace(/[åä]/g, 'a').replace(/ö/g, 'o').replace(/é/g, 'e')
    .replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '');
}
export function allLines() {
  const out = new Set();
  for (const p of PLACES) [SAY.find(p), SAY.found(p), SAY.thatIs(p), SAY.goTo(p)].forEach((t) => out.add(t));
  for (const x of PAIRS) { out.add(SAY.ask(x)); out.add(SAY.lies(x.to, x.dir, x.from)); }
  for (const d of DIRS) out.add(d.hint);
  for (const v of Object.values(SAY)) if (typeof v === 'string') out.add(v);
  for (const l of LEVELS) { out.add(l.intro); out.add(l.learned); }
  return [...out];
}
