// Friday Verdict — HTML for each page, built from the deal data in data.js.
// Every value is escaped before it goes into the page, so a deal's text can
// never break the markup. Prices are formatted as US dollars.

import { CATEGORIES, STORES, VERDICTS } from "./data.js";

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const usd = (n) =>
  `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

export const percentOff = (d) => Math.round((1 - d.price / d.was) * 100);

export const saveAmount = (d) => d.was - d.price;

const day = (iso) =>
  new Date(iso).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }) + " UTC";

export function verdictLabel(key) {
  const found = VERDICTS.find((v) => v.key === key);
  return found ? found.label : key;
}

export function verdictBlurb(key) {
  const found = VERDICTS.find((v) => v.key === key);
  return found ? found.blurb : "";
}

// One deal as a card on the list page.
export function card(d) {
  return `<article class="card verdict-${escape(d.verdict)}">
  <div class="card-top">
    <span class="badge">${escape(verdictLabel(d.verdict))}</span>
    <span class="off">${percentOff(d)}% off</span>
  </div>
  <h3><a href="#/deal/${encodeURIComponent(d.id)}">${escape(d.title)}</a></h3>
  <p class="meta">${escape(d.store)} &middot; ${escape(d.category)}</p>
  <p class="price">${usd(d.price)} <s>${usd(d.was)}</s> <span class="save">save ${usd(saveAmount(d))}</span></p>
  <p class="note">${escape(d.note)}</p>
  <p class="checked">Checked ${day(d.checked)}</p>
  <p class="actions">
    <a class="btn" href="${escape(d.url)}" target="_blank" rel="noopener">View at ${escape(d.store)} &nearr;</a>
    <a class="btn ghost" href="#/deal/${encodeURIComponent(d.id)}">Why this verdict?</a>
  </p>
</article>`;
}

// The filter bar: search box, category chips, store / discount / verdict
// selects, and a sort control. `f` is the current filter state.
export function filters(f, counts) {
  const chip = (cat) =>
    `<button type="button" class="chip${f.category === cat ? " on" : ""}" data-category="${escape(cat)}">${escape(cat)} <span>${counts.categories[cat] || 0}</span></button>`;
  const allChip = `<button type="button" class="chip${f.category === "" ? " on" : ""}" data-category="">All <span>${counts.total}</span></button>`;
  const storeOptions = [`<option value="">All stores</option>`]
    .concat(STORES.map((s) => `<option value="${escape(s)}"${f.store === s ? " selected" : ""}>${escape(s)} (${counts.stores[s] || 0})</option>`))
    .join("");
  const verdictOptions = [`<option value="">Any verdict</option>`]
    .concat(VERDICTS.map((v) => `<option value="${escape(v.key)}"${f.verdict === v.key ? " selected" : ""}>${escape(v.label)} (${counts.verdicts[v.key] || 0})</option>`))
    .join("");
  const discountOptions = [
    ["", "Any discount"],
    ["20", "20% off or more"],
    ["40", "40% off or more"],
    ["50", "50% off or more"],
  ]
    .map(([v, label]) => `<option value="${v}"${f.minOff === v ? " selected" : ""}>${label}</option>`)
    .join("");
  const sortOptions = [
    ["off", "Biggest % off"],
    ["save", "Biggest saving ($)"],
    ["low", "Lowest price"],
    ["newlow", "New lows first"],
  ]
    .map(([v, label]) => `<option value="${v}"${f.sort === v ? " selected" : ""}>${label}</option>`)
    .join("");
  return `<section class="filters" aria-label="Search and filter deals">
  <label class="search">Search deals
    <input id="q" type="search" placeholder="Try &ldquo;OLED&rdquo;, &ldquo;AirPods&rdquo;, &ldquo;vacuum&rdquo;&hellip;" value="${escape(f.q)}">
  </label>
  <div class="chips" role="group" aria-label="Category">${allChip}${CATEGORIES.map(chip).join("")}</div>
  <div class="selects">
    <label>Store <select id="store">${storeOptions}</select></label>
    <label>Discount <select id="minoff">${discountOptions}</select></label>
    <label>Verdict <select id="verdict">${verdictOptions}</select></label>
    <label>Sort by <select id="sort">${sortOptions}</select></label>
  </div>
</section>`;
}

// The list page: header stats, filters, the deal grid, and the method note.
export function listPage(f, shown, counts) {
  const stats = `<section class="stats" aria-label="Board totals">
  <div><strong>${counts.total}</strong><span>deals checked</span></div>
  <div><strong>${counts.verdicts["new-low"] || 0}</strong><span>new lows</span></div>
  <div><strong>${usd(counts.totalSave)}</strong><span>total saving vs usual price</span></div>
  <div><strong>${counts.storesCount}</strong><span>stores</span></div>
</section>`;
  const grid =
    shown.length === 0
      ? `<p class="empty">No deal matches those filters. <a href="#/">Clear the filters</a> and try again.</p>`
      : `<div class="grid">${shown.map(card).join("")}</div>`;
  const method = `<section class="method">
  <h2>How the verdicts work</h2>
  <ul>${VERDICTS.map((v) => `<li><span class="badge verdict-${escape(v.key)}">${escape(v.label)}</span> ${escape(v.blurb)}</li>`).join("")}</ul>
  <p>Every price on this page was read on <strong>Friday, November 27, 2026</strong> — Black Friday itself — from the store or the deals source named on each deal's page. Prices move all day on Black Friday: always check the price at checkout before you buy. A link takes you to the store's own search for that product, so you land on the live listing, not a stale snapshot.</p>
  <p class="fine">Friday Verdict is an independent roundup. It is not affiliated with Amazon, Best Buy, Walmart, Samsung, or any brand named here, and it takes no payment from any store for a listing.</p>
</section>`;
  return `${stats}${filters(f, counts)}<p class="count" aria-live="polite">Showing <strong>${shown.length}</strong> of ${counts.total} deals</p>${grid}${method}`;
}

// One deal's own page, with the full evidence for its verdict.
export function dealPage(d) {
  return `<p class="back"><a href="#/">&larr; All deals</a></p>
<article class="detail verdict-${escape(d.verdict)}">
  <p><span class="badge big">${escape(verdictLabel(d.verdict))}</span> <span class="off big">${percentOff(d)}% off</span></p>
  <h1>${escape(d.title)}</h1>
  <p class="meta">${escape(d.store)} &middot; ${escape(d.category)}</p>
  <p class="price big">${usd(d.price)} <s>${usd(d.was)}</s></p>
  <p class="save-line">You save ${usd(saveAmount(d))} against the usual price of ${usd(d.was)}.</p>
  <h2>Why this verdict?</h2>
  <p>${escape(d.note)}</p>
  <dl>
    <dt>Store</dt><dd>${escape(d.store)}</dd>
    <dt>Category</dt><dd>${escape(d.category)}</dd>
    <dt>Sale price</dt><dd>${usd(d.price)}</dd>
    <dt>Usual price</dt><dd>${usd(d.was)}</dd>
    <dt>Discount</dt><dd>${percentOff(d)}% off (${usd(saveAmount(d))} saved)</dd>
    <dt>Price checked</dt><dd>${day(d.checked)}</dd>
    <dt>Read in</dt><dd>${escape(d.source)}</dd>
  </dl>
  <p class="actions"><a class="btn" href="${escape(d.url)}" target="_blank" rel="noopener">View it at ${escape(d.store)} &nearr;</a></p>
  <p class="fine">Prices move during Black Friday. The price at checkout is the one that counts — if it has moved, the deal is gone, and this page says so only after its next check.</p>
</article>`;
}

export function missingPage() {
  return `<h1>Deal not found</h1>
<p>There is no deal at this address. <a href="#/">See all deals</a>.</p>`;
}
