# Kottens karta

Läs kartan över Lillstaden med Kotten – för förskoleklass–åk 3. Del av
[skolappar.org](https://www.skolappar.org/app/lillstaden).

**Lgr22:** GE.1-3.4.2 (kartor och väderstreck), GE.1-3.4.3 (mentala kartor över närområdet).

## Fyra nivåer
1. **Hitta på kartan** – Kotten frågar efter ett ställe; barnet hittar det med hjälp av bilderna.
2. **Gå dit** – barnet trycker på vägen och Kotten går, rakt fram och runt hörnen, tills den är framme.
3. **Väderstreck** – ”Vad ligger norr om parken?” Norr är uppåt; en pil visar riktningen efter ett fel.
4. **Kom ihåg kartan** – titta på kartan, göm fyra hus och sätt tillbaka dem.

Lillstaden är samma stad i alla nivåer (tolv ställen på ett rutnät av vägar), så barnet lär känna den
som ett närområde.

## Filer
- `index.html`, `style.css`, `app.js` – appen, inga beroenden
- `stad.js` – kartan, ställena, nivåerna och repliker
- `bilder/` – ritade med Shipholms `draw`; `kotten/` – Kottens officiella figurer
- `ljud/` – repliker inspelade med OmniVoice (CC BY-NC); `ljud/lines.json` id → text
- `sw.js` – tar bort den tidigare versionens offline-cache
- `verify.cjs` – spelar alla nivåer i Playwright (`node verify.cjs`, server på port 8766)

Statisk sajt, byggs av Shipholm från `Dockerfile` (nginx).
