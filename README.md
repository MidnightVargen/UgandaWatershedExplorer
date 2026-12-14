# Uganda Watershed Prioritization (IPT)

Interactive web mapping and multi-criteria prioritization tool for **2,003 terrestrial Level 12 Ugandan sub-watersheds** (`Flag05 = 1` nationally masked IPT domain, 20.14 M ha, excluding open-water lake polygons `LAKE = 1` and border-centroid zones `Flag02 = 0`). Built for direct hosting on GitHub Pages with no build step or backend server required.

## Features
- **Interactive Polygon Map (Leaflet + Canvas):** Renders all 2,003 WWF HydroBASINS Level 12 terrestrial watershed polygons over **OpenStreetMap** (default), **Esri Satellite**, and **Esri Topographic** basemaps, with priority tiers at **Top 10%**, **Top 10–25%**, **25–50%**, and **Lowest 50%** (dark green → light green → yellow → light orange).
- **Organized Filters & Hollow Polygon Overlays:**
  - **Area Thresholds:** Default minimum watershed area of **500 ha** (`fMinWsArea = 500`) and optional minimum SLM intervention area (`ha`).
  - **Hydrological Hierarchy:** Cascading Water Management Zone → Basin → Catchment selectors plus hollow boundary overlays for **Water management zones (4 WMZs)** and **Basins (9 basins)**.
  - **Tourism:** Includes quick-toggle buttons (`0 km`, `25 km`, `50 km`, `Within 100 km`) for PA13 distance variables, the **Within 100 km of PA13** filter button, PA13 tier selector, and the hollow **13 Protected area polygons (`PA13`)** overlay (`#00838F`).
  - **Governance:** LGMSD PA 2025 capacity filter and the hollow **Districts with institutional assessments (13)** overlay (`#6A1B9A` purple outline).
  - **Map Labels:** Toggleable permanent labels on active overlay boundaries (`Show map labels on selected overlays`).
- **4-Pillar Multi-Criteria Scoring (`PERCENTRANK.INC`):** **Ecosystem Services** (45%, including baseline SDR, NDR, AWY, SWY `bflow_mn_v03` & `qflow_mn_v03`, Carbon, and `v04_SLM01` metrics), **Tourism** (15%), **Government Institutions** (20%), and **Supplemental Context** (20%).
- **Formatted Excel Export (`.xlsx`):** Exports `uganda_watershed_prioritization.xlsx` (`Ranked_Watersheds`, `SLM_Benefits_Top200`, and `Model_Summary`) with non-technical labels in Row 1 and database variable names (with underscores) in hidden Row 2.

## Publish on GitHub Pages
1. Unzip `UgandaWatershedExplorer_v06.zip` to a local folder.
2. Open your repository (`UgandaWatershedExplorer`) on GitHub, click **Add file → Upload files**, and drag all extracted items (`index.html`, `style.css`, `app.js`, `README.md`, and the `data` folder containing `data.js`, `watersheds.js`, and `overlays.js`) into the upload box to replace the previous files.
3. Click **Commit changes**; GitHub Pages will rebuild `https://midnightvargen.github.io/UgandaWatershedExplorer/` automatically within 1–2 minutes.
