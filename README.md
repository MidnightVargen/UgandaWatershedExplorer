# Uganda Watershed Prioritization (IPT)

Interactive web mapping and multi-criteria prioritization tool for **2,003 terrestrial Level 12 Ugandan sub-watersheds** (`Flag05 = 1` nationally masked IPT domain, 20.14 M ha, excluding open-water lake polygons `LAKE = 1` and border-centroid zones `Flag02 = 0`). Built for direct hosting on GitHub Pages with no build step or backend server required.

## Features
- **Interactive Polygon Map (Leaflet + Canvas):** Renders all 2,003 WWF HydroBASINS Level 12 terrestrial watershed polygons over **OpenStreetMap** (default), **Esri Satellite**, and **Esri Topographic** basemaps, with adjustable fill opacity, distance measurement tool, and click-to-inspect popups with drill-down pillar scorecards.
- **Colour-by Modes:** Priority Tier (Top 5% / 15% / 30% / rest), continuous Priority Score, Water Management Zone, Tourism Potential (PA13 proximity), and Local Government Institutional Capacity (LGMSD PA 2025).
- **4-Pillar Multi-Criteria Scoring (`PERCENTRANK.INC`):**
  - **Ecosystem Services (default 45%):** Baseline per-hectare Sediment export, Nitrogen export, Phosphorus export, Carbon stock density, and Annual Water Yield depth (`wyield_mn_v03`), plus optional Seasonal Water Yield (`bflow_mn_v03`, `qflow_mn_v03`) and `v04_SLM01` avoided-export / carbon-gain per-ha metrics.
  - **Tourism (default 15%):** Proximity to the 13 UWA-visited protected areas (`PA13_000km`, `PA13_025km`, `PA13_050km`, `PA13_100km` from Ducenne, Nov 2026 / WDPA 2025), with quick-toggle buttons (`0 km`, `25 km`, `50 km`, `Within 100 km`) right inside the Pillar weights tab as well as full direction/weight controls in the Variables tab.
  - **Government Institutions (default 20%):** Group 13 LGMSD PA 2025 indicators (`InstCap_v01CombScore`, `InstCap_v01InfScore`, `InstCap_v01WandSScore`, `InstCap_v01HRScore`, and categorical `InstCap_v01` tier).
  - **Supplemental Context (default 20%):** Wetland share of watershed, Degraded share of total wetland, Population density (2024), LULC shares (Farmed, Forest, Bush/Woodland, Grassland), and Protected Area share (`PA_Share_Watershed`) — each individually toggleable with custom direction (`Higher +` / `Lower −`) and weight.
- **Domain Filters:** Water Management Zone, Basin, Catchment, Tourism Potential (`PA13` 0 / 25 / 50 / 100 km buffers), Institutional Capacity rating, and text search.
- **Ranked Table & CSV Export:** Click any row to zoom to the watershed and open its scorecard; export the full filtered ranking with pillar sub-scores and active indicators to CSV.

## Publish on GitHub Pages
1. Unzip `UgandaWatershedExplorer_v03.zip` to a local folder.
2. Open your repository (`UgandaWatershedExplorer`) on GitHub, click **Add file → Upload files**, and drag all extracted items (`index.html`, `style.css`, `app.js`, `README.md`, and the `data` folder containing `data.js` and `watersheds.js`) into the upload box to replace the previous files.
3. Click **Commit changes**; GitHub Pages will rebuild `https://midnightvargen.github.io/UgandaWatershedExplorer/` automatically within 1–2 minutes.

## Files Included
- `index.html` — Application layout, filters, KPIs, and Leaflet map container
- `style.css` — Responsive styling and Tourism buffer toggle button styles
- `app.js` — 4-pillar scoring engine (`PERCENTRANK.INC`), cascading filters, Canvas polygon rendering, popups, distance tool, and CSV exporter
- `data/data.js` — Default model weights/variables (4 pillars) and attributes for all 2,003 terrestrial watersheds
- `data/watersheds.js` — Reprojected (`EPSG:4326`) Level 12 watershed polygon geometries (`n = 2,003`)
