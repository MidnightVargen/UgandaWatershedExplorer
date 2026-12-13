# Uganda Watershed Prioritization (IPT)

Interactive web mapping and multi-criteria prioritization tool for **2,057 Level 12 Ugandan sub-watersheds** (`Flag05 = 1` nationally masked IPT domain, 20.85 M ha). Built for direct hosting on GitHub Pages with no build step or backend server required.

## Features
- **Interactive Polygon Map (Leaflet + Canvas):** Renders all 2,057 WWF HydroBASINS Level 12 watershed polygons with Carto Light, OpenStreetMap, and Esri Satellite basemaps, adjustable fill opacity, distance measurement tool, and click-to-inspect popups with drill-down pillar scorecards.
- **Colour-by Modes:** Priority Tier (Top 5% / 15% / 30% / rest), continuous Priority Score, Water Management Zone, Tourism Potential (PA13 proximity), and Local Government Institutional Capacity (LGMSD PA 2025).
- **3-Pillar Multi-Criteria Scoring (`PERCENTRANK.INC`):**
  - **Ecosystem Services (default 50%):** Baseline per-hectare Sediment export, Nitrogen export, Phosphorus export, Carbon stock density, and Annual Water Yield depth (`wyield_mn_v03`), plus optional `v04_SLM01` avoided-export / carbon-gain per-ha metrics.
  - **Government Institutions (default 25%):** Group 12 LGMSD PA 2025 indicators (`InstCap_v01CombScore`, `InstCap_v01InfScore`, `InstCap_v01WandSScore`, `InstCap_v01HRScore`, and categorical `InstCap_v01` tier).
  - **Supplemental Context (default 25%):** Wetland share of watershed, Degraded share of total wetland, Population density (2024), and LULC shares (Farmed, Forest, Bush/Woodland, Grassland).
- **Cascading & Range Filters:** Water Management Zone, Basin, Catchment, Tourism Potential (`PA13` 0 / 25 / 50 / 100 km buffers from Ducenne, Nov 2026), Institutional Capacity rating, open-water lake exclusion, Supplemental percentage/density sliders, and text search.
- **Ranked Table & CSV Export:** Click any row to zoom to the watershed and open its scorecard; export the full filtered ranking with pillar sub-scores and active indicators to CSV.

## Publish on GitHub Pages
1. Create a new repository on GitHub (e.g., `UgandaWatershedPrioritization_v01`).
2. Unzip `UgandaWatershedPrioritization_v01.zip` and upload all files (preserving the `data/` folder containing `data.js` and `watersheds.js`) to the root of the repository.
3. In GitHub, go to **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `/ (root)` → Save**.
4. Open `https://<your-username>.github.io/<repo-name>/` (typically live within 1–2 minutes).

To preview locally: double-click `index.html` (works offline via `file://` except basemap tiles) or run `python -m http.server` in this folder and visit `http://localhost:8000`.

## Files Included
- `index.html` — Application layout, filters, KPIs, and Leaflet map container
- `style.css` — Responsive styling and print/mobile layout
- `app.js` — Scoring engine (`PERCENTRANK.INC`), cascading filters, Canvas polygon rendering, popups, distance tool, and CSV exporter
- `data/data.js` — Default model weights/variables and attributes for all 2,057 watersheds
- `data/watersheds.js` — Reprojected (`EPSG:4326`) Level 12 watershed polygon geometries (`n = 2,057`)
