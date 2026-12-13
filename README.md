# MtG Binder

A web app for organizing *Magic: The Gathering* collections: search cards on Scryfall, add specific printings, and arrange them by drag and drop. Everything is stored in your browser, with JSON export and import.

See [docs/PLAN.md](docs/PLAN.md) for the full plan.


## Features

- Create multiple collection;
- Search by name or using [Scryfall search syntax](https://scryfall.com/docs/syntax) (English cards only);
- Pick printing and add it to a collection;
- Add a whole set at once (main set only, or with borderless/showcase extras)
- Paste a list of cards ("4 Lightning Bolt", "1 Sol Ring (CMM) 410") to add many at once, with spelling suggestions;
- Custom sort cards by drag-and-drop and remember sorting;
- Add notes per card;
- Export/import collections to/from JSON;
- Card images are cached in the browser, so collections load fast and work offline;
- Client side only. All data remains in browser.


## Run locally

Requires [Node.js](https://nodejs.org/) 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173).


## Other scripts

- `npm run build` builds static files into `dist/`
- `npm run preview` serves the built `dist/` folder
- `npm run lint` runs Oxlint


## Tech stack

React 19 with plain JavaScript, Vite, Tailwind CSS 4 and daisyUI 5. Card data and images come from the [Scryfall API](https://scryfall.com/docs/api).
