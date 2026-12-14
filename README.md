# Uganda Watershed Prioritization (IPT)

Interactive web mapping and multi-criteria prioritization tool for **2,003 terrestrial Level 12 Ugandan sub-watersheds** (`Flag05 = 1` nationally masked IPT domain, 20.14 M ha, excluding open-water lake polygons `LAKE = 1` and border-centroid zones `Flag02 = 0`). Built for direct hosting on GitHub Pages with no build step or backend server required.

## Features
- **Interactive Polygon Map (Leaflet + Canvas):** Renders all 2,003 WWF HydroBASINS Level 12 terrestrial watershed polygons over **OpenStreetMap** (default), **Esri Satellite**, and **Esri Topographic** basemaps, with adjustable fill opacity, distance measurement tool, and click-to-inspect popups with drill-down pillar scorecards.
- **Hollow Polygon Overlay Layers & Map Labels:** Toggleable hollow boundaries on top of the hydrosheds for **Districts with institutional assessments** (13 candidate LGs, purple `#6A1B9A` outline matching the Government Institutions pillar), **13 Protected area polygons (`PA13`)** (teal `#00838F` outline matching the Tourism pillar), **Water management zones** (4 WMZs), and **Basins** (9 basins), with optional permanent map labels when selected.
- **Filters:** Minimum watershed area (`ha`) and minimum SLM intervention area (`ha`) at the top, cascading Water Management Zone → Basin → Catchment selectors, a single **Within 100 km of PA13** toggle button plus proximity tier filter, LGMSD PA 2025 capacity filter, and search.
- **4-Pillar Multi-Criteria Scoring (`PERCENTRANK.INC`):** **Ecosystem Services** (45%), **Tourism** (15%, with `0 km`, `25 km`, `50 km`, `Within 100 km` toggle buttons under Pillar weights), **Government Institutions** (20%), and **Supplemental Context** (20%).
- **Formatted Excel Export (`.xlsx`):** Exports `uganda_watershed_prioritization.xlsx` (`Ranked_Watersheds`, `SLM_Benefits_Top200`, and `Model_Summary`) with non-technical labels in Row 1, database variable names (with underscores) in hidden Row 2, selected variables (original values and percentile scores), pillar scores, final priority score, and SLM variables.

## Publish on GitHub Pages
1. Unzip `UgandaWatershedExplorer_v05.zip` to a local folder.
2. Open your repository (`UgandaWatershedExplorer`) on GitHub, click **Add file → Upload files**, and drag all extracted items (`index.html`, `style.css`, `app.js`, `README.md`, and the `data` folder containing `data.js`, `watersheds.js`, and `overlays.js`) into the upload box to replace the previous files.
3. Click **Commit changes**; GitHub Pages will rebuild `https://midnightvargen.github.io/UgandaWatershedExplorer/` automatically within 1–2 minutes.
