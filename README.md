# Uganda Watershed Prioritization (IPT)

Interactive web mapping and multi-criteria prioritization tool for **2,003 terrestrial Level 12 Ugandan sub-watersheds** (`Flag05 = 1` nationally masked IPT domain, 20.14 M ha, excluding open-water lake polygons `LAKE = 1` and border-centroid zones `Flag02 = 0`). Built for direct hosting on GitHub Pages with no build step or backend server required.

## Features
- **Interactive Polygon Map (Leaflet + Canvas):** Renders all 2,003 WWF HydroBASINS Level 12 terrestrial watershed polygons over **OpenStreetMap** (default), **Esri Satellite**, and **Esri Topographic** basemaps, with adjustable fill opacity, distance measurement tool, and click-to-inspect popups with drill-down pillar scorecards.
- **Filters:** Minimum watershed area (`ha`) and minimum SLM intervention area (`ha`) at the top, cascading Water Management Zone → Basin → Catchment selectors, a single **Within 100 km of PA13** toggle button plus proximity tier filter, LGMSD PA 2025 capacity filter, and search.
- **4-Pillar Multi-Criteria Scoring (`PERCENTRANK.INC`):**
  - **Ecosystem Services (default 45%):** Baseline per-hectare Sediment export, Nitrogen export, Phosphorus export, Carbon stock density, and Annual Water Yield depth (`wyield_mn_v03`), plus optional Seasonal Water Yield (`bflow_mn_v03`, `qflow_mn_v03`) and `v04_SLM01` avoided-export / carbon-gain per-ha metrics.
  - **Tourism (default 15%):** Includes quick-toggle buttons (`0 km`, `25 km`, `50 km`, `Within 100 km`) right inside the **Pillar weights** tab as well as full direction/weight controls in the **Variables** tab.
  - **Government Institutions (default 20%):** Group 13 LGMSD PA 2025 indicators (`InstCap_v01CombScore`, `InstCap_v01InfScore`, `InstCap_v01WandSScore`, `InstCap_v01HRScore`, and categorical `InstCap_v01` tier).
  - **Supplemental Context (default 20%):** Wetland share of watershed, Degraded share of total wetland, Population density (2024), LULC shares (Farmed, Forest, Bush/Woodland, Grassland), and Protected Area share (`PA_Share_Watershed`) — each individually toggleable with custom direction (`Higher +` / `Lower −`) and weight.
- **Formatted Excel Export (`.xlsx`):** Exports a styled workbook (`Ranked_Watersheds` + `Model_Summary`) with non-technical labels in Row 1, database column names (with underscores) in a hidden Row 2, and all selected variables (original values and percentile scores), pillar scores, final priority score, rank, and SLM variables.

## Publish on GitHub Pages
1. Unzip `UgandaWatershedExplorer_v04.zip` to a local folder.
2. Open your repository (`UgandaWatershedExplorer`) on GitHub, click **Add file → Upload files**, and drag all extracted items (`index.html`, `style.css`, `app.js`, `README.md`, and the `data` folder containing `data.js` and `watersheds.js`) into the upload box to replace the previous files.
3. Click **Commit changes**; GitHub Pages will rebuild `https://midnightvargen.github.io/UgandaWatershedExplorer/` automatically within 1–2 minutes.
