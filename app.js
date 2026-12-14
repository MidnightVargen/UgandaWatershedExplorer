(function(){
"use strict";
var M = window.MODEL, W = window.WATERSHEDS, GEO = window.WATERSHED_GEO, SLM_META = window.SLM_EXPORT_VARS || [];

var PCOL = {
  "Ecosystem Services":      "#1565C0",
  "Tourism":                 "#00838F",
  "Government Institutions": "#6A1B9A",
  "Supplemental Context":    "#EF6C00"
};
var TIERS = [
  ["Tier 1 (Top 10%)",       "#1b5e20"],
  ["Tier 2 (10\u201325%)",       "#66bb6a"],
  ["Tier 3 (25\u201350%)",       "#fdd835"],
  ["Tier 4 (50\u201375%)",       "#ffcc80"],
  ["Tier 5 (Lowest 25%)",    "#ff8a65"]
];
var WMZ_COL = {
  "Albert WMZ":     "#1e88e5",
  "Kyoga WMZ":      "#fb8c00",
  "Upper Nile WMZ": "#8e24aa",
  "Victoria WMZ":   "#2e7d32"
};
var TOUR_COL = {
  0:   ["Intersects (0 km)", "#0d47a1"],
  25:  [">0 to 25 km",       "#1976d2"],
  50:  [">25\u201350 km",    "#4fc3f7"],
  100: [">50\u2013100 km",   "#b3e5fc"],
  999: ["Outside 100 km",    "#cfd8dc"]
};
var INST_COL = {
  "Highly Satisfactory":     "#1b5e20",
  "Moderately Satisfactory": "#f57c00",
  "Below CAPS":              "#c62828",
  "No Data":                 "#cfd8dc"
};

var $ = function(id){ return document.getElementById(id); };
var DEF = JSON.parse(JSON.stringify(M));
var state = JSON.parse(JSON.stringify(M));
var tourFilterBands = { 0: false, 25: false, 50: false, 100: false };
var govCats = {
  "Highly Satisfactory": false,
  "Moderately Satisfactory": false,
  "Below CAPS": false
};

// Lookup watershed record by Lev12_ID
var wById = {};
W.forEach(function(w){ wById[w.id] = w; });

// ---------- map (OpenStreetMap default; key-free basemaps) ----------
var map = L.map("map", { preferCanvas: true }).setView([1.35, 32.4], 7);
var baseMaps = {
  "OpenStreetMap": L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }),
  "Satellite": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 18,
    attribution: "Tiles &copy; Esri"
  }),
  "Topographic": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 18,
    attribution: "Tiles &copy; Esri"
  })
};
baseMaps["OpenStreetMap"].addTo(map);
L.control.layers(baseMaps, null, { position: "topleft" }).addTo(map);
L.control.scale({ metric: true, imperial: false, position: "bottomright" }).addTo(map);

// Shared Canvas renderer & persistent polygon layers (built once for fast re-styling)
var polyRenderer = L.canvas({ padding: 0.5 });
var polyGroup = L.layerGroup().addTo(map);
var polyLayers = {}, inMap = {}, selectedId = null;

// ---------- distance measurement tool ----------
var measuring = false, mPts = [], mLayer = L.layerGroup().addTo(map);
var mHover = L.polyline([], { color: "#c62828", weight: 2, dashArray: "4,4", opacity: 0.75, interactive: false }).addTo(map);
var mBtn = null, mBox = null, mReadout = null;
function fmtDist(m){ return m >= 1000 ? (m / 1000).toFixed(2) + " km" : Math.round(m) + " m"; }
function totalDist(pts){ var d = 0; for(var i = 1; i < pts.length; i++) d += pts[i-1].distanceTo(pts[i]); return d; }
function redrawMeasure(){
  mLayer.clearLayers();
  mHover.setLatLngs([]);
  if(mPts.length > 1) L.polyline(mPts, { color: "#c62828", weight: 3, dashArray: "6,6", interactive: false }).addTo(mLayer);
  mPts.forEach(function(pt){ L.circleMarker(pt, { radius: 4, color: "#c62828", weight: 2, fillColor: "#fff", fillOpacity: 1, interactive: false }).addTo(mLayer); });
  if(mReadout) mReadout.textContent = mPts.length ? "Distance: " + fmtDist(totalDist(mPts)) + " (" + mPts.length + " pt" + (mPts.length > 1 ? "s" : "") + ")" : "Click map or watersheds to measure";
}
function addMeasurePt(latlng){ mPts.push(latlng); redrawMeasure(); }
function clearMeasure(){ mPts = []; redrawMeasure(); }
function setMeasuring(on){
  measuring = on;
  map.getContainer().style.cursor = on ? "crosshair" : "";
  if(mBtn){ mBtn.style.background = on ? "#e8f5e9" : "#fff"; mBtn.style.color = on ? "#1b4332" : "#333"; }
  if(mBox) mBox.style.display = on ? "inline-flex" : "none";
  if(!on) clearMeasure();
}
var MeasureCtrl = L.Control.extend({
  options: { position: "topleft" },
  onAdd: function(){
    var wrap = L.DomUtil.create("div", "leaflet-control");
    wrap.style.cssText = "display:flex;align-items:center;gap:6px;";
    var bar = L.DomUtil.create("div", "leaflet-bar", wrap);
    mBtn = L.DomUtil.create("a", "", bar);
    mBtn.href = "#"; mBtn.title = "Measure distance (click map or watersheds)";
    mBtn.style.cssText = "width:30px;height:30px;display:flex;align-items:center;justify-content:center;color:#333;background:#fff;";
    mBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/></svg>';
    mBox = L.DomUtil.create("div", "", wrap);
    mBox.style.cssText = "display:none;align-items:center;gap:8px;background:#fff;padding:5px 10px;border-radius:4px;box-shadow:0 1px 5px rgba(0,0,0,.35);font:12px/1.3 system-ui,sans-serif;color:#222;white-space:nowrap;";
    mReadout = L.DomUtil.create("span", "", mBox);
    mReadout.style.fontWeight = "600";
    var clr = L.DomUtil.create("a", "", mBox); clr.href = "#"; clr.textContent = "Clear"; clr.style.color = "#1565C0";
    var ext = L.DomUtil.create("a", "", mBox); ext.href = "#"; ext.textContent = "Exit"; ext.style.color = "#c62828";
    L.DomEvent.disableClickPropagation(wrap);
    mBtn.onclick = function(e){ L.DomEvent.preventDefault(e); setMeasuring(!measuring); };
    clr.onclick = function(e){ L.DomEvent.preventDefault(e); clearMeasure(); };
    ext.onclick = function(e){ L.DomEvent.preventDefault(e); setMeasuring(false); };
    return wrap;
  }
});
map.addControl(new MeasureCtrl());
map.on("click", function(e){ if(measuring) addMeasurePt(e.latlng); });
map.on("mousemove", function(e){
  if(!measuring || !mPts.length) return;
  mHover.setLatLngs([mPts[mPts.length - 1], e.latlng]);
  if(mReadout) mReadout.textContent = "Distance: " + fmtDist(totalDist(mPts.concat([e.latlng]))) + " (" + mPts.length + " pt" + (mPts.length > 1 ? "s" : "") + ")";
});
document.addEventListener("keydown", function(e){ if(e.key === "Escape" && measuring) setMeasuring(false); });

// ---------- build polygon layers once ----------
function initPolygons(){
  if(!GEO || !GEO.features) return;
  GEO.features.forEach(function(feat){
    var id = feat.id != null ? feat.id : (feat.properties && feat.properties.id);
    var w = wById[id];
    if(!w) return;
    var lyr = L.geoJSON(feat, {
      renderer: polyRenderer,
      style: { color: "#4a5a4e", weight: 0.45, opacity: 0.7, fillColor: "#9e9e9e", fillOpacity: 0.65 }
    });
    lyr.eachLayer(function(sub){
      sub._wid = id;
      sub.on("mouseover", function(){
        if(measuring) return;
        if(selectedId !== id) sub.setStyle({ weight: 1.8, color: "#111" });
      });
      sub.on("mouseout", function(){
        if(selectedId !== id) sub.setStyle({ weight: 0.45, color: "#4a5a4e" });
      });
      sub.on("click", function(ev){
        L.DomEvent.stopPropagation(ev);
        if(measuring){ addMeasurePt(ev.latlng); return; }
        selectWatershed(id, ev.latlng, false);
      });
    });
    polyLayers[id] = lyr;
    inMap[id] = false;
  });
}

function selectWatershed(id, latlng, zoomTo){
  var prev = selectedId;
  selectedId = id;
  if(prev != null && polyLayers[prev]){
    polyLayers[prev].setStyle({ weight: 0.45, color: "#4a5a4e" });
  }
  var lyr = polyLayers[id], w = wById[id];
  if(!lyr || !w) return;
  lyr.setStyle({ weight: 2.5, color: "#000" });
  if(zoomTo){
    map.fitBounds(lyr.getBounds(), { padding: [50, 50], maxZoom: 11 });
  }
  var pt = latlng || L.latLng(w.lat, w.lng);
  L.popup({ maxWidth: 375 }).setLatLng(pt).setContent(popupHtml(w)).openOn(map);
  highlightTableRow(id);
}

function highlightTableRow(id){
  document.querySelectorAll("#rankTable tbody tr.selected-row").forEach(function(tr){ tr.classList.remove("selected-row"); });
  var tr = document.querySelector('#rankTable tbody tr[data-id="' + id + '"]');
  if(tr) tr.classList.add("selected-row");
}

// ---------- cascading hierarchy dropdowns ----------
function uniqueSorted(list){
  var m = {}, out = [];
  list.forEach(function(v){ if(v && !m[v]){ m[v] = 1; out.push(v); } });
  return out.sort();
}
function fillSelect(id, vals, preserve){
  var el = $(id), cur = preserve ? el.value : "all";
  el.innerHTML = '<option value="all">(All)</option>' + vals.map(function(v){ return '<option value="' + v + '">' + v + '</option>'; }).join("");
  el.value = (cur !== "all" && vals.indexOf(cur) >= 0) ? cur : "all";
}
function syncHierarchy(){
  var wmz = $("fWmz").value;
  var sub1 = wmz === "all" ? W : W.filter(function(x){ return x.wmz === wmz; });
  fillSelect("fBasin", uniqueSorted(sub1.map(function(x){ return x.basin; })), true);
  var basin = $("fBasin").value;
  var sub2 = basin === "all" ? sub1 : sub1.filter(function(x){ return x.basin === basin; });
  fillSelect("fCatchment", uniqueSorted(sub2.map(function(x){ return x.catchment; })), true);
}
fillSelect("fWmz", uniqueSorted(W.map(function(x){ return x.wmz; })), false);
syncHierarchy();

// ---------- variable & weight UI ----------
function styleDir(el){
  var hi = el.value === "higher";
  el.style.setProperty("background-color", hi ? "#e8f5e9" : "#ffebee", "important");
  el.style.setProperty("color", hi ? "#1b5e20" : "#b71c1c", "important");
  el.style.setProperty("border-color", hi ? "#66bb6a" : "#ef9a9a", "important");
}

function ensureVarCtrls(){
  if($("varCtrlBar")) return;
  var vl = $("varList");
  if(!vl || !vl.parentNode) return;
  var bar = document.createElement("div");
  bar.id = "varCtrlBar";
  bar.style.cssText = "display:flex;gap:8px;margin:8px 0 10px;";
  var clr = document.createElement("button");
  clr.type = "button"; clr.id = "clearVarsBtn"; clr.textContent = "Clear all";
  clr.style.cssText = "flex:1;padding:6px 10px;border:1px solid #ccc;border-radius:4px;background:#f5f5f5;color:#222;font:600 12px/1.2 system-ui,sans-serif;cursor:pointer;";
  var rst = document.createElement("button");
  rst.type = "button"; rst.id = "resetVarsBtn"; rst.textContent = "Reset to defaults";
  rst.style.cssText = "flex:1;padding:6px 10px;border:1px solid #2d6a4f;border-radius:4px;background:#2d6a4f;color:#fff;font:600 12px/1.2 system-ui,sans-serif;cursor:pointer;";
  clr.onclick = function(){ state.vars.forEach(function(v){ v.include = false; }); buildWeights(); buildVars(); update(); };
  rst.onclick = function(){ state.vars = JSON.parse(JSON.stringify(DEF.vars)); buildWeights(); buildVars(); update(); };
  bar.appendChild(clr); bar.appendChild(rst);
  vl.parentNode.insertBefore(bar, vl);
}

function renderTourismButtons(){
  var bandDefs = [
    { band: 0,   lbl: "Intersects (0 km)", title: "Filter to hydrosheds intersecting the 13 visited protected areas (0 km)" },
    { band: 25,  lbl: ">0 to 25 km",       title: "Filter to hydrosheds >0 to 25 km from the 13 visited protected areas" },
    { band: 50,  lbl: ">25\u201350 km",    title: "Filter to hydrosheds >25 to 50 km from the 13 visited protected areas" },
    { band: 100, lbl: ">50\u2013100 km",   title: "Filter to hydrosheds >50 to 100 km from the 13 visited protected areas" }
  ];
  var tBtns = bandDefs.map(function(b){
    var on = !!tourFilterBands[b.band];
    return '<button type="button" class="tbuf-btn' + (on ? ' on' : '') + '" data-band="' + b.band + '" title="' + b.title + '">' +
      (on ? '&#10003; ' : '') + b.lbl + '</button>';
  }).join("");
  if($("filterTourBtnGrid")){
    $("filterTourBtnGrid").innerHTML = tBtns;
  }
  syncNoTourismBtn();
  syncGovernanceBtns();
  document.querySelectorAll(".tbuf-btn").forEach(function(btn){
    btn.onclick = function(){
      var b = +btn.dataset.band;
      tourFilterBands[b] = !tourFilterBands[b];
      renderTourismButtons();
      window._fit = true;
      update();
    };
  });
}

function buildWeights(){
  $("pillarList").innerHTML = state.pillars.map(function(p, i){
    return '<div class="prow" style="border-left-color:' + PCOL[p.name] + '">' +
      '<div class="ph"><span>' + p.name + '</span><span id="pw' + i + '">' + p.weight.toFixed(2) + '</span></div>' +
      '<input type="range" min="0" max="1" step="0.05" value="' + p.weight + '" data-i="' + i + '" class="pslider">' +
      '<small id="pe' + i + '"></small>' +
    '</div>';
  }).join("");

  document.querySelectorAll(".pslider").forEach(function(el){
    el.oninput = function(){
      state.pillars[+el.dataset.i].weight = +el.value;
      $("pw" + el.dataset.i).textContent = (+el.value).toFixed(2);
      update();
    };
  });
  renderTourismButtons();
  syncNoTourismBtn();
}

function buildVars(){
  ensureVarCtrls();
  var h = "";
  state.pillars.forEach(function(p){
    var btnCss = "padding:2px 6px;font:600 10px/1.2 system-ui,sans-serif;border-radius:3px;cursor:pointer;color:#fff;background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.45);";
    h += '<div class="vgroup" style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:' + PCOL[p.name] + ';">' +
      '<span>' + p.name + '</span>' +
      '<span style="display:inline-flex;gap:4px;flex-shrink:0;">' +
        '<button type="button" class="vp-clear" data-pillar="' + p.name + '" title="Clear all variables under ' + p.name + '" style="' + btnCss + '">Clear</button>' +
        '<button type="button" class="vp-reset" data-pillar="' + p.name + '" title="Reset variables under ' + p.name + ' to defaults" style="' + btnCss + '">Reset</button>' +
      '</span></div>';
    state.vars.forEach(function(v, i){
      if(v.pillar !== p.name) return;
      h += '<div class="vrow' + (v.include ? '' : ' off') + '">' +
        '<input type="checkbox" data-i="' + i + '" class="vinc"' + (v.include ? ' checked' : '') + '>' +
        '<span title="CSV column: ' + v.key + '">' + v.name + '</span>' +
        '<select data-i="' + i + '" class="vdir">' +
          '<option value="higher" style="background:#e8f5e9;color:#1b5e20"' + (v.dir === "higher" ? ' selected' : '') + '>Higher +</option>' +
          '<option value="lower" style="background:#ffebee;color:#b71c1c"' + (v.dir === "lower" ? ' selected' : '') + '>Lower &minus;</option>' +
        '</select>' +
        '<input type="number" min="0" step="0.25" value="' + v.weight + '" data-i="' + i + '" class="vw">' +
      '</div>';
    });
  });
  $("varList").innerHTML = h;
  document.querySelectorAll(".vp-clear").forEach(function(b){
    b.onclick = function(){
      var p = b.dataset.pillar;
      state.vars.forEach(function(v){ if(v.pillar === p) v.include = false; });
      buildVars(); update();
    };
  });
  document.querySelectorAll(".vp-reset").forEach(function(b){
    b.onclick = function(){
      var p = b.dataset.pillar;
      state.vars.forEach(function(v, idx){ if(v.pillar === p) state.vars[idx] = JSON.parse(JSON.stringify(DEF.vars[idx])); });
      buildVars(); update();
    };
  });
  document.querySelectorAll(".vinc").forEach(function(e){
    e.onchange = function(){
      var idx = +e.dataset.i;
      state.vars[idx].include = e.checked;
      e.parentNode.classList.toggle("off", !e.checked);
      update();
    };
  });
  document.querySelectorAll(".vdir").forEach(function(e){ styleDir(e); e.onchange = function(){ state.vars[+e.dataset.i].dir = e.value; styleDir(e); update(); }; });
  document.querySelectorAll(".vw").forEach(function(e){ e.oninput = function(){ state.vars[+e.dataset.i].weight = Math.max(0, +e.value || 0); update(); }; });
}

// Tabs
document.querySelectorAll(".tab").forEach(function(t){
  t.onclick = function(){
    document.querySelectorAll(".tab").forEach(function(x){ x.classList.remove("active"); });
    document.querySelectorAll(".panel").forEach(function(x){ x.classList.remove("active"); });
    t.classList.add("active");
    $("tab-" + t.dataset.tab).classList.add("active");
  };
});

function isNoTourismActive(){
  return !tourFilterBands[0] && !tourFilterBands[25] && !tourFilterBands[50] && !tourFilterBands[100];
}

function syncNoTourismBtn(){
  var btn = $("btnNoTourism");
  if(!btn) return;
  var offAll = isNoTourismActive();
  btn.classList.toggle("active", offAll);
  btn.setAttribute("aria-pressed", offAll ? "true" : "false");
}

// Filter bindings
$("fMinWsArea").oninput = function(){ update(); };
$("fMinSlmArea").oninput = function(){ update(); };
$("fWmz").onchange = function(){ syncHierarchy(); window._fit = true; update(); };
$("fBasin").onchange = function(){ syncHierarchy(); window._fit = true; update(); };
$("fCatchment").onchange = function(){ window._fit = true; update(); };
$("btnNoTourism").onclick = function(){
  tourFilterBands = { 0: false, 25: false, 50: false, 100: false };
  renderTourismButtons();
  window._fit = true;
  update();
};
var GOV_CAT_BTNS = [
  { id: "btnGovHighly", cat: "Highly Satisfactory" },
  { id: "btnGovMod",    cat: "Moderately Satisfactory" },
  { id: "btnGovBelow",  cat: "Below CAPS" }
];
function hasAnyGovFilter(){
  return Object.keys(govCats).some(function(k){ return !!govCats[k]; });
}
function syncGovernanceBtns(){
  var dotCol = {
    "Highly Satisfactory": "#1b5e20",
    "Moderately Satisfactory": "#f57c00",
    "Below CAPS": "#c62828"
  };
  GOV_CAT_BTNS.forEach(function(item){
    var b = $(item.id);
    if(!b) return;
    var on = !!govCats[item.cat];
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.innerHTML = '<span class="gov-dot" style="background:' + dotCol[item.cat] + '"></span>' + (on ? "&#10003; " : "") + item.cat;
  });
  var clrBtn = $("btnClearGov");
  if(clrBtn){
    var anyOn = hasAnyGovFilter();
    clrBtn.classList.toggle("active", !anyOn);
    clrBtn.setAttribute("aria-pressed", (!anyOn) ? "true" : "false");
    clrBtn.innerHTML = (!anyOn ? "&#10003; " : "") + "Clear all Government Institutions filters";
  }
}
GOV_CAT_BTNS.forEach(function(item){
  var b = $(item.id);
  if(!b) return;
  b.onclick = function(){
    govCats[item.cat] = !govCats[item.cat];
    syncGovernanceBtns();
    window._fit = true;
    update();
  };
});
$("btnClearGov").onclick = function(){
  govCats = {
    "Highly Satisfactory": false,
    "Moderately Satisfactory": false,
    "Below CAPS": false
  };
  syncGovernanceBtns();
  window._fit = true;
  update();
};
["colorBy", "fillOpacity", "fTier"].forEach(function(id){ $(id).onchange = update; });
$("fSearch").oninput = function(){ window._fit = true; update(); };
["ovDistricts", "ovPa13", "ovWmz", "ovBasins", "ovLabels"].forEach(function(id){
  if($(id)) $(id).onchange = function(){ syncOverlaysAndLabels(); update(); };
});

$("resetBtn").onclick = function(){
  $("fMinWsArea").value = "500";
  $("fMinSlmArea").value = "";
  $("fWmz").value = "all";
  syncHierarchy();
  $("fBasin").value = "all";
  $("fCatchment").value = "all";
  tourFilterBands = { 0: false, 25: false, 50: false, 100: false };
  renderTourismButtons();
  govCats = {
    "Highly Satisfactory": false,
    "Moderately Satisfactory": false,
    "Below CAPS": false
  };
  syncGovernanceBtns();
  $("fTier").value = "all";
  $("fSearch").value = "";
  ["ovDistricts", "ovPa13", "ovWmz"].forEach(function(id){ if($(id)) $(id).checked = false; });
  if($("ovBasins")) $("ovBasins").checked = true;
  if($("ovLabels")) $("ovLabels").checked = true;
  syncOverlaysAndLabels();
  window._fit = true;
  update();
};
$("resetW").onclick = function(){
  state.pillars = JSON.parse(JSON.stringify(DEF.pillars));
  state.vars.forEach(function(v, idx){
    if(v.pillar === "Tourism") state.vars[idx] = JSON.parse(JSON.stringify(DEF.vars[idx]));
  });
  buildWeights();
  buildVars();
  syncNoTourismBtn();
  update();
};

// ---------- filtering ----------
function filtered(){
  var minWs  = parseFloat($("fMinWsArea").value);
  var minSlm = parseFloat($("fMinSlmArea").value);
  var hasMinWs  = !isNaN(minWs) && minWs > 0;
  var hasMinSlm = !isNaN(minSlm) && minSlm > 0;

  var wmz   = $("fWmz").value;
  var basin = $("fBasin").value;
  var cat   = $("fCatchment").value;
  var q     = $("fSearch").value.trim().toLowerCase();

  return W.filter(function(w){
    if(hasMinWs && (w.area_ha == null || w.area_ha < minWs)) return false;
    if(hasMinSlm && (w.slm_ha == null || w.slm_ha < minSlm)) return false;
    if(wmz !== "all" && w.wmz !== wmz) return false;
    if(basin !== "all" && w.basin !== basin) return false;
    if(cat !== "all" && w.catchment !== cat) return false;
    if(!isNoTourismActive()){
      if(!tourFilterBands[w.pa_band]) return false;
    }
    var selGovCats = Object.keys(govCats).filter(function(k){ return !!govCats[k]; });
    if(selGovCats.length > 0){
      if(selGovCats.indexOf(w.InstCap_v01) < 0) return false;
    }
    if(q){
      var hay = (w.id + " " + w.hybas + " " + (w.catchment || "") + " " + (w.basin || "") + " " + (w.wmz || "") + " " + (w.dname2024 || "")).toLowerCase();
      if(hay.indexOf(q) < 0) return false;
    }
    return true;
  });
}

function tierMatch(w, tVal){
  if(!tVal || tVal === "all") return true;
  return tVal.split(",").indexOf(String(w._tier)) >= 0;
}

// ---------- scoring (mirrors Excel PERCENTRANK.INC model) ----------
function pctrank(sorted, x){
  var n = sorted.length;
  if(n < 2) return 1;
  var lo = 0, hi = n;
  while(lo < hi){
    var mid = (lo + hi) >> 1;
    if(sorted[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return Math.floor(lo / (n - 1) * 1000 + 1e-9) / 1000;
}

function score(items){
  var act = state.vars.filter(function(v){ return v.include; });
  var sw = {};
  state.pillars.forEach(function(p){ sw[p.name] = 0; });
  act.forEach(function(v){ sw[v.pillar] += v.weight; });
  var tot = 0;
  state.pillars.forEach(function(p){ if(sw[p.name] > 0) tot += p.weight; });
  var eff = state.pillars.map(function(p){ return (tot > 0 && sw[p.name] > 0) ? (p.weight / tot) : 0; });
  state.pillars.forEach(function(p, i){
    var e = $("pe" + i);
    if(e) e.textContent = "Effective weight: " + (eff[i] * 100).toFixed(1) + "%" + (sw[p.name] <= 0 ? " (no active vars)" : "");
  });

  var sorted = {};
  act.forEach(function(v){
    sorted[v.key] = items.map(function(w){ return w[v.key]; })
      .filter(function(x){ return typeof x === "number" && isFinite(x); })
      .sort(function(a, b){ return a - b; });
  });

  items.forEach(function(w){
    var total = 0;
    w._p = {}; w._v = {};
    state.pillars.forEach(function(p, pi){
      var ps = 0;
      act.forEach(function(v){
        if(v.pillar !== p.name || sw[p.name] <= 0) return;
        var x = w[v.key];
        var pc = (typeof x === "number" && isFinite(x)) ? pctrank(sorted[v.key], x) : null;
        if(pc !== null && v.dir === "lower") pc = 1 - pc;
        if(pc === null) pc = 0;
        w._v[v.key] = pc;
        ps += (v.weight / sw[p.name]) * pc;
      });
      w._p[p.name] = eff[pi] > 0 ? ps : 0;
      total += eff[pi] * ps;
    });
    w._score = total;
  });

  var ord = items.slice().sort(function(a, b){ return b._score - a._score; });
  ord.forEach(function(w, i){ w._rank = (i > 0 && w._score === ord[i-1]._score) ? ord[i-1]._rank : i + 1; });
  var n = items.length;
  items.forEach(function(w){
    if(!(w._score > 0)){ w._tier = 4; return; }
    w._tier = w._rank <= Math.max(1, Math.round(n * 0.10)) ? 0
            : w._rank <= Math.max(2, Math.round(n * 0.25)) ? 1
            : w._rank <= Math.max(3, Math.round(n * 0.50)) ? 2
            : w._rank <= Math.max(4, Math.round(n * 0.75)) ? 3 : 4;
  });
  return { ord: ord, act: act };
}

// ---------- formatting & colours ----------
function fmtVal(val, fmt, w){
  if(fmt === "tier") return w.InstCap_v01 || "No Data";
  if(fmt === "bin")  return val === 1 ? "Yes (1)" : "No (0)";
  if(val == null || val === "") return "&mdash;";
  if(fmt === "pct1") return (val * 100).toFixed(1) + "%";
  if(fmt === "int")  return Math.round(val).toLocaleString();
  if(fmt === "dec1") return Number(val).toFixed(1);
  if(fmt === "dec2") return Number(val).toFixed(2);
  if(fmt === "dec3") return Number(val).toFixed(3);
  return String(val);
}

function ramp(t){
  var c = [[101,50,20],[186,134,92],[198,219,232],[56,152,218],[29,78,216]];
  var k = Math.min(3.999, Math.max(0, t) * 4), i = Math.floor(k), f = k - i;
  var r = c[i].map(function(v, j){ return Math.round(v + (c[i+1][j] - v) * f); });
  return "rgb(" + r.join(",") + ")";
}

function colorOf(w, mode, maxS){
  if(mode === "tier")    return TIERS[w._tier][1];
  if(mode === "score")   return ramp(maxS > 0 ? w._score / maxS : 0);
  if(mode === "wmz")     return WMZ_COL[w.wmz] || "#78909c";
  if(mode === "tourism") return (TOUR_COL[w.pa_band] || TOUR_COL[999])[1];
  if(mode === "instcap") return INST_COL[w.InstCap_v01] || "#cfd8dc";
  return "#9e9e9e";
}

function legendHtml(mode, maxS){
  var title = {
    tier:    "Priority tier",
    score:   "Priority score",
    wmz:     "Water Management Zone",
    tourism: "Tourism potential (PA13)",
    instcap: "Government Institutions (LGMSD 2025)"
  }[mode];
  var h = "<b>" + title + "</b>";
  if(mode === "tier"){
    TIERS.forEach(function(t){ h += '<div><i style="background:' + t[1] + '"></i>' + t[0] + '</div>'; });
  } else if(mode === "score"){
    h += '<div><i style="background:' + ramp(0) + '"></i>low &nbsp;<i style="background:' + ramp(0.5) + '"></i>&nbsp;<i style="background:' + ramp(1) + '"></i>high (' + maxS.toFixed(2) + ')</div>';
  } else if(mode === "wmz"){
    Object.keys(WMZ_COL).forEach(function(k){ h += '<div><i style="background:' + WMZ_COL[k] + '"></i>' + k + '</div>'; });
  } else if(mode === "tourism"){
    [0, 25, 50, 100, 999].forEach(function(b){ h += '<div><i style="background:' + TOUR_COL[b][1] + '"></i>' + TOUR_COL[b][0] + '</div>'; });
  } else {
    Object.keys(INST_COL).forEach(function(k){ h += '<div><i style="background:' + INST_COL[k] + '"></i>' + k + '</div>'; });
  }
  $("legend").innerHTML = h;
  appendOverlayLegend();
}

// ---------- popups with clickable pillar drill-down ----------
var _n = 0, shown = [];

function popupHtml(w){
  var rows = state.pillars.map(function(p){
    var v = (w._p && w._p[p.name] != null) ? w._p[p.name] : 0;
    return '<tr class="prow-click" data-pillar="' + p.name + '" title="Click to inspect ' + p.name + ' indicators" style="cursor:pointer;">' +
      '<td>' + p.name + ' <span style="color:#666;font-size:10px">&#9656;</span></td>' +
      '<td style="white-space:nowrap;text-align:right"><span class="bar"><i style="width:' + (v * 100).toFixed(1) + '%;background:' + PCOL[p.name] + '"></i></span> ' + v.toFixed(2) + '</td>' +
    '</tr>';
  }).join("");

  var loc = [w.catchment, w.basin, w.wmz].filter(Boolean).join(" &middot; ");
  var lgTxt = w.dname2024 ? (w.dname2024 + " (" + w.InstCap_v01 + ")") : "No Data (unrated)";
  var tourTxt = (TOUR_COL[w.pa_band] || TOUR_COL[999])[0];
  var areaTxt = w.area_ha != null ? w.area_ha.toLocaleString(undefined, { maximumFractionDigits: 0 }) + " ha" : "n/a";
  var slmTxt  = w.slm_ha != null ? w.slm_ha.toLocaleString(undefined, { maximumFractionDigits: 0 }) + " ha" : "n/a";
  var popTxt  = w.pop_tot != null ? w.pop_tot.toLocaleString() : "n/a";

  return '<div class="pop" data-id="' + w.id + '" style="position:relative;min-height:245px;min-width:295px;">' +
    '<h3>Watershed #' + w.id + '</h3>' +
    '<div class="pop-loc">' + loc + '</div>' +
    '<p style="margin:5px 0"><b>Rank ' + w._rank + '</b> of ' + _n.toLocaleString() + ' &middot; Score <b>' + w._score.toFixed(3) + '</b> &middot; ' + TIERS[w._tier][0] + '</p>' +
    '<table>' + rows + '</table>' +
    '<p style="margin:6px 0 0;font-size:11px;line-height:1.45;color:#334">' +
      'Area: <b>' + areaTxt + '</b> &middot; Pop (2024): <b>' + popTxt + '</b> &middot; SLM area: <b>' + slmTxt + '</b><br>' +
      'Tourism PA13: <b>' + tourTxt + '</b><br>' +
      'LG Capacity: <b>' + lgTxt + '</b>' +
    '</p>' +
    '<div class="subpop" style="display:none;position:absolute;top:0;left:0;right:0;bottom:0;background:#fff;border:1px solid #ccc;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.25);z-index:10;flex-direction:column;overflow:hidden;">' +
      '<div class="subpop-head" style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;font-weight:600;font-size:12px;color:#fff;">' +
        '<span class="subpop-title"></span>' +
        '<button type="button" class="subpop-close" title="Back to watershed summary" style="background:none;border:none;color:inherit;font-size:17px;line-height:1;cursor:pointer;padding:0 2px;">&times;</button>' +
      '</div>' +
      '<div class="subpop-body" style="padding:6px 8px;overflow-y:auto;flex:1;font-size:11px;"></div>' +
    '</div></div>';
}

map.on("popupopen", function(ev){
  var el = ev.popup.getElement();
  if(!el) return;
  var pop = el.querySelector(".pop");
  if(!pop) return;
  var wid = +pop.getAttribute("data-id");
  var w = wById[wid];
  var sub = pop.querySelector(".subpop"), titleEl = pop.querySelector(".subpop-title"), headEl = pop.querySelector(".subpop-head"), bodyEl = pop.querySelector(".subpop-body"), closeBtn = pop.querySelector(".subpop-close");
  if(!w || !sub) return;
  pop.querySelectorAll(".prow-click").forEach(function(tr){
    tr.onclick = function(e){
      L.DomEvent.stopPropagation(e);
      var pname = tr.getAttribute("data-pillar");
      var pscore = (w._p && w._p[pname] != null) ? w._p[pname] : 0;
      titleEl.textContent = pname + " (" + pscore.toFixed(2) + ")";
      headEl.style.background = PCOL[pname] || "#333";
      var vrows = state.vars.filter(function(v){ return v.pillar === pname; }).map(function(v){
        var disp = fmtVal(w[v.key], v.fmt, w);
        var sc = (v.include && w._v && w._v[v.key] != null) ? w._v[v.key].toFixed(2) : '<span style="color:#999;font-style:italic">off</span>';
        var dirBadge = v.dir === "lower" ? '<span style="color:#b71c1c" title="Lower = higher priority">&minus;</span>' : '<span style="color:#1b5e20" title="Higher = higher priority">+</span>';
        return '<tr style="border-bottom:1px solid #eee;' + (v.include ? '' : 'color:#888;') + '">' +
          '<td style="padding:3px 4px;" title="' + v.key + '">' + v.name + '</td>' +
          '<td style="padding:3px 4px;text-align:right;font-weight:600;white-space:nowrap;">' + disp + '</td>' +
          '<td style="padding:3px 4px;text-align:right;white-space:nowrap;">' + dirBadge + ' ' + sc + '</td>' +
        '</tr>';
      }).join("");
      bodyEl.innerHTML = '<table style="width:100%;border-collapse:collapse;">' +
        '<thead><tr style="border-bottom:1px solid #ccc;color:#555;font-size:10px;"><th style="text-align:left;padding:2px 4px;">Indicator</th><th style="text-align:right;padding:2px 4px;">Value</th><th style="text-align:right;padding:2px 4px;">Score</th></tr></thead>' +
        '<tbody>' + vrows + '</tbody></table>';
      sub.style.display = "flex";
    };
  });
  if(closeBtn){
    closeBtn.onclick = function(e){
      L.DomEvent.stopPropagation(e);
      sub.style.display = "none";
    };
  }
});


// ---------- hollow polygon overlay layers & map labels ----------
var OV = window.OVERLAY_GEO || {};
var ovLayers = {
  districtsInstCap: L.layerGroup().addTo(map),
  pa13:             L.layerGroup().addTo(map),
  wmz:              L.layerGroup().addTo(map),
  basins:           L.layerGroup().addTo(map)
};
var ovLabelLayer = L.layerGroup().addTo(map);

var OV_STYLES = {
  districtsInstCap: {
    color: "#6A1B9A",
    weight: 2.4,
    opacity: 0.95,
    fill: true,
    fillColor: "#6A1B9A",
    fillOpacity: 0.04,
    dashArray: null,
    labelClass: "ov-map-label ov-lbl-dist"
  },
  pa13: {
    color: "#00838F",
    weight: 2.2,
    opacity: 0.95,
    fill: true,
    fillColor: "#00838F",
    fillOpacity: 0.06,
    dashArray: null,
    labelClass: "ov-map-label ov-lbl-pa"
  },
  wmz: {
    color: "#1565C0",
    weight: 2.6,
    opacity: 0.92,
    fill: false,
    fillOpacity: 0,
    dashArray: "6,4",
    labelClass: "ov-map-label ov-lbl-wmz"
  },
  basins: {
    color: "#B45309",
    weight: 1.8,
    opacity: 0.9,
    fill: false,
    fillOpacity: 0,
    dashArray: "3,4",
    labelClass: "ov-map-label ov-lbl-basin"
  }
};

function buildOverlayPopHtml(props){
  var lines = ['<div class="pop" style="min-width:210px"><h3>' + (props.name || "Boundary") + '</h3>',
    '<div class="pop-loc">' + (props.kind || "Overlay") + '</div>'];
  if(props.desig) lines.push('<div style="font-size:11.5px;margin:2px 0">Designation: <b>' + props.desig + '</b></div>');
  if(props.area_km2 != null) lines.push('<div style="font-size:11.5px;margin:2px 0">GIS Area: <b>' + Number(props.area_km2).toLocaleString() + ' km²</b></div>');
  if(props.tier) lines.push('<div style="font-size:11.5px;margin:2px 0">LGMSD Capacity: <b>' + props.tier + '</b>' + (props.caps != null ? ' (CAPS: ' + props.caps + ')' : '') + '</div>');
  if(props.region) lines.push('<div style="font-size:11.5px;margin:2px 0">Region: <b>' + props.region + '</b></div>');
  if(props.wmz && props.kind === "Basin") lines.push('<div style="font-size:11.5px;margin:2px 0">WMZ: <b>' + props.wmz + '</b></div>');
  lines.push('</div>');
  return lines.join("");
}

function initOverlayLayers(){
  Object.keys(OV_STYLES).forEach(function(key){
    var fc = OV[key];
    var grp = ovLayers[key];
    var st = OV_STYLES[key];
    if(!fc || !fc.features || !grp) return;
    grp.clearLayers();
    fc.features.forEach(function(feat){
      var props = feat.properties || {};
      var lyr = L.geoJSON(feat, {
        renderer: polyRenderer,
        style: {
          color: st.color,
          weight: st.weight,
          opacity: st.opacity,
          fill: st.fill,
          fillColor: st.fillColor,
          fillOpacity: st.fillOpacity,
          dashArray: st.dashArray
        }
      });
      lyr.eachLayer(function(sub){
        sub.on("click", function(ev){
          L.DomEvent.stopPropagation(ev);
          if(measuring){ addMeasurePt(ev.latlng); return; }
          L.popup({ maxWidth: 320 }).setLatLng(ev.latlng).setContent(buildOverlayPopHtml(props)).openOn(map);
        });
      });
      lyr.addTo(grp);
    });
  });
}

function syncOverlaysAndLabels(){
  var checks = [
    ["ovDistricts", "districtsInstCap"],
    ["ovPa13",      "pa13"],
    ["ovWmz",       "wmz"],
    ["ovBasins",    "basins"]
  ];
  var activeKeys = [];
  checks.forEach(function(pair){
    var cb = $(pair[0]), key = pair[1], grp = ovLayers[key];
    var on = !!(cb && cb.checked);
    if(on){
      if(!map.hasLayer(grp)) map.addLayer(grp);
      activeKeys.push(key);
    } else if(map.hasLayer(grp)){
      map.removeLayer(grp);
    }
  });

  ovLabelLayer.clearLayers();
  var showLbl = $("ovLabels") ? $("ovLabels").checked : true;
  if(showLbl && activeKeys.length > 0){
    activeKeys.forEach(function(key){
      var fc = OV[key];
      var st = OV_STYLES[key];
      if(!fc || !fc.features) return;
      fc.features.forEach(function(feat){
        var props = feat.properties || {};
        if(!props.name || props.lat == null || props.lng == null) return;
        var tip = L.tooltip({
          permanent: true,
          direction: "center",
          className: st.labelClass,
          interactive: false
        }).setLatLng([props.lat, props.lng]).setContent(props.name);
        ovLabelLayer.addLayer(tip);
      });
    });
    if(!map.hasLayer(ovLabelLayer)) map.addLayer(ovLabelLayer);
  }
}

function appendOverlayLegend(){
  var leg = $("legend");
  if(!leg) return;
  var activeOv = [];
  if($("ovDistricts") && $("ovDistricts").checked) activeOv.push(["#6A1B9A", "Districts (Inst. Cap.)"]);
  if($("ovPa13")      && $("ovPa13").checked)      activeOv.push(["#00838F", "13 Protected Areas (PA13)"]);
  if($("ovWmz")       && $("ovWmz").checked)       activeOv.push(["#1565C0", "Water Management Zones"]);
  if($("ovBasins")    && $("ovBasins").checked)    activeOv.push(["#B45309", "Basins"]);
  if(activeOv.length > 0){
    var oh = '<div style="margin-top:6px;padding-top:5px;border-top:1px solid #e2e8f0"><b>Overlay boundaries</b>';
    activeOv.forEach(function(item){
      oh += '<div><span class="leg-ov-line" style="border-color:' + item[0] + '"></span>' + item[1] + '</div>';
    });
    oh += '</div>';
    leg.innerHTML = leg.innerHTML + oh;
  }
}

// ---------- main update loop ----------
function update(){
  var items = filtered();
  _n = items.length;
  var res = score(items);
  var tVal = $("fTier").value;
  var vis = items.filter(function(w){ return tierMatch(w, tVal); });
  shown = res.ord.filter(function(w){ return tierMatch(w, tVal); });

  var mode = $("colorBy").value;
  var fOp  = +$("fillOpacity").value;
  var maxS = 0;
  items.forEach(function(w){ if(w._score > maxS) maxS = w._score; });

  var visSet = {};
  var bounds = L.latLngBounds();
  vis.forEach(function(w){ visSet[w.id] = w; });

  // Fast incremental polygon update (no GeoJSON re-parsing)
  W.forEach(function(w){
    var lyr = polyLayers[w.id];
    if(!lyr) return;
    if(visSet[w.id]){
      var col = colorOf(w, mode, maxS);
      var isSel = (selectedId === w.id);
      lyr.setStyle({
        fillColor: col,
        fillOpacity: fOp,
        color: isSel ? "#000" : "#4a5a4e",
        weight: isSel ? 2.5 : 0.45,
        opacity: 0.75
      });
      var tip = "Watershed #" + w.id + " (" + (w.catchment || w.basin || "") + ") — Rank " + w._rank + " (" + w._score.toFixed(3) + ")";
      if(!inMap[w.id]){
        lyr.addTo(polyGroup);
        inMap[w.id] = true;
      }
      lyr.unbindTooltip();
      lyr.bindTooltip(tip, { sticky: true });
      if(window._fit !== false) bounds.extend([w.lat, w.lng]);
    } else if(inMap[w.id]){
      polyGroup.removeLayer(lyr);
      inMap[w.id] = false;
    }
  });

  legendHtml(mode, maxS);

  // KPIs: overall evaluated counts, active filters/criteria + Top 100 ranked/filtered SLM impacts
  var totAreaHa = 0;
  vis.forEach(function(w){
    if(typeof w.area_ha === "number" && isFinite(w.area_ha)) totAreaHa += w.area_ha;
  });
  var activeFilterCnt = 0;
  var minWsVal  = parseFloat($("fMinWsArea").value);
  var minSlmVal = parseFloat($("fMinSlmArea").value);
  if(!isNaN(minWsVal)  && minWsVal > 0)  activeFilterCnt++;
  if(!isNaN(minSlmVal) && minSlmVal > 0) activeFilterCnt++;
  if($("fWmz").value !== "all")          activeFilterCnt++;
  if($("fBasin").value !== "all")        activeFilterCnt++;
  if($("fCatchment").value !== "all")    activeFilterCnt++;
  if(!isNoTourismActive())               activeFilterCnt++;
  if(hasAnyGovFilter())                  activeFilterCnt++;
  if($("fSearch").value.trim() !== "")   activeFilterCnt++;
  if($("fTier").value !== "all")         activeFilterCnt++;

  var top100Slm = shown.slice(0, 100);
  var totSlmHa = 0, chgN = 0, chgP = 0, chgSed = 0;
  top100Slm.forEach(function(w){
    var sHa = (typeof w.SLM01_AreaHa === "number" && isFinite(w.SLM01_AreaHa))
      ? w.SLM01_AreaHa
      : ((typeof w.slm_ha === "number" && isFinite(w.slm_ha)) ? w.slm_ha : 0);
    totSlmHa += sHa;
    if(typeof w.n_total_export_Chg_Total_v03tov04_SLM01 === "number" && isFinite(w.n_total_export_Chg_Total_v03tov04_SLM01)){
      chgN += w.n_total_export_Chg_Total_v03tov04_SLM01;
    }
    if(typeof w.p_surface_export_Chg_Total_v03tov04_SLM01 === "number" && isFinite(w.p_surface_export_Chg_Total_v03tov04_SLM01)){
      chgP += w.p_surface_export_Chg_Total_v03tov04_SLM01;
    }
    if(typeof w.sed_export_Chg_Total_v03tov04_SLM01 === "number" && isFinite(w.sed_export_Chg_Total_v03tov04_SLM01)){
      chgSed += w.sed_export_Chg_Total_v03tov04_SLM01;
    }
  });
  function fmtImpact(val){
    if(!isFinite(val) || Math.abs(val) < 0.05) return "0";
    var sign = val > 0 ? "+" : (val < 0 ? "\u2212" : "");
    var absV = Math.abs(val);
    if(absV >= 1e6) return sign + (absV / 1e6).toFixed(2) + "M";
    if(absV >= 1e4) return sign + (absV / 1e3).toFixed(1) + "k";
    return sign + Math.round(absV).toLocaleString();
  }
  $("kpiSlmArea").textContent = Math.round(totSlmHa).toLocaleString();
  $("kpiChgN").textContent    = fmtImpact(chgN);
  $("kpiChgP").textContent    = fmtImpact(chgP);
  $("kpiChgSed").textContent  = fmtImpact(chgSed);
  $("kpiN").textContent       = vis.length.toLocaleString();
  $("kpiArea").textContent    = (totAreaHa / 1e6).toFixed(2);
  $("kpiFilters").textContent = activeFilterCnt.toLocaleString();
  $("kpiCrit").textContent    = res.act.length.toLocaleString();

  // Ranked table (top 200 displayed in DOM; Export Excel has all shown rows)
  var rows = shown.slice(0, 200).map(function(w){
    var t = TIERS[w._tier];
    var wmzShort = (w.wmz || "").replace(" WMZ", "");
    var subLbl = (w.catchment || "") + (w.dname2024 ? " &middot; " + w.dname2024 : "");
    return '<tr data-id="' + w.id + '"' + (selectedId === w.id ? ' class="selected-row"' : '') + '>' +
      '<td>' + w._rank + '</td>' +
      '<td><b>#' + w.id + '</b><br><small style="color:#52606d">' + subLbl + '</small></td>' +
      '<td>' + wmzShort + '</td>' +
      '<td>' + w._score.toFixed(3) + '</td>' +
      '<td><span class="tier" style="background:' + t[1] + ((w._tier === 1 || w._tier === 2 || w._tier === 3) ? ';color:#1e293b' : '') + '">T' + (w._tier + 1) + '</span></td>' +
    '</tr>';
  }).join("");
  document.querySelector("#rankTable tbody").innerHTML = rows;
  $("more").textContent = shown.length > 200
    ? "Showing top 200 of " + shown.length.toLocaleString() + " watersheds. Use Export Excel for the full ranked list."
    : (shown.length ? shown.length.toLocaleString() + " watersheds ranked." : "No watersheds match the current filters.");

  document.querySelectorAll("#rankTable tbody tr").forEach(function(tr){
    tr.onclick = function(){ selectWatershed(+tr.dataset.id, null, true); };
  });

  if(window._fit !== false && bounds.isValid()){
    map.fitBounds(bounds.pad(0.08));
    window._fit = false;
  }
}

// ---------- Helper: compute aggregate SLM metrics for a subset of watersheds ----------
function computeSlmAggregates(subset){
  var n = subset.length;
  var totWsAreaHa = 0;
  var totSlmAreaHa = 0;
  var totSlmPixels = 0;
  var totPop = 0;

  subset.forEach(function(w){
    if(typeof w.area_ha === "number" && isFinite(w.area_ha)) totWsAreaHa += w.area_ha;
    var slmHa = (typeof w.SLM01_AreaHa === "number" && isFinite(w.SLM01_AreaHa)) ? w.SLM01_AreaHa : ((typeof w.slm_ha === "number" && isFinite(w.slm_ha)) ? w.slm_ha : 0);
    totSlmAreaHa += slmHa;
    if(typeof w.SLM01_Pixels === "number" && isFinite(w.SLM01_Pixels)) totSlmPixels += w.SLM01_Pixels;
    if(typeof w.pop_tot === "number" && isFinite(w.pop_tot)) totPop += w.pop_tot;
  });

  var sums = {}, counts = {}, means = {}, wAreaWeighted = {}, slmAreaWeighted = {};
  SLM_META.forEach(function(sm){
    var k = sm.key;
    var s = 0, c = 0, wNum = 0, wDen = 0, slmNum = 0, slmDen = 0;
    subset.forEach(function(w){
      var v = w[k];
      if(typeof v === "number" && isFinite(v)){
        s += v;
        c++;
        var aHa = (typeof w.area_ha === "number" && isFinite(w.area_ha) && w.area_ha > 0) ? w.area_ha : 0;
        var sHa = (typeof w.SLM01_AreaHa === "number" && isFinite(w.SLM01_AreaHa) && w.SLM01_AreaHa > 0)
          ? w.SLM01_AreaHa
          : ((typeof w.slm_ha === "number" && isFinite(w.slm_ha) && w.slm_ha > 0) ? w.slm_ha : 0);
        if(aHa > 0){ wNum += v * aHa; wDen += aHa; }
        if(sHa > 0){ slmNum += v * sHa; slmDen += sHa; }
      }
    });
    sums[k] = s;
    counts[k] = c;
    means[k] = c > 0 ? (s / c) : null;
    wAreaWeighted[k] = wDen > 0 ? (wNum / wDen) : null;
    slmAreaWeighted[k] = slmDen > 0 ? (slmNum / slmDen) : null;
  });

  // Compute true domain-level aggregates for derived/rate/pct variables
  var aggVal = {};
  var aggMethod = {};
  SLM_META.forEach(function(sm){
    var k = sm.key;
    if(k === "SLM01_Pixels" || k === "SLM01_AreaHa" || k.indexOf("_Total_") >= 0){
      aggVal[k] = sums[k];
      aggMethod[k] = "Sum of totals across hydrosheds";
    } else if(k === "SLM01_Share_Watershed"){
      aggVal[k] = totWsAreaHa > 0 ? (totSlmAreaHa / totWsAreaHa) : means[k];
      aggMethod[k] = "Total SLM area / Total hydroshed area";
    } else if(k.indexOf("_Benefit_per_SLM_ha_") >= 0){
      var prefix = k.split("_Benefit_per_SLM_ha_")[0];
      var totBenefitKey = prefix === "c_storage_bas"
        ? "c_storage_bas_Gain_Total_v03tov04_SLM01"
        : prefix + "_Avoided_Total_v03tov04_SLM01";
      aggVal[k] = (totSlmAreaHa > 0 && sums[totBenefitKey] != null)
        ? (sums[totBenefitKey] / totSlmAreaHa)
        : slmAreaWeighted[k];
      aggMethod[k] = "Total benefit / Total SLM intervention area (ha)";
    } else if(k.indexOf("_PctChg_Total_") >= 0){
      var pref = k.split("_PctChg_Total_")[0];
      var scenTot = sums[pref + "_Total_v04_SLM01"];
      var chgTot  = sums[pref + "_Chg_Total_v03tov04_SLM01"];
      var baseTot = (scenTot != null && chgTot != null) ? (scenTot - chgTot) : 0;
      aggVal[k] = baseTot !== 0 ? ((chgTot / baseTot) * 100) : means[k];
      aggMethod[k] = "Aggregate total change / Aggregate baseline total (%)";
    } else if(k.indexOf("_per_ha_") >= 0){
      aggVal[k] = wAreaWeighted[k] != null ? wAreaWeighted[k] : means[k];
      aggMethod[k] = "Watershed-area-weighted average (per ha)";
    } else {
      aggVal[k] = sums[k];
      aggMethod[k] = "Sum across hydrosheds";
    }
  });

  return {
    count: n,
    totWsAreaHa: totWsAreaHa,
    totSlmAreaHa: totSlmAreaHa,
    totSlmPixels: totSlmPixels,
    totPop: totPop,
    slmShareOfWs: totWsAreaHa > 0 ? (totSlmAreaHa / totWsAreaHa) : 0,
    sums: sums,
    counts: counts,
    means: means,
    aggVal: aggVal,
    aggMethod: aggMethod
  };
}

// ---------- Styled Excel (.xlsx) export replicating formatted template ----------
function buildWorkbookExport(){
  var actVars = state.vars.filter(function(v){ return v.include; });
  var sw = {};
  state.pillars.forEach(function(p){ sw[p.name] = 0; });
  actVars.forEach(function(v){ sw[v.pillar] += v.weight; });
  var tot = 0;
  state.pillars.forEach(function(p){ if(sw[p.name] > 0) tot += p.weight; });
  var eff = {};
  state.pillars.forEach(function(p){
    eff[p.name] = (tot > 0 && sw[p.name] > 0) ? (p.weight / tot) : 0;
  });

  // Palette & pillar color-coding matching uganda_watershed_prioritization - formatted.xlsx
  var NAVY_DARK = "001F43";
  var HDR_FILL  = "F2F6FF";
  var SEC_FILL  = "B9D5F3";
  var ZEBRA_BG  = "F8F8F8";
  var WHITE_BG  = "FFFFFF";
  var TEXT_DARK = "262626";
  var TEXT_ROW  = "1F1F1F";
  var TEXT_MUTED= "7F7F7F";
  var TEXT_NOTE = "595959";
  var BDR_LIGHT = "D9D9D9";

  var PILLAR_PALETTE = {
    "Ecosystem Services":      { badge: "1F4E9E", tint: "DCE6F5" },
    "Tourism":                 { badge: "0277BD", tint: "D6EEFA" },
    "Government Institutions": { badge: "6A1B9A", tint: "E8DCF2" },
    "Supplemental Context":    { badge: "C55A11", tint: "FDE5D0" }
  };

  function makeCell(v, opts){
    opts = opts || {};
    var cell = {
      v: (v === undefined || v === null) ? "" : v,
      t: typeof v === "number" ? "n" : "s"
    };
    if(opts.f){
      cell.f = opts.f;
      cell.t = "n";
    }
    if(opts.z) cell.z = opts.z;
    var s = {
      font: {
        name: "Calibri",
        sz: opts.sz || 12,
        bold: !!opts.bold,
        italic: !!opts.italic,
        color: { rgb: opts.color || TEXT_DARK }
      },
      alignment: {
        horizontal: opts.h || "left",
        vertical: opts.v || "center",
        wrapText: !!opts.wrap
      }
    };
    if(opts.fill){
      s.fill = { patternType: "solid", fgColor: { rgb: opts.fill } };
    }
    var bdr = {};
    if(opts.bTop)    bdr.top    = { style: opts.bTop,    color: { rgb: opts.bTopColor    || BDR_LIGHT } };
    if(opts.bBottom) bdr.bottom = { style: opts.bBottom, color: { rgb: opts.bBottomColor || BDR_LIGHT } };
    if(opts.bLeft)   bdr.left   = { style: opts.bLeft,   color: { rgb: opts.bLeftColor   || BDR_LIGHT } };
    if(opts.bRight)  bdr.right  = { style: opts.bRight,  color: { rgb: opts.bRightColor  || BDR_LIGHT } };
    if(Object.keys(bdr).length) s.border = bdr;
    cell.s = s;
    return cell;
  }

  // ==================== SHEET 1: Ranked_Watersheds ====================
  var colSpecs = [
    { label: "Priority rank",              db: "Priority_Rank",      numFmt: "0",       w: 8.7,  align: "center" },
    { label: "Priority tier",              db: "Priority_Tier",      numFmt: "General", w: 17.5, align: "left"   },
    { label: "Watershed ID (Level 12)",    db: "Lev12_ID",           numFmt: "0",       w: 14.2, align: "center" },
    { label: "HydroBASINS ID",             db: "HYBAS_ID",           numFmt: "0",       w: 13.0, align: "center" },
    { label: "Catchment name",             db: "Catchment",          numFmt: "General", w: 17.5, align: "left"   },
    { label: "River or lake basin name",   db: "Basin",              numFmt: "General", w: 13.0, align: "left"   },
    { label: "Water Management Zone",      db: "Water_Mana",         numFmt: "General", w: 13.0, align: "left"   },
    { label: "Watershed raster area (ha)", db: "Watershed_AreaHa",   numFmt: "#,##0.0", w: 14.7, align: "right"  },
    { label: "Total population, 2024",     db: "Pop_Total",          numFmt: "#,##0",   w: 13.0, align: "right"  },
    { label: "Tourism proximity tier",     db: "Tourism_PA13_Band",  numFmt: "General", w: 20.8, align: "left"   },
    { label: "District/City name (2024)",  db: "dname2024",          numFmt: "General", w: 17.5, align: "left"   },
    { label: "Institutional capacity tier",db: "InstCap_v01",        numFmt: "General", w: 22.5, align: "left"   },
    { label: "Final priority score",       db: "Final_Priority_Score", numFmt: "0.0000",w: 13.7, align: "right"  }
  ];

  state.pillars.forEach(function(p){
    var pSlug = p.name.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
    colSpecs.push({
      label: p.name + " \u2014 pillar score",
      db: "PillarScore_" + pSlug,
      numFmt: "0.0000",
      w: 13.0,
      align: "right"
    });
  });

  actVars.forEach(function(v){
    var nf = v.fmt === "int" ? "#,##0" : (v.fmt === "dec1" ? "0.0" : (v.fmt === "dec2" ? "0.00" : (v.fmt === "dec3" ? "0.000" : "0.0000")));
    colSpecs.push({
      label: v.name + " (original value)",
      db: v.key,
      numFmt: v.fmt === "tier" ? "General" : nf,
      w: 15.0,
      align: v.fmt === "tier" ? "left" : "right"
    });
    colSpecs.push({
      label: v.name + " (percentile score)",
      db: v.key + "__pctile",
      numFmt: "0.000",
      w: 13.0,
      align: "right"
    });
  });

  var dbToColLetter = {};
  SLM_META.forEach(function(sm){
    var nf = sm.key === "SLM01_Pixels" ? "#,##0" : "0.00";
    colSpecs.push({
      label: "SLM: " + sm.label,
      db: sm.key,
      numFmt: nf,
      w: 13.5,
      align: "right"
    });
  });
  colSpecs.forEach(function(c, idx){
    dbToColLetter[c.db] = XLSX.utils.encode_col(idx);
  });

  var ws = {};
  var nCols = colSpecs.length;
  var nRows = shown.length + 2;

  for(var C = 0; C < nCols; C++){
    var spec = colSpecs[C];
    var bL = C === 0 ? "thin" : null;
    var bR = C === nCols - 1 ? "thin" : null;
    ws[XLSX.utils.encode_cell({ r: 0, c: C })] = makeCell(spec.label, {
      sz: 12, bold: true, color: NAVY_DARK, fill: HDR_FILL,
      h: "center", v: "center", wrap: true,
      bTop: "thin", bTopColor: BDR_LIGHT, bLeft: bL, bRight: bR
    });
    ws[XLSX.utils.encode_cell({ r: 1, c: C })] = makeCell(spec.db, {
      sz: 8, bold: true, color: NAVY_DARK, fill: HDR_FILL,
      h: "center", v: "center", wrap: true,
      bBottom: "medium", bBottomColor: NAVY_DARK, bLeft: bL, bRight: bR
    });
  }

  shown.forEach(function(w, idx){
    var R = idx + 2;
    var rowBg = (idx % 2 === 1) ? ZEBRA_BG : WHITE_BG;
    var isLast = (idx === shown.length - 1);
    var vals = [
      w._rank,
      TIERS[w._tier][0],
      w.id,
      w.hybas,
      w.catchment || "",
      w.basin || "",
      w.wmz || "",
      w.area_ha != null ? w.area_ha : "",
      w.pop_tot != null ? w.pop_tot : "",
      (TOUR_COL[w.pa_band] || TOUR_COL[999])[0],
      w.dname2024 || "",
      w.InstCap_v01 || "No Data",
      Number(w._score.toFixed(4))
    ];
    state.pillars.forEach(function(p){
      vals.push(Number(((w._p && w._p[p.name]) || 0).toFixed(4)));
    });
    actVars.forEach(function(v){
      var orig = (v.key === "InstCap_v01_ord") ? (w.InstCap_v01 || "No Data") : (w[v.key] != null ? w[v.key] : "");
      var pct  = (w._v && w._v[v.key] != null) ? Number(w._v[v.key].toFixed(3)) : 0;
      vals.push(orig);
      vals.push(pct);
    });
    SLM_META.forEach(function(sm){
      vals.push(w[sm.key] != null ? w[sm.key] : "");
    });

    for(var C = 0; C < nCols; C++){
      var sp = colSpecs[C];
      var v = vals[C];
      ws[XLSX.utils.encode_cell({ r: R, c: C })] = makeCell(v, {
        sz: 12,
        bold: false,
        color: TEXT_DARK,
        fill: rowBg,
        h: typeof v === "number" ? sp.align : (sp.align === "center" ? "center" : "left"),
        v: "center",
        z: (typeof v === "number" && sp.numFmt !== "General") ? sp.numFmt : undefined,
        bLeft: C === 0 ? "thin" : null,
        bRight: C === nCols - 1 ? "thin" : null,
        bBottom: isLast ? "thin" : null
      });
    }
  });

  var lastColRef = XLSX.utils.encode_col(nCols - 1);
  ws["!ref"] = "A1:" + lastColRef + Math.max(2, nRows);
  ws["!rows"] = [{ hpt: 78 }, { hpt: 50, hidden: true }];
  for(var ri = 2; ri < nRows; ri++) ws["!rows"].push({ hpt: 18 });
  ws["!cols"] = colSpecs.map(function(c){ return { wch: c.w }; });
  ws["!freeze"] = { xSplit: 11, ySplit: 2, topLeftCell: "L3", activeCell: "L3", state: "frozen" };
  ws["!views"]  = [{ state: "frozen", xSplit: 11, ySplit: 2, topLeftCell: "L3", activePane: "bottomRight" }];
  ws["!autofilter"] = { ref: "A1:" + lastColRef + Math.max(2, nRows) };

  // ==================== SHEET 2: Model_Summary (Color-Coded Pillar Rows + Top 100/200/500 & All Hydrosheds) ====================
  var wsSum = {};
  var sumRowHeights = [];

  function setSumRowBanner(r0, title, subVal){
    for(var c = 0; c < 6; c++){
      var txt = (c === 0) ? title : ((c === 1 && subVal !== undefined) ? subVal : "");
      wsSum[XLSX.utils.encode_cell({ r: r0, c: c })] = makeCell(txt, {
        sz: 12, bold: (r0 === 0), color: WHITE_BG, fill: NAVY_DARK, h: "left", v: "center"
      });
    }
    sumRowHeights[r0] = { hpt: 16 };
  }

  function setSumSectionBar(r0, title){
    for(var c = 0; c < 6; c++){
      wsSum[XLSX.utils.encode_cell({ r: r0, c: c })] = makeCell(c === 0 ? title : "", {
        sz: 12, bold: true, color: NAVY_DARK, fill: SEC_FILL, h: "left", v: "center"
      });
    }
    sumRowHeights[r0] = { hpt: 17 };
  }

  setSumRowBanner(0, "Uganda Watershed Prioritization \u2014 Export Summary");
  setSumRowBanner(1, "Generated", new Date().toISOString());
  sumRowHeights[2] = { hpt: 15.5 };

  // Section 1: Active Filters & Domain
  var activeTourLabels = [];
  if(typeof tourFilterBands === "object"){
    if(tourFilterBands[0])   activeTourLabels.push("Intersects (0 km)");
    if(tourFilterBands[25])  activeTourLabels.push(">0 to 25 km");
    if(tourFilterBands[50])  activeTourLabels.push(">25-50 km");
    if(tourFilterBands[100]) activeTourLabels.push(">50-100 km");
  }
  var filterRows = [
    ["Min watershed area (ha)",     $("fMinWsArea").value || "None"],
    ["Min SLM intervention area (ha)",$("fMinSlmArea").value || "None"],
    ["Tourism PA13 distance filter",  activeTourLabels.length ? activeTourLabels.join(", ") : "No Tourism filter"],
    ["WMZ",                           $("fWmz").value],
    ["Basin",                         $("fBasin").value],
    ["Catchment",                     $("fCatchment").value],
    ["Government Institutions filter",               (function(){
      var sc = Object.keys(govCats).filter(function(k){ return !!govCats[k]; });
      return sc.length ? sc.join(", ") : "None (all hydrosheds)";
    })()],
    ["Priority tier filter",          $("fTier").value],
    ["Search query",                  $("fSearch").value.trim() || "(none)"],
    ["Exported watersheds",           shown.length + " of " + W.length + " terrestrial domain"]
  ];

  var curR = 3;
  setSumSectionBar(curR++, "Active Filters & Domain");
  wsSum[XLSX.utils.encode_cell({ r: curR, c: 0 })] = makeCell("Setting", {
    sz: 12, bold: true, color: NAVY_DARK, fill: HDR_FILL, h: "left", v: "center", wrap: true,
    bTop: "thin", bBottom: "medium", bBottomColor: NAVY_DARK, bLeft: "thin"
  });
  wsSum[XLSX.utils.encode_cell({ r: curR, c: 1 })] = makeCell("Value", {
    sz: 12, bold: true, color: NAVY_DARK, fill: HDR_FILL, h: "left", v: "center", wrap: true,
    bTop: "thin", bBottom: "medium", bBottomColor: NAVY_DARK, bRight: "thin"
  });
  sumRowHeights[curR++] = { hpt: 24 };

  filterRows.forEach(function(pair, idx){
    var bg = (idx % 2 === 1) ? ZEBRA_BG : WHITE_BG;
    var isLast = (idx === filterRows.length - 1);
    wsSum[XLSX.utils.encode_cell({ r: curR, c: 0 })] = makeCell(pair[0], {
      sz: 12, color: TEXT_DARK, fill: bg, h: "left", v: "center", bLeft: "thin", bBottom: isLast ? "thin" : null
    });
    wsSum[XLSX.utils.encode_cell({ r: curR, c: 1 })] = makeCell(pair[1], {
      sz: 12, color: TEXT_DARK, fill: bg, h: "left", v: "center", bRight: "thin", bBottom: isLast ? "thin" : null
    });
    sumRowHeights[curR++] = { hpt: 20 };
  });
  sumRowHeights[curR++] = { hpt: 15.5 };

  // Section 2: Pillar Weights & Effective Shares (with Pillar Badge + Light Row Tint)
  setSumSectionBar(curR++, "Pillar Weights & Effective Shares");
  ["Pillar", "Configured Weight", "Effective Normalized Weight"].forEach(function(hTxt, ci){
    wsSum[XLSX.utils.encode_cell({ r: curR, c: ci })] = makeCell(hTxt, {
      sz: 12, bold: true, color: NAVY_DARK, fill: HDR_FILL, h: ci === 0 ? "left" : "right", v: "center", wrap: true,
      bTop: "thin", bBottom: "medium", bBottomColor: NAVY_DARK,
      bLeft: ci === 0 ? "thin" : null, bRight: ci === 2 ? "thin" : null
    });
  });
  sumRowHeights[curR++] = { hpt: 24 };

  state.pillars.forEach(function(p, idx){
    var pal = PILLAR_PALETTE[p.name] || { badge: NAVY_DARK, tint: WHITE_BG };
    var isLast = (idx === state.pillars.length - 1);
    wsSum[XLSX.utils.encode_cell({ r: curR, c: 0 })] = makeCell(p.name, {
      sz: 12, bold: true, color: WHITE_BG, fill: pal.badge, h: "left", v: "center",
      bLeft: "thin", bBottom: isLast ? "thin" : null
    });
    wsSum[XLSX.utils.encode_cell({ r: curR, c: 1 })] = makeCell(p.weight, {
      sz: 12, color: TEXT_ROW, fill: pal.tint, h: "right", v: "center", z: "0%",
      bBottom: isLast ? "thin" : null
    });
    wsSum[XLSX.utils.encode_cell({ r: curR, c: 2 })] = makeCell(Number((eff[p.name] || 0).toFixed(4)), {
      sz: 12, color: TEXT_ROW, fill: pal.tint, h: "right", v: "center", z: "0%",
      bRight: "thin", bBottom: isLast ? "thin" : null
    });
    sumRowHeights[curR++] = { hpt: 20 };
  });
  sumRowHeights[curR++] = { hpt: 15.5 };

  // Section 3: Selected Scoring Variables (with Pillar Badge in Col A + Light Row Tint in Cols B-E)
  setSumSectionBar(curR++, "Selected Scoring Variables");
  ["Pillar", "Display Label", "Database Variable Name", "Direction", "Weight in Pillar"].forEach(function(hTxt, ci){
    wsSum[XLSX.utils.encode_cell({ r: curR, c: ci })] = makeCell(hTxt, {
      sz: 12, bold: true, color: NAVY_DARK, fill: HDR_FILL,
      h: ci === 3 ? "center" : (ci === 4 ? "right" : "left"), v: "center", wrap: true,
      bTop: "thin", bBottom: "medium", bBottomColor: NAVY_DARK,
      bLeft: ci === 0 ? "thin" : null, bRight: ci === 4 ? "thin" : null
    });
  });
  sumRowHeights[curR++] = { hpt: 24 };

  actVars.forEach(function(v, idx){
    var pal = PILLAR_PALETTE[v.pillar] || { badge: NAVY_DARK, tint: WHITE_BG };
    var isLast = (idx === actVars.length - 1);
    var vals = [v.pillar, v.name, v.key, v.dir === "lower" ? "Lower (-)" : "Higher (+)", v.weight];
    vals.forEach(function(val, ci){
      wsSum[XLSX.utils.encode_cell({ r: curR, c: ci })] = makeCell(val, {
        sz: 12,
        bold: ci === 0,
        color: ci === 0 ? WHITE_BG : TEXT_ROW,
        fill: ci === 0 ? pal.badge : pal.tint,
        h: ci === 3 ? "center" : (ci === 4 ? "right" : "left"), v: "center",
        bLeft: ci === 0 ? "thin" : null, bRight: ci === 4 ? "thin" : null, bBottom: isLast ? "thin" : null
      });
    });
    sumRowHeights[curR++] = { hpt: 20 };
  });
  sumRowHeights[curR++] = { hpt: 15.5 };

  // Section 4: SLM Summary Statistics — Top 100 / 200 / 500 Ranked Hydrosheds & All Evaluated Hydrosheds
  setSumSectionBar(curR++, "SLM Summary Statistics — Top 100 / 200 / 500 Ranked Hydrosheds & All Evaluated Hydrosheds");
  var slmHdrRow1 = curR + 1; // 1-indexed Excel row for Top N numeric headers
  wsSum[XLSX.utils.encode_cell({ r: curR, c: 0 })] = makeCell("Metric", {
    sz: 12, bold: true, color: NAVY_DARK, fill: HDR_FILL, h: "left", v: "center", wrap: true,
    bTop: "thin", bBottom: "medium", bBottomColor: NAVY_DARK, bLeft: "thin"
  });
  wsSum[XLSX.utils.encode_cell({ r: curR, c: 1 })] = makeCell("Unit", {
    sz: 12, bold: true, color: NAVY_DARK, fill: HDR_FILL, h: "left", v: "center", wrap: true,
    bTop: "thin", bBottom: "medium", bBottomColor: NAVY_DARK
  });
  [100, 200, 500].forEach(function(topN, idxN){
    var ci = 2 + idxN;
    wsSum[XLSX.utils.encode_cell({ r: curR, c: ci })] = makeCell(topN, {
      sz: 12, bold: true, color: NAVY_DARK, fill: HDR_FILL, h: "right", v: "center", wrap: true,
      z: '"Top "0',
      bTop: "thin", bBottom: "medium", bBottomColor: NAVY_DARK
    });
  });
  wsSum[XLSX.utils.encode_cell({ r: curR, c: 5 })] = makeCell("All Evaluated Hydrosheds", {
    sz: 12, bold: true, color: NAVY_DARK, fill: HDR_FILL, h: "right", v: "center", wrap: true,
    bTop: "thin", bBottom: "medium", bBottomColor: NAVY_DARK, bRight: "thin", bLeft: "thin"
  });
  sumRowHeights[curR++] = { hpt: 30 };

  // Compute totals across all evaluated (filtered) hydrosheds in Ranked_Watersheds (shown, e.g., n = 1,939 under default filters)
  var shownCount     = shown.length;
  var evalTotWsArea  = 0;
  var evalTotSlmArea = 0;
  var evalChgN       = 0;
  var evalChgP       = 0;
  var evalChgSed     = 0;
  var evalGainC      = 0;
  var evalGainCo2    = 0;
  shown.forEach(function(w){
    if(typeof w.area_ha === "number" && isFinite(w.area_ha)) evalTotWsArea += w.area_ha;
    var sA = (typeof w.SLM01_AreaHa === "number" && isFinite(w.SLM01_AreaHa)) ? w.SLM01_AreaHa : ((typeof w.slm_ha === "number" && isFinite(w.slm_ha)) ? w.slm_ha : 0);
    evalTotSlmArea += sA;
    if(typeof w.n_total_export_Chg_Total_v03tov04_SLM01 === "number" && isFinite(w.n_total_export_Chg_Total_v03tov04_SLM01)) evalChgN += w.n_total_export_Chg_Total_v03tov04_SLM01;
    if(typeof w.p_surface_export_Chg_Total_v03tov04_SLM01 === "number" && isFinite(w.p_surface_export_Chg_Total_v03tov04_SLM01)) evalChgP += w.p_surface_export_Chg_Total_v03tov04_SLM01;
    if(typeof w.sed_export_Chg_Total_v03tov04_SLM01 === "number" && isFinite(w.sed_export_Chg_Total_v03tov04_SLM01)) evalChgSed += w.sed_export_Chg_Total_v03tov04_SLM01;
    if(typeof w.c_storage_bas_Gain_Total_v03tov04_SLM01 === "number" && isFinite(w.c_storage_bas_Gain_Total_v03tov04_SLM01)) evalGainC += w.c_storage_bas_Gain_Total_v03tov04_SLM01;
    if(typeof w.c_storage_bas_CO2e_Gain_Total_v03tov04_SLM01 === "number" && isFinite(w.c_storage_bas_CO2e_Gain_Total_v03tov04_SLM01)) evalGainCo2 += w.c_storage_bas_CO2e_Gain_Total_v03tov04_SLM01;
  });

  var rankCol = dbToColLetter["Priority_Rank"] || "A";
  var areaCol = dbToColLetter["Watershed_AreaHa"] || "H";
  var slmACol = dbToColLetter["SLM01_AreaHa"];
  var chgNCol = dbToColLetter["n_total_export_Chg_Total_v03tov04_SLM01"];
  var chgPCol = dbToColLetter["p_surface_export_Chg_Total_v03tov04_SLM01"];
  var chgSCol = dbToColLetter["sed_export_Chg_Total_v03tov04_SLM01"];
  var gainCCol= dbToColLetter["c_storage_bas_Gain_Total_v03tov04_SLM01"];
  var gainCo2Col = dbToColLetter["c_storage_bas_CO2e_Gain_Total_v03tov04_SLM01"];

  var rCountRow = curR + 1;
  var rWsArea = curR + 2;
  var rSlmArea = curR + 3;

  function topNFormulaOrNA(colL, expr){
    return 'IF(COUNTIFS(Ranked_Watersheds!$' + rankCol + ':$' + rankCol + ',"<="&' + colL + '$' + slmHdrRow1 + ')<' + colL + '$' + slmHdrRow1 + ',"N/A",' + expr + ')';
  }

  var slmMetricRows = [
    { label: "Hydrosheds included", unit: "count", nf: "#,##0",
      fn: function(colL){ return topNFormulaOrNA(colL, 'COUNTIFS(Ranked_Watersheds!$' + rankCol + ':$' + rankCol + ',"<="&' + colL + '$' + slmHdrRow1 + ')'); },
      allFormula: 'COUNT(Ranked_Watersheds!$' + rankCol + ':$' + rankCol + ')',
      allVal: shownCount },
    { label: "Total watershed area", unit: "ha", nf: "#,##0",
      fn: function(colL){ return topNFormulaOrNA(colL, 'SUMIFS(Ranked_Watersheds!$' + areaCol + ':$' + areaCol + ',Ranked_Watersheds!$' + rankCol + ':$' + rankCol + ',"<="&' + colL + '$' + slmHdrRow1 + ')'); },
      allFormula: 'SUM(Ranked_Watersheds!$' + areaCol + ':$' + areaCol + ')',
      allVal: Math.round(evalTotWsArea) },
    { label: "Total SLM intervention area", unit: "ha", nf: "#,##0",
      fn: function(colL){ return topNFormulaOrNA(colL, 'SUMIFS(Ranked_Watersheds!$' + slmACol + ':$' + slmACol + ',Ranked_Watersheds!$' + rankCol + ':$' + rankCol + ',"<="&' + colL + '$' + slmHdrRow1 + ')'); },
      allFormula: 'SUM(Ranked_Watersheds!$' + slmACol + ':$' + slmACol + ')',
      allVal: Math.round(evalTotSlmArea) },
    { label: "SLM share of watershed area", unit: "% of area", nf: "0.0%",
      fn: function(colL){ return 'IF(OR(' + colL + rCountRow + '="N/A",' + colL + rWsArea + '="N/A",' + colL + rWsArea + '=0),"N/A",' + colL + rSlmArea + '/' + colL + rWsArea + ')'; },
      allFormula: 'IF(F' + rWsArea + '=0,"",F' + rSlmArea + '/F' + rWsArea + ')',
      allVal: evalTotWsArea > 0 ? (evalTotSlmArea / evalTotWsArea) : 0 },
    { label: "Change in total nitrogen export", unit: "kg/yr", nf: "#,##0;(#,##0);0",
      fn: function(colL){ return topNFormulaOrNA(colL, 'SUMIFS(Ranked_Watersheds!$' + chgNCol + ':$' + chgNCol + ',Ranked_Watersheds!$' + rankCol + ':$' + rankCol + ',"<="&' + colL + '$' + slmHdrRow1 + ')'); },
      allFormula: 'SUM(Ranked_Watersheds!$' + chgNCol + ':$' + chgNCol + ')',
      allVal: Math.round(evalChgN) },
    { label: "Change in total phosphorus export", unit: "kg/yr", nf: "#,##0;(#,##0);0",
      fn: function(colL){ return topNFormulaOrNA(colL, 'SUMIFS(Ranked_Watersheds!$' + chgPCol + ':$' + chgPCol + ',Ranked_Watersheds!$' + rankCol + ':$' + rankCol + ',"<="&' + colL + '$' + slmHdrRow1 + ')'); },
      allFormula: 'SUM(Ranked_Watersheds!$' + chgPCol + ':$' + chgPCol + ')',
      allVal: Math.round(evalChgP) },
    { label: "Change in total sediment export", unit: "t/yr", nf: "#,##0;(#,##0);0",
      fn: function(colL){ return topNFormulaOrNA(colL, 'SUMIFS(Ranked_Watersheds!$' + chgSCol + ':$' + chgSCol + ',Ranked_Watersheds!$' + rankCol + ':$' + rankCol + ',"<="&' + colL + '$' + slmHdrRow1 + ')'); },
      allFormula: 'SUM(Ranked_Watersheds!$' + chgSCol + ':$' + chgSCol + ')',
      allVal: Math.round(evalChgSed) },
    { label: "Total carbon stock gain", unit: "t C", nf: "#,##0;(#,##0);0",
      fn: function(colL){ return topNFormulaOrNA(colL, 'SUMIFS(Ranked_Watersheds!$' + gainCCol + ':$' + gainCCol + ',Ranked_Watersheds!$' + rankCol + ':$' + rankCol + ',"<="&' + colL + '$' + slmHdrRow1 + ')'); },
      allFormula: 'SUM(Ranked_Watersheds!$' + gainCCol + ':$' + gainCCol + ')',
      allVal: Math.round(evalGainC) },
    { label: "Total CO₂e sequestration gain", unit: "tCO₂e", nf: "#,##0;(#,##0);0",
      fn: function(colL){ return topNFormulaOrNA(colL, 'SUMIFS(Ranked_Watersheds!$' + gainCo2Col + ':$' + gainCo2Col + ',Ranked_Watersheds!$' + rankCol + ':$' + rankCol + ',"<="&' + colL + '$' + slmHdrRow1 + ')'); },
      allFormula: 'SUM(Ranked_Watersheds!$' + gainCo2Col + ':$' + gainCo2Col + ')',
      allVal: Math.round(evalGainCo2) }
  ];

  slmMetricRows.forEach(function(mRow, idx){
    var bg = (idx % 2 === 1) ? ZEBRA_BG : WHITE_BG;
    var isLast = (idx === slmMetricRows.length - 1);
    wsSum[XLSX.utils.encode_cell({ r: curR, c: 0 })] = makeCell(mRow.label, {
      sz: 12, color: TEXT_DARK, fill: bg, h: "left", v: "center", bLeft: "thin", bBottom: isLast ? "thin" : null
    });
    wsSum[XLSX.utils.encode_cell({ r: curR, c: 1 })] = makeCell(mRow.unit, {
      sz: 12, color: TEXT_DARK, fill: bg, h: "left", v: "center", bRight: "thin", bBottom: isLast ? "thin" : null
    });
    var topThresholds = [100, 200, 500];
    ["C", "D", "E"].forEach(function(colL, idxN){
      var ci = 2 + idxN;
      var isBelowThreshold = shownCount < topThresholds[idxN];
      if(isBelowThreshold){
        wsSum[XLSX.utils.encode_cell({ r: curR, c: ci })] = makeCell("N/A", {
          sz: 12, italic: true, color: TEXT_MUTED, fill: bg, h: "right", v: "center",
          bBottom: isLast ? "thin" : null
        });
      } else {
        wsSum[XLSX.utils.encode_cell({ r: curR, c: ci })] = makeCell(0, {
          sz: 12, color: TEXT_DARK, fill: bg, h: "right", v: "center",
          f: mRow.fn(colL), z: mRow.nf,
          bBottom: isLast ? "thin" : null
        });
      }
    });
    var allOpts = {
      sz: 12, bold: (idx === 0), color: TEXT_DARK, fill: bg, h: "right", v: "center",
      f: mRow.allFormula, z: mRow.nf, bLeft: "thin", bRight: "thin", bBottom: isLast ? "thin" : null
    };
    wsSum[XLSX.utils.encode_cell({ r: curR, c: 5 })] = makeCell(mRow.allVal, allOpts);
    sumRowHeights[curR++] = { hpt: 20 };
  });

  wsSum[XLSX.utils.encode_cell({ r: curR, c: 0 })] = makeCell(
    "Top 100 / 200 / 500 cumulate across Priority ranks 1–N (Ranked_Watersheds, filtered) and show N/A when evaluated hydrosheds are fewer than N; All Evaluated Hydrosheds covers all " + shownCount.toLocaleString() + " hydrosheds passing active filters in Ranked_Watersheds. Change = SLM scenario minus baseline (negative values are reductions). Edit Top-N headers in row " + slmHdrRow1 + " to recalculate.",
    { sz: 9, italic: true, color: TEXT_NOTE, h: "left", v: "center" }
  );
  sumRowHeights[curR++] = { hpt: 15.5 };

  wsSum["!ref"] = "A1:F" + curR;
  wsSum["!rows"] = sumRowHeights;
  wsSum["!cols"] = [
    { wch: 38.5 },
    { wch: 48.5 },
    { wch: 41.7 },
    { wch: 18.5 },
    { wch: 18.5 },
    { wch: 24.0 }
  ];

  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Ranked_Watersheds");
  XLSX.utils.book_append_sheet(wb, wsSum, "Model_Summary");
  return wb;
}

$("xlsxBtn").onclick = function(){
  if(typeof XLSX === "undefined"){
    alert("Excel export library could not load. Please check your internet connection and reload.");
    return;
  }
  try {
    var wb = buildWorkbookExport();
    XLSX.writeFile(wb, "uganda_watershed_prioritization.xlsx");
  } catch (err) {
    console.error("Excel export error:", err);
    alert("Error generating Excel file: " + (err && err.message ? err.message : err));
  }
};

// Boot
initPolygons();
initOverlayLayers();
syncOverlaysAndLabels();
syncNoTourismBtn();
buildWeights();
buildVars();
var SLM_POPUP_TEXT = 'To focus Sustainable Land Management (SLM) investments where they can do the most good, we first exclude protected areas so the analysis targets working lands outside national parks and forest reserves. Within each individual hydroshed, we find the top 30% highest-polluting areas separately for nitrogen, phosphorus, and sediment, and then take the overlap (intersection) where all three rank in the top 30%. Finally, we re-run the InVEST models with updated land-management settings to simulate SLM practices on those targeted high-polluting spots and compare the results against baseline conditions to measure the change from baseline for each hydroshed.';
(function initSlmPopup(){
  var bubble = $("slmBubble");
  var modal  = $("slmModal");
  var closeB = $("slmModalClose");
  var bodyEl = $("slmModalBody");
  if(bodyEl) bodyEl.textContent = SLM_POPUP_TEXT;
  function openModal(){
    if(!modal) return;
    modal.hidden = false;
    if(closeB) closeB.focus();
  }
  function closeModal(){
    if(!modal) return;
    modal.hidden = true;
    if(bubble) bubble.focus();
  }
  if(bubble){
    bubble.addEventListener("click", openModal);
    bubble.addEventListener("keydown", function(e){
      if(e.key === "Enter" || e.key === " "){
        e.preventDefault();
        openModal();
      }
    });
  }
  if(closeB) closeB.addEventListener("click", closeModal);
  if(modal){
    modal.addEventListener("click", function(e){
      if(e.target === modal) closeModal();
    });
  }
  document.addEventListener("keydown", function(e){
    if(e.key === "Escape" && modal && !modal.hidden) closeModal();
  });
})();

window._fit = true;
update();
})();
