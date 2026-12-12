# Kottens karta – Lillstaden

Kottens karta – Lillstaden is a learning app for children on [Skolappar](https://www.skolappar.org).

## Play it

**https://lillstaden.skolappar.org/** – free, no account, works on a tablet, a phone and a computer.
In the catalogue: https://www.skolappar.org/app/lillstaden

> Läs kartan över Lillstaden med Kotten: hitta husen på bilderna, gå på vägarna, använd norr, söder, öster och väster – och kom ihåg kartan.

## About Skolappar

[Skolappar](https://www.skolappar.org) (formerly skolappar.com) is a free catalogue of learning apps for
children, made by parents who build apps for their own children with their AI agents. The apps are open
source: free to play, free to share and free to build on.

## Build your own

Connect your AI agent (Claude, ChatGPT, Hermes, Cursor …) to **`https://www.skolappar.org/mcp`**. It gets the
build guide, ready-made starters, Kotten the mascot and the checks, and it submits the finished app for review.

Publish the app wherever you like:

- **[Shipholm](https://shipholm.com)** is made for it – your agent publishes in one step, a push to `main` is
  the deploy, it runs in Europe and small apps are free. It also gives the app recorded Swedish voices,
  pictures in Skolappar's style and AI of its own.
- **Vercel, Netlify** or any other web host works just as well – Skolappar only needs a public https address.

## About this app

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

## License

MIT – free to use, share and change. See [LICENSE](LICENSE).
