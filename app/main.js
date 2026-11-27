// Friday Verdict — the deal finder itself. Hash routes, so the whole site
// works from static files with no server and no network:
//
//   #/                          the board, all deals
//   #/?category=TVs&store=Amazon&minoff=40&verdict=new-low&sort=off&q=oled
//                               the board, filtered (every filter is in the
//                               address, so a filtered view can be linked)
//   #/deal/<id>                one deal, with the evidence for its verdict
//
// window.__shotReady is false while a page renders and true once it is on
// screen, so a screenshot script knows when to capture.

import { CATEGORIES, STORES, VERDICTS, deals } from "./data.js";
import { dealPage, listPage, missingPage, percentOff, saveAmount } from "./views.js";

const app = document.getElementById("app");

const VERDICT_ORDER = { "new-low": 0, strong: 1, routine: 2, inflated: 3 };

function blankFilters() {
  return { q: "", category: "", store: "", minOff: "", verdict: "", sort: "off" };
}

// Read the filter state out of the hash query string. Unknown values fall
// back to "show everything" instead of breaking the page.
function filtersFromHash() {
  const f = blankFilters();
  const query = location.hash.split("?")[1] || "";
  const params = new URLSearchParams(query);
  f.q = (params.get("q") || "").slice(0, 80);
  const category = params.get("category") || "";
  if (CATEGORIES.includes(category)) f.category = category;
  const store = params.get("store") || "";
  if (STORES.includes(store)) f.store = store;
  const minOff = params.get("minoff") || "";
  if (["20", "40", "50"].includes(minOff)) f.minOff = minOff;
  const verdict = params.get("verdict") || "";
  if (VERDICTS.some((v) => v.key === verdict)) f.verdict = verdict;
  const sort = params.get("sort") || "";
  if (["off", "save", "low", "newlow"].includes(sort)) f.sort = sort;
  return f;
}

// Write the filter state back into the hash, so a filtered board is a link.
function filtersToHash(f) {
  const params = new URLSearchParams();
  if (f.q) params.set("q", f.q);
  if (f.category) params.set("category", f.category);
  if (f.store) params.set("store", f.store);
  if (f.minOff) params.set("minoff", f.minOff);
  if (f.verdict) params.set("verdict", f.verdict);
  if (f.sort !== "off") params.set("sort", f.sort);
  const query = params.toString();
  return query ? `#/?${query}` : "#/";
}

function applyFilters(f) {
  const q = f.q.trim().toLowerCase();
  const shown = deals.filter((d) => {
    if (f.category && d.category !== f.category) return false;
    if (f.store && d.store !== f.store) return false;
    if (f.verdict && d.verdict !== f.verdict) return false;
    if (f.minOff && percentOff(d) < Number(f.minOff)) return false;
    if (q && !`${d.title} ${d.store} ${d.category} ${d.note}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const byOff = (a, b) => percentOff(b) - percentOff(a) || saveAmount(b) - saveAmount(a);
  const bySave = (a, b) => saveAmount(b) - saveAmount(a) || percentOff(b) - percentOff(a);
  const byLow = (a, b) => a.price - b.price || percentOff(b) - percentOff(a);
  const byNewLow = (a, b) =>
    VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict] || percentOff(b) - percentOff(a);
  const sorters = { off: byOff, save: bySave, low: byLow, newlow: byNewLow };
  return shown.sort(sorters[f.sort] || byOff);
}

function counts() {
  const categories = {};
  const stores = {};
  const verdicts = {};
  let totalSave = 0;
  for (const d of deals) {
    categories[d.category] = (categories[d.category] || 0) + 1;
    stores[d.store] = (stores[d.store] || 0) + 1;
    verdicts[d.verdict] = (verdicts[d.verdict] || 0) + 1;
    totalSave += saveAmount(d);
  }
  return {
    total: deals.length,
    categories,
    stores,
    verdicts,
    totalSave,
    storesCount: Object.keys(stores).length,
  };
}

// Keep the address in step with the controls without reloading the page,
// and re-render the grid from the same state.
function bindFilters(f) {
  const search = app.querySelector("#q");
  const store = app.querySelector("#store");
  const minOff = app.querySelector("#minoff");
  const verdict = app.querySelector("#verdict");
  const sort = app.querySelector("#sort");

  const sync = (replace) => {
    const next = filtersToHash(f);
    if (replace) history.replaceState(null, "", next);
    else if (location.hash !== next) history.pushState(null, "", next);
    render(false);
  };

  let debounce = 0;
  search.addEventListener("input", () => {
    f.q = search.value;
    clearTimeout(debounce);
    debounce = setTimeout(() => sync(true), 250);
  });
  store.addEventListener("change", () => {
    f.store = store.value;
    sync(false);
  });
  minOff.addEventListener("change", () => {
    f.minOff = minOff.value;
    sync(false);
  });
  verdict.addEventListener("change", () => {
    f.verdict = verdict.value;
    sync(false);
  });
  sort.addEventListener("change", () => {
    f.sort = sort.value;
    sync(false);
  });
  for (const chip of app.querySelectorAll(".chip")) {
    chip.addEventListener("click", () => {
      f.category = chip.dataset.category || "";
      sync(false);
    });
  }
}

function render(scrollTop = true) {
  window.__shotReady = false;
  const dealMatch = location.hash.match(/^#\/deal\/([^/?]+)/);
  if (dealMatch) {
    const found = deals.find((d) => d.id === decodeURIComponent(dealMatch[1]));
    document.title = `${found ? found.title : "Not found"} | Friday Verdict`;
    app.innerHTML = found ? dealPage(found) : missingPage();
  } else {
    const f = filtersFromHash();
    document.title = "Friday Verdict — Black Friday deals, checked today";
    app.innerHTML = listPage(f, applyFilters(f), counts());
    bindFilters(f);
    const search = app.querySelector("#q");
    if (search && document.activeElement !== search) {
      // Keep the caret where the shopper left it while they type.
      search.focus();
      search.setSelectionRange(search.value.length, search.value.length);
    }
  }
  if (scrollTop) window.scrollTo(0, 0);
  window.__shotReady = true;
}

window.addEventListener("hashchange", () => render());
window.addEventListener("popstate", () => render());
render();
