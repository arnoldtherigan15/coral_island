# Coral Pal – Coral Island companion (PWA)

Offline-first phone companion for **Coral Island**: daily planner, altar/offering checklist, museum tracker,
townies & gifts, crop profits, cooking journal, festival calendar and item search. Dark & light themes.
All progress is stored on the device (localStorage) with export/import backup.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN for phone testing)
npm run build      # static site in dist/ – deploy anywhere (Netlify, Vercel, GitHub Pages)
```

Open the deployed URL on the phone → *Add to Home Screen* to install.

## Updating game data

Game data is extracted from the open-source [coral.guide](https://github.com/koenigderluegner/coral-island-guide) project.

```bash
npm run data:fetch   # sparse-clones the source into .cache/
npm run data:build   # regenerates public/data, public/icons, public/portraits
```

Festival dates come from the Coral Island Wiki (hardcoded in `scripts/build-data.mjs`).

Unofficial fan project. Coral Island and its assets belong to Stairway Games.
