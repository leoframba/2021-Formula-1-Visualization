# 2021 Formula 1 Season Recap

Interactive [D3.js](https://d3js.org/) visualization of the 2021 Formula 1 World Championship — race delta-time traces, a world circuit map, and a season-long laps-per-position heatmap.

## Live demo

After pushing to GitHub, enable **Settings → Pages → Deploy from branch → `/ (root)`**, then open:

`https://<your-username>.github.io/<repo-name>/`

Or run locally:

```bash
# From the project root (required — browsers block fetch() on file://)
python3 -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000).

## Features

- **Circuit map** — zoomable Equal Earth projection with 2021 calendar markers and a clickable schedule table
- **Race traces** — per-lap delta time vs. a median “ghost car,” with safety-car / red-flag overlays, driver legend toggles, and results tables
- **Season heatmap** — laps spent in each position, ordered by average lap position
- **Lazy-loaded charts** — race traces render as you scroll for a lighter first paint

## Tech stack

| Layer | Choice |
|-------|--------|
| Visualization | D3.js v7 |
| App structure | Vanilla HTML / CSS / JS (no build step) |
| Data | Static CSV + GeoJSON |

## Project structure

```
├── index.html
├── css/styles.css
├── js/
│   ├── main.js
│   ├── RaceTrace.js
│   ├── CircuitMap.js
│   └── HeatLap.js
├── data/
│   ├── races.json          # Titles, paths, SC/RF periods, annotations
│   ├── drivers.csv
│   ├── circuits.csv
│   ├── status.csv
│   ├── lap-times.csv
│   ├── world-map.json
│   └── races/
│       └── {race-id}/
│           ├── laps.csv
│           └── results.csv
├── favicon.svg
└── IntroPic.jpeg
```

## Data attribution

- Timing and results data derived from the [Ergast Formula One API](http://ergast.com/mrd/) (2021 season)
- Country boundaries from [Natural Earth](https://www.naturalearthdata.com/)

## How to read a race chart

1. The horizontal axis is lap number; the vertical axis is seconds ahead/behind the field median.
2. Solid lines are classified finishers; dashed lines are DNFs / incomplete runs.
3. Yellow bands mark safety-car periods; red dashed lines mark red flags.
4. Click a driver in the legend or results table to hide them; hover to highlight their path.

