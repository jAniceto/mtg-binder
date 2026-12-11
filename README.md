# MtG Binder

A small web app for organizing Magic: The Gathering collections: search cards on Scryfall, add specific printings, and arrange them by drag and drop. Everything is stored in your browser (localStorage), with JSON export and import for backups.

See [docs/PLAN.md](docs/PLAN.md) for the full plan.

## Features

- Search Scryfall by name or [search syntax](https://scryfall.com/docs/syntax) (English cards)
- Pick an exact printing and add it to a collection; keep several named collections
- Add a whole set at once (main set only, or with borderless/showcase extras)
- Paste a list of cards ("4 Lightning Bolt", "1 Sol Ring (CMM) 410") to add many at once, with spelling suggestions
- Drag and drop to order cards (mouse, touch or keyboard), or sort once by name, set or release date
- Notes per card, filter, remove with undo
- Backup menu: export all or one collection to JSON, and import (add or replace)

Your data lives in this browser's localStorage. Export a backup from time to time, especially before clearing browser data.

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

## Stack

React 19 with plain JavaScript, Vite, Tailwind CSS 4 and daisyUI 5. Card data and images come from the [Scryfall API](https://scryfall.com/docs/api).
