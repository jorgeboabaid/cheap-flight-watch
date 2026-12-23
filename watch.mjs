// Looks for cheap return flights and prints what is new or cheaper than last time.
// Old matches come back after repeat_after_days, set in config.json.
// Prices come from Kiwi.com's public MCP server (mcp.kiwi.com), which needs no account.
// Usage: node watch.mjs                 normal run, remembers what it has shown
//        node watch.mjs --dry-run       shows matches without saving anything
//        node watch.mjs --price 900     same search with another price limit
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { entryStop, isTooShort, shouldShow, windows } from "./rules.mjs";

const DIR = import.meta.dirname;
const cfg = JSON.parse(readFileSync(`${DIR}/config.json`, "utf8"));
const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const priceAt = args.indexOf("--price");
const MAX_PRICE = priceAt >= 0 ? Number(args[priceAt + 1]) : cfg.max_price_eur;
const STATE = `${DIR}/state.json`;

const pause = (seconds) => new Promise((r) => setTimeout(r, seconds * 1000));
const transferCost = (origin) => (cfg.transfer_cost_eur || {})[origin] || 0;

async function kiwi(search) {
  const res = await fetch("https://mcp.kiwi.com", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "search-flight", arguments: search } }),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw Object.assign(new Error(`Kiwi HTTP ${res.status}`), { status: res.status });
  for (const line of (await res.text()).split("\n")) {
    if (!line.startsWith("data: ")) continue;
    const d = JSON.parse(line.slice(6));
    if (d.error) throw new Error(`Kiwi: ${JSON.stringify(d.error).slice(0, 300)}`);
    const r = d.result || {};
    if (r.structuredContent) return r.structuredContent;
    const text = (r.content || []).find((c) => c.type === "text");
    if (text) return JSON.parse(text.text);
  }
  throw new Error("Kiwi: answer without data");
}

// Requests are spaced out. If Kiwi answers 403 or 429, wait a minute and try once more.
async function kiwiSpaced(search) {
  await pause(cfg.seconds_between_requests);
  try {
    return await kiwi(search);
  } catch (e) {
    if (e.status !== 403 && e.status !== 429) throw e;
    await pause(60);
    return kiwi(search);
  }
}

const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { seen: {} };
const found = new Map();
const searches = cfg.origins.flatMap((origin) => windows(new Date(), cfg.months_ahead).map(([from, to]) => [origin, from, to]));
let errors = 0;

for (const [origin, from, to] of searches) {
  // The limit includes the cost of getting to the departure airport.
  const limit = MAX_PRICE - transferCost(origin);
  try {
    const r = await kiwiSpaced({
      flyFrom: origin,
      flyTo: cfg.destination,
      departureDate: from,
      departureDateTo: to,
      nights_in_dst_from: cfg.min_nights,
      nights_in_dst_to: cfg.max_nights,
      price_to: limit,
      allow_self_transfer: false,
      allow_diff_airport_connection: false,
      currency: "EUR",
      sort: "price",
    });
    for (const it of r.itineraries || []) {
      if (it.price > limit) continue;
      const stop = entryStop(it.outbound, cfg.entry_country);
      if (isTooShort(stop, cfg.min_entry_stop_minutes)) continue;
      const { outbound, inbound } = it;
      const key = `${outbound.departureTime.slice(0, 16)}|${inbound.departureTime.slice(0, 16)}|${outbound.route.join("-")}|${inbound.route.join("-")}`;
      if (found.has(key) && found.get(key).price <= it.price) continue;
      found.set(key, {
        key,
        origin,
        price: it.price,
        total: it.price + transferCost(origin),
        dates: `${outbound.departureTime.slice(0, 10)} to ${inbound.departureTime.slice(0, 10)}`,
        airlines: [...new Set([...outbound.segments, ...inbound.segments].map((x) => x.carrierName))].join(" + "),
        route: outbound.route.join(" > "),
        stop: stop ? `${Math.floor(stop.minutes / 60)}h${String(Math.round(stop.minutes % 60)).padStart(2, "0")} in ${stop.city}` : "no stop in the entry country",
        link: it.bookingUrl,
      });
    }
  } catch (e) {
    errors++;
    console.error(`${origin} ${from}-${to}: ${e.message}`);
  }
}

const now = Date.now();
const matches = [...found.values()].sort((a, b) => a.total - b.total);
const fresh = matches.filter((f) => shouldShow(f, state.seen[f.key], now, cfg.repeat_after_days));
for (const f of fresh) {
  console.log(`${f.price} EUR (${f.total} with transfer) | ${f.dates} | ${f.airlines} | ${f.route} | ${f.stop}\n  ${f.link}`);
}
console.log(`${matches.length} match, ${fresh.length} new, ${errors} of ${searches.length} searches failed`);

if (!DRY_RUN) {
  for (const f of fresh) state.seen[f.key] = { price: f.price, at: now };
  writeFileSync(STATE, JSON.stringify(state, null, 1));
}
if (errors === searches.length) process.exitCode = 1;
