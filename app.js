(function(){
"use strict";
var M = window.MODEL, W = window.WATERSHEDS, GEO = window.WATERSHED_GEO;

var PCOL = {
  "Ecosystem Services":      "#1565C0",
  "Government Institutions": "#6A1B9A",
  "Supplemental Context":    "#EF6C00"
};
var TIERS = [
  ["Tier 1 (Top 5%)",        "#1b5e20"],
  ["Tier 2 (Top 15%)",       "#66bb6a"],
  ["Tier 3 (Top 30%)",       "#fdd835"],
  ["Tier 4 (Lower ranked)",  "#b0bec5"]
];
var WMZ_COL = {
  "Albert WMZ":     "#1e88e5",
  "Kyoga WMZ":      "#fb8c00",
  "Upper Nile WMZ": "#8e24aa",
  "Victoria WMZ":   "#2e7d32"
};
var TOUR_COL = {
  0:   ["0 km (Direct overlap)", "#0d47a1"],
  25:  ["Within 25 km",          "#1976d2"],
  50:  ["Within 50 km",          "#4fc3f7"],
  100: ["Within 100 km",         "#b3e5fc"],
  999: ["Outside 100 km",        "#cfd8dc"]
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

// Lookup watershed record by Lev12_ID
var wById = {};
W.forEach(function(w){ wById[w.id] = w; });

// ---------- map ----------
var map = L.map("map", { preferCanvas: true }).setView([1.35, 32.4], 7);
var baseMaps = {
  "Carto Light": L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    maxZoom: 19,
    subdomains: "abcd",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
  }),
  "OpenStreetMap": L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }),
  "Satellite": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 18,
    attribution: "Tiles &copy; Esri"
  })
};
baseMaps["Carto Light"].addTo(map);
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
  el.style.setProperty("border-color", hi ? "#a5d6a7" : "#ef9a9a", "important");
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
  clr.onclick = function(){ state.vars.forEach(function(v){ v.include = false; }); buildVars(); update(); };
  rst.onclick = function(){ state.vars = JSON.parse(JSON.stringify(DEF.vars)); buildVars(); update(); };
  bar.appendChild(clr); bar.appendChild(rst);
  vl.parentNode.insertBefore(bar, vl);
}

function buildWeights(){
  $("pillarList").innerHTML = state.pillars.map(function(p, i){
    return '<div class="prow" style="border-left-color:' + PCOL[p.name] + '"><div class="ph"><span>' + p.name + '</span><span id="pw' + i + '">' + p.weight.toFixed(2) + '</span></div>' +
      '<input type="range" min="0" max="1" step="0.05" value="' + p.weight + '" data-i="' + i + '" class="pslider"><small id="pe' + i + '"></small></div>';
  }).join("");
  document.querySelectorAll(".pslider").forEach(function(el){
    el.oninput = function(){
      state.pillars[+el.dataset.i].weight = +el.value;
      $("pw" + el.dataset.i).textContent = (+el.value).toFixed(2);
      update();
    };
  });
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
  document.querySelectorAll(".vp-clear").forEach(function(b){ b.onclick = function(){ var p = b.dataset.pillar; state.vars.forEach(function(v){ if(v.pillar === p) v.include = false; }); buildVars(); update(); }; });
  document.querySelectorAll(".vp-reset").forEach(function(b){ b.onclick = function(){ var p = b.dataset.pillar; state.vars.forEach(function(v, idx){ if(v.pillar === p) state.vars[idx] = JSON.parse(JSON.stringify(DEF.vars[idx])); }); buildVars(); update(); }; });
  document.querySelectorAll(".vinc").forEach(function(e){ e.onchange = function(){ state.vars[+e.dataset.i].include = e.checked; e.parentNode.classList.toggle("off", !e.checked); update(); }; });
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

// Filter bindings
$("fWmz").onchange = function(){ syncHierarchy(); window._fit = true; update(); };
$("fBasin").onchange = function(){ syncHierarchy(); window._fit = true; update(); };
$("fCatchment").onchange = function(){ window._fit = true; update(); };
["fTourism", "fInstCap"].forEach(function(id){ $(id).onchange = function(){ window._fit = true; update(); }; });
$("fNoLake").onchange = function(){ update(); };
["colorBy", "fillOpacity", "fTier"].forEach(function(id){ $(id).onchange = update; });

var sliderCfg = [
  ["fWet",    "vWet",    "%"],
  ["fDegWet", "vDegWet", "%"],
  ["fPop",    "vPop",    "num"],
  ["fFarm",   "vFarm",   "%"],
  ["fForest", "vForest", "%"],
  ["fBush",   "vBush",   "%"],
  ["fGrass",  "vGrass",  "%"],
  ["fPaMax",  "vPaMax",  "%"]
];
sliderCfg.forEach(function(c){
  $(c[0]).oninput = function(){
    $(c[1]).textContent = c[2] === "%" ? this.value + "%" : (+this.value).toFixed(1);
    update();
  };
});
$("fSearch").oninput = function(){ window._fit = true; update(); };

$("resetBtn").onclick = function(){
  $("fWmz").value = "all";
  syncHierarchy();
  $("fBasin").value = "all";
  $("fCatchment").value = "all";
  $("fTourism").value = "all";
  $("fInstCap").value = "all";
  $("fNoLake").checked = false;
  $("fTier").value = "all";
  $("fSearch").value = "";
  sliderCfg.forEach(function(c){
    var defVal = c[0] === "fPaMax" ? 100 : 0;
    $(c[0]).value = defVal;
    $(c[1]).textContent = c[2] === "%" ? defVal + "%" : defVal.toFixed(1);
  });
  window._fit = true;
  update();
};
$("resetW").onclick = function(){ state.pillars = JSON.parse(JSON.stringify(DEF.pillars)); buildWeights(); update(); };

// ---------- filtering ----------
function filtered(){
  var wmz   = $("fWmz").value;
  var basin = $("fBasin").value;
  var cat   = $("fCatchment").value;
  var tour  = $("fTourism").value;
  var ic    = $("fInstCap").value;
  var noLk  = $("fNoLake").checked;
  var mWet  = +$("fWet").value / 100;
  var mDeg  = +$("fDegWet").value / 100;
  var mPop  = +$("fPop").value;
  var mFarm = +$("fFarm").value / 100;
  var mFor  = +$("fForest").value / 100;
  var mBush = +$("fBush").value / 100;
  var mGrs  = +$("fGrass").value / 100;
  var xPa   = +$("fPaMax").value / 100;
  var q     = $("fSearch").value.trim().toLowerCase();

  return W.filter(function(w){
    if(wmz !== "all" && w.wmz !== wmz) return false;
    if(basin !== "all" && w.basin !== basin) return false;
    if(cat !== "all" && w.catchment !== cat) return false;
    if(noLk && w.lake === 1) return false;
    if(tour !== "all"){
      if(tour === "0" && w.PA13_000km !== 1) return false;
      if(tour === "25" && w.PA13_025km !== 1) return false;
      if(tour === "50" && w.PA13_050km !== 1) return false;
      if(tour === "100" && w.PA13_100km !== 1) return false;
      if(tour === "outside" && w.PA13_100km !== 0) return false;
    }
    if(ic !== "all"){
      if(ic === "rated" && w.InstCap_v01 === "No Data") return false;
      if(ic !== "rated" && w.InstCap_v01 !== ic) return false;
    }
    if(mWet > 0 && (w.Wetland_Share_Watershed == null || w.Wetland_Share_Watershed < mWet)) return false;
    if(mDeg > 0 && (w.Degraded_Wetland_Share_TotalWetland == null || w.Degraded_Wetland_Share_TotalWetland < mDeg)) return false;
    if(mPop > 0 && (w.Pop_per_ha == null || w.Pop_per_ha < mPop)) return false;
    if(mFarm > 0 && (w.Farmed_Share_Watershed == null || w.Farmed_Share_Watershed < mFarm)) return false;
    if(mFor > 0 && (w.Forest_Share_Watershed == null || w.Forest_Share_Watershed < mFor)) return false;
    if(mBush > 0 && (w.BushWoodland_Share_Watershed == null || w.BushWoodland_Share_Watershed < mBush)) return false;
    if(mGrs > 0 && (w.Grassland_Share_Watershed == null || w.Grassland_Share_Watershed < mGrs)) return false;
    if(xPa < 1 && (w.pa_share != null && w.pa_share > xPa)) return false;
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
    if(!(w._score > 0)){ w._tier = 3; return; }
    w._tier = w._rank <= Math.max(1, Math.round(n * 0.05)) ? 0
            : w._rank <= Math.max(2, Math.round(n * 0.15)) ? 1
            : w._rank <= Math.max(3, Math.round(n * 0.30)) ? 2 : 3;
  });
  return { ord: ord, act: act };
}

// ---------- formatting & colours ----------
function fmtVal(val, fmt, w){
  if(fmt === "tier") return w.InstCap_v01 || "No Data";
  if(val == null || val === "") return "&mdash;";
  if(fmt === "pct1") return (val * 100).toFixed(1) + "%";
  if(fmt === "int")  return Math.round(val).toLocaleString();
  if(fmt === "dec1") return Number(val).toFixed(1);
  if(fmt === "dec2") return Number(val).toFixed(2);
  if(fmt === "dec3") return Number(val).toFixed(3);
  return String(val);
}

function ramp(t){
  var c = [[255,255,178],[199,233,180],[127,205,187],[44,127,184],[37,52,148]];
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
    instcap: "Institutional capacity (LGMSD 2025)"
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

  return '<div class="pop" data-id="' + w.id + '" style="position:relative;min-height:230px;min-width:295px;">' +
    '<h3>Watershed #' + w.id + (w.lake ? ' <span class="badge-pill">Lake</span>' : '') + '</h3>' +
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

  // KPIs
  var totAreaHa = 0, t1Cnt = 0;
  vis.forEach(function(w){
    if(w.area_ha) totAreaHa += w.area_ha;
    if(w._tier === 0) t1Cnt++;
  });
  $("kpiN").textContent = vis.length.toLocaleString();
  $("kpiArea").textContent = (totAreaHa / 1e6).toFixed(2);
  $("kpiT1").textContent = t1Cnt.toLocaleString();
  $("kpiCrit").textContent = res.act.length;

  // Ranked table (top 200 displayed in DOM; Export CSV has all shown rows)
  var rows = shown.slice(0, 200).map(function(w){
    var t = TIERS[w._tier];
    var wmzShort = (w.wmz || "").replace(" WMZ", "");
    var subLbl = (w.catchment || "") + (w.dname2024 ? " &middot; " + w.dname2024 : "");
    return '<tr data-id="' + w.id + '"' + (selectedId === w.id ? ' class="selected-row"' : '') + '>' +
      '<td>' + w._rank + '</td>' +
      '<td><b>#' + w.id + '</b><br><small style="color:#52606d">' + subLbl + '</small></td>' +
      '<td>' + wmzShort + '</td>' +
      '<td>' + w._score.toFixed(3) + '</td>' +
      '<td><span class="tier" style="background:' + t[1] + (w._tier === 2 ? ';color:#333' : '') + '">T' + (w._tier + 1) + '</span></td>' +
    '</tr>';
  }).join("");
  document.querySelector("#rankTable tbody").innerHTML = rows;
  $("more").textContent = shown.length > 200
    ? "Showing top 200 of " + shown.length.toLocaleString() + " watersheds. Use Export CSV for the full ranked list."
    : (shown.length ? shown.length.toLocaleString() + " watersheds ranked." : "No watersheds match the current filters.");

  document.querySelectorAll("#rankTable tbody tr").forEach(function(tr){
    tr.onclick = function(){ selectWatershed(+tr.dataset.id, null, true); };
  });

  if(window._fit !== false && bounds.isValid()){
    map.fitBounds(bounds.pad(0.08));
    window._fit = false;
  }
}

// ---------- CSV export ----------
$("csvBtn").onclick = function(){
  var actVars = state.vars.filter(function(v){ return v.include; });
  var head = [
    "Rank", "Tier", "Lev12_ID", "HYBAS_ID", "Catchment", "Basin", "Water_Mana",
    "Watershed_AreaHa", "Pop_Total", "SLM01_AreaHa", "Tourism_PA13_Band",
    "dname2024", "InstCap_v01", "Composite_Score"
  ].concat(state.pillars.map(function(p){ return "Pillar_" + p.name.replace(/\s+/g, "_"); }))
   .concat(actVars.map(function(v){ return v.key; }));

  var lines = [head].concat(shown.map(function(w){
    return [
      w._rank, TIERS[w._tier][0], w.id, w.hybas, w.catchment, w.basin, w.wmz,
      w.area_ha, w.pop_tot, w.slm_ha, (TOUR_COL[w.pa_band] || TOUR_COL[999])[0],
      w.dname2024 || "", w.InstCap_v01, w._score.toFixed(4)
    ].concat(state.pillars.map(function(p){ return (w._p[p.name] || 0).toFixed(4); }))
     .concat(actVars.map(function(v){ return w[v.key] != null ? w[v.key] : ""; }));
  }));

  var csv = lines.map(function(r){
    return r.map(function(v){
      v = (v == null ? "" : String(v));
      return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }).join(",");
  }).join("\n");

  var a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  a.download = "uganda_watershed_ranking.csv";
  a.click();
};

// Boot
initPolygons();
buildWeights();
buildVars();
window._fit = true;
update();
})();
