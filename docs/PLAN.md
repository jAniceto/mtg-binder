# MtG Binder: app plan

Dec 11, 2026 · @José

## Summary and scope

MtG Binder is a single-page React app (plain JavaScript) that searches cards through the Scryfall API, adds specific printings to named collections, and lets you reorder them by drag and drop. There is no server or database: collections live in browser localStorage, with JSON export and import as the backup.

In scope for v1:

- Search cards by name or Scryfall query syntax, then pick an exact printing (set and collector number; English only).
- Several named collections, each one continuous ordered list of cards (one tile per card, no quantities).
- Reorder entries by drag and drop in a card grid.
- Export one or all collections to a `.json` file and import them back.

Out of scope for v1: foil and language tracking, quantities, binder pages, prices and value tracking, decks and format legality, user accounts, sync between devices, offline card images.

## Stack recommendation

Use Vite + React with plain JavaScript, Tailwind CSS with daisyUI for styling, and one drag-and-drop library. Everything else (state, storage, fetching) is a few small files of our own.

| Concern | Choice | Why |
| --- | --- | --- |
| Build and dev server | Vite, React JavaScript template (`npm create vite@latest`) | Fast, zero config, builds to static files you can host anywhere |
| UI | React 19, function components and hooks | What you asked for; no class components |
| State | `useReducer` + one React context | Enough for a few collections; no Redux or Zustand needed |
| Persistence | localStorage via a small `storage.js` module | No database; one key per app state, versioned |
| Card data | Scryfall REST API with plain `fetch` | Free, no key, has every printing and image |
| Drag and drop | dnd-kit (`@dnd-kit/core` + `@dnd-kit/sortable`) | Handles grids, touch and keyboard; small |
| Styling | Tailwind CSS 4 + daisyUI 5 (via the @tailwindcss/vite plugin) | Modern look; daisyUI gives ready components (card, navbar, button, modal, input) as Tailwind classes, light and dark themes, and no runtime JavaScript |
| Routing | None at first; a simple view switch in state | Two or three screens do not need a router |
| Tests (optional) | Vitest for the reducer and import validation | Same config as Vite |

Hosting: run locally with npm run dev for now. GitHub Pages works later with no code changes beyond setting Vite's base option to the repo name and adding a deploy workflow. Optional later: `react-router` if views multiply, and a service worker if you want the app usable offline.

## Card data source: Scryfall API

Scryfall is the card source: no API key, full printing data, and image URLs on its own CDN. The app calls it directly from the browser.

Endpoints we need:

| Use | Endpoint | Notes |
| --- | --- | --- |
| Name suggestions while typing | `GET /cards/autocomplete?q=` | Fast, returns up to 20 names |
| Search results (one row per card) | `GET /cards/search?q=&unique=cards` | Accepts full Scryfall query syntax, paged 175 per page |
| All printings of one card | the card's `prints_search_uri` (`/cards/search?q=oracleid:…&unique=prints`) | Drives the printing picker |
| Refresh saved cards | `POST /cards/collection` | Up to 75 ids per request |

Rules to respect ([rate limits](https://scryfall.com/docs/api/rate-limits), [API docs](https://scryfall.com/docs/api)):

- `/cards/search`, `/cards/named` and `/cards/collection` allow 2 requests per second; other endpoints 10 per second. A 429 blocks access for 30 seconds, so search is debounced (about 400 ms) and requests go through one small queue.
- Scryfall asks clients to cache data for at least 24 hours. We store a snapshot of each card in the collection, so viewing a collection makes no API calls.
- Card images come from `*.scryfall.io`, which has no rate limit. Show them whole: no cropping, no hiding the artist or copyright line. If we ever use `art_crop`, show the artist name next to it.
- Browsers cannot set a custom User-Agent, so we only send `Accept: application/json`. Scryfall's API blog says both headers are now expected; if browser calls ever get refused, a tiny proxy would be the fix.
- Double-faced cards keep their images in `card_faces[].image_uris` instead of `image_uris`, so the image helper checks both.

## Data model and storage

The whole app state is one JSON object saved under a single localStorage key, and the export file uses the same shape. Order lives in the array: an entry's position in `entries` is its place in the binder, so drag and drop is just moving an array item.

```json
{
  "schemaVersion": 1,
  "activeCollectionId": "c_8f3a",
  "collections": [
    {
      "id": "c_8f3a",
      "name": "Commander staples",
      "createdAt": "2026-12-11T19:00:00Z",
      "updatedAt": "2026-12-11T19:30:00Z",
      "entries": [
        {
          "id": "e_12ab",
          "scryfallId": "b7a6c5d4-…",
          "note": "",
          "card": {
            "name": "Sol Ring",
            "set": "cmm",
            "setName": "Commander Masters",
            "collectorNumber": "410",
            "rarity": "uncommon",
            "imageSmall": "https://cards.scryfall.io/small/…",
            "imageNormal": "https://cards.scryfall.io/normal/…",
            "scryfallUri": "https://scryfall.com/card/cmm/410/…"
          }
        }
      ]
    }
  ]
}
```

Decisions behind it:

- **One entry per card.** There are no quantities: two copies of Sol Ring are two tiles, each with its own `id` for drag and drop. One continuous list per collection, no binder pages.
- **English printings only.** Searches add `lang:en` and the app does not track foil or language.
- **Snapshot of card fields.** Storing name, set and image URLs keeps the app working without network calls and keeps the export readable. `scryfallId` is the source of truth for a later refresh.
- **Small footprint.** One entry is about 500 bytes, so 5,000 entries is roughly 2.5 MB, inside the usual 5 MB localStorage limit. Saves catch `QuotaExceededError` and tell you to export.
- **Saving.** The reducer's state is written to localStorage on change, debounced by about 300 ms.
- **Import.** Validate `schemaVersion` and shape first, then choose: replace everything, or merge (collections with new ids are added, matching ids ask before overwriting). A `migrate()` function upgrades older `schemaVersion` files.
- **Export.** Download `mtg-binder-YYYY-MM-DD.json` for all collections, or one collection from its menu.

## Components and folder layout

The screen has two panes: search on the left, the active collection on the right. On narrow screens they become two tabs.

```text
src/
  main.jsx                 React entry
  App.jsx                  layout: Header + SearchPanel + CollectionView
  state/
    context.js             the React context object
    CollectionsProvider.jsx reducer + debounced localStorage saving
    useCollections.js      hook: { state, dispatch, activeCollection, ... }
    reducer.js             all state changes (pure, testable)
    storage.js             load/save localStorage, debounce, quota errors
    importExport.js        build export file, validate + migrate imports
  api/
    scryfall.js            autocomplete, search, prints, request queue
  components/
    Header.jsx             collection picker, new/rename/delete, import/export
    SearchPanel.jsx        search box + results list
    SearchResult.jsx       one card row, "Choose printing" button
    PrintingPicker.jsx     modal grid of all English printings (set, number)
    CollectionView.jsx     sortable grid, sort/filter toolbar
    CardTile.jsx           image, remove/note menu
    CardDetail.jsx         larger image + note, link to Scryfall
    NameDialog.jsx         modal for new/rename collection
    ConfirmDialog.jsx      yes/no modal (delete)
  utils/
    ids.js, cardImage.js   id helper; picks image incl. double-faced cards
    cardSnapshot.js        card fields stored in an entry
  hooks/
    useDebouncedValue.js   debounce for the search box
  styles.css
```

Reducer actions: `collection/create`, `collection/rename`, `collection/delete`, `collection/select`, `entry/add` (always one new tile, even for a printing already in the list), `entry/update` (note), `entry/remove`, `entry/move` (from index, to index), `entry/sort` (one-off sort by name, set or color, which rewrites the order), and `state/import`.

## Drag and drop approach

Use dnd-kit's stable packages, `@dnd-kit/core` and `@dnd-kit/sortable`, with the `rectSortingStrategy` for a wrapping card grid. Native HTML5 drag and drop is the zero-dependency option, but it has no touch support and is awkward for grids, so the one library is worth it.

- `DndContext` + `SortableContext` wrap the grid; each `CardTile` uses `useSortable({ id: entry.id })`.
- On `onDragEnd`, dispatch `entry/move` with the old and new index (`arrayMove` from `@dnd-kit/sortable`).
- `DragOverlay` shows a floating copy of the card while dragging, so the grid does not jump.
- Sensors: pointer with a 5 px activation distance (so clicks still open the card), touch with a short press delay, and keyboard for accessibility.
- Reordering is only enabled in "Custom order" view. Sorting by name or set is a one-off action that rewrites the custom order, so the saved order is always what you see.
- Above roughly 500 cards per collection, add paging or virtualization. Most binders stay well under that.

The newer `@dnd-kit/react` package is the project's next-generation API; it can replace the two packages later if it proves stable.

## Milestones

Six small steps, each ending in something you can open and try in the browser.

1. **Scaffold.** Vite React JS app, folder layout, basic two-pane layout styled with Tailwind and daisyUI, README with run instructions.
2. **Search.** `scryfall.js` with request queue, debounced search box, autocomplete, results list with small images and error states (no results, 429).
3. **Printings and collections.** Printing picker (set and collector number), reducer and context, create/rename/delete collections, add to the active collection, saved to localStorage.
4. **Collection view.** Card grid with remove and note editing, card detail, total count, filter box.
5. **Drag and drop.** dnd-kit sortable grid, drag overlay, touch and keyboard sensors, one-off sort actions.
6. **Import and export.** Export all or one collection, import with validation, replace or merge, schema version and migration, storage quota warning.

After v1: deploy to GitHub Pages, refresh card data from Scryfall, prices, deck lists, and CSV import from other collection sites.

## Decisions

| Topic | Decision |
| --- | --- |
| Foil and language | Not tracked; English printings only |
| Collection shape | One continuous ordered list, no binder pages |
| Quantities | None; one tile per card |
| Styling | Tailwind CSS + daisyUI (replaced Pico CSS on 2026-12-11) |
| Hosting | Local (npm run dev) for now; GitHub Pages later |
