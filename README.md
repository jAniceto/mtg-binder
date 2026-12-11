# MtG Binder

A small web app for organizing Magic: The Gathering collections: search cards on Scryfall, add specific printings, and arrange them by drag and drop. Everything is stored in your browser (localStorage), with JSON export and import for backups.

See [docs/PLAN.md](docs/PLAN.md) for the full plan.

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
