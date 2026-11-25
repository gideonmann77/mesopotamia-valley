// Renders docs/world/goods.md into src/back-to-ur/content/data/goods.json (engine §3.4):
// the trade goods, livestock and everyday items tables, the Machine data table and its
// "Further fields" list. Services (services.json) are rendered by another converter.
// Run: npx tsx tools/content/goods.ts

import { assertNoDomain, idOf, idsIn, markOf, prose, readWorld, ROMAN_RE, monthRange, roman, rowObj, tableWithHeader, writeData } from "./goods-signs-lib.ts";
import { playerSource } from "./citations.ts";

const md = readWorld("goods.md");

type Mark = "attested" | "inferred" | "invented";
interface Good {
  id: string;
  name: string;
  written: string;
  unit: "sila" | "shekel_wt" | "mina" | "count";
  price_qty: number;
  base_price_grains: number;
  seasonal: number[];
  lot: number;
  bulk_milli: number;
  market_depth: number;
  shelf_days: number | null;
  decay_bp: number;
  food?: { satiety: number; thirst: number } | null;
  clothing?: { slot: "garment" | "cloak"; warmth: number; quality: number } | null;
  weapon?: { attack: number; damage: number; guard: number } | null;
  amulet?: { domain: string } | null;
  household_god?: boolean;
  weights?: "true_set" | "false_set" | null;
  material?: boolean;
  mark: Mark;
  source?: string;
  note?: string;
}

const int = (s: string) => {
  const m = /^[\s]*([\d,]+)/.exec(s);
  if (!m) throw new Error(`no leading number in "${s}"`);
  return Number(m[1].replace(/,/g, ""));
};
const num = (s: string) => Number(s.trim().replace("−", "-"));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const noArticle = (s: string) => cap(s.trim().replace(/^(a|an) /i, ""));

// ---- evidence tables ----
interface Evidence { name: string; mark: Mark; source?: string; note: string[]; price?: number }
const evidence = new Map<string, Evidence>();

const trade = tableWithHeader(md, "Id", "English", "Akkadian / Sumerian", "Unit", "Base price");
for (const r of trade.rows) {
  const o = rowObj(trade, r);
  const id = idOf(o["Id"]);
  evidence.set(id, {
    name: prose(o["English"]),
    mark: markOf(o["Price source"], "inferred"),
    source: prose(o["Price source"]),
    note: [
      `Akkadian / Sumerian: ${prose(o["Akkadian / Sumerian"])}`,
      `Unit (goods.md): ${prose(o["Unit"])}; base price ${prose(o["Base price"])}`,
      `Seasonal rule: ${prose(o["Seasonal rule"])}`,
      `Bulk (loads per unit): ${prose(o["Bulk (loads per unit)"])}`,
      `Perishability: ${prose(o["Perishability"])}`,
      `Sold by: ${prose(o["Sold by"])}`,
      `Bought by: ${prose(o["Bought by"])}`,
      `What it teaches: ${prose(o["What it teaches"])}`,
    ],
  });
}

const live = tableWithHeader(md, "Id", "Animal", "Price", "Source");
for (const r of live.rows) {
  const o = rowObj(live, r);
  const id = idOf(o["Id"]);
  evidence.set(id, {
    name: prose(o["Animal"]),
    mark: markOf(o["Source"], "inferred"),
    source: prose(o["Source"]),
    price: int(o["Price"]),
    note: [`Price (goods.md): ${prose(o["Price"])}`, "Livestock count as trade goods for the engine (goods.md)"],
  });
}

const items = tableWithHeader(md, "Id", "English", "Akkadian / Sumerian", "Unit", "Price");
for (const r of items.rows) {
  const o = rowObj(items, r);
  const id = idOf(o["Id"]);
  evidence.set(id, {
    name: prose(o["English"]),
    mark: markOf(o["Price source"], "inferred"),
    source: prose(o["Price source"]),
    price: int(o["Price"]),
    note: [
      `Akkadian / Sumerian: ${prose(o["Akkadian / Sumerian"])}`,
      `Unit (goods.md): ${prose(o["Unit"])}; price ${prose(o["Price"])}`,
      `Perishability: ${prose(o["Perishability"])}`,
      `Sold at: ${prose(o["Sold at"])}`,
      `What it teaches: ${prose(o["What it teaches"])}`,
    ],
  });
}

// ---- "Further fields": new goods and items, and extra fields ----
const further = md.slice(md.indexOf("Further fields:"), md.indexOf("**Services**"));
const bullet = (label: string) => {
  const start = further.indexOf(`- **${label}`);
  if (start < 0) throw new Error(`no "${label}" bullet in goods.md Further fields`);
  const rest = further.slice(start + 2);
  const end = rest.search(/\n- |\n\n/);
  const body = (end < 0 ? rest : rest.slice(0, end)).replace(/^\*\*[^*]+\*\*(?: \([^)]*\))?:?(\*\*)?/, "");
  return body.replace(/\s+/g, " ").trim();
};

const extra = new Map<string, Partial<Good>>();
const setExtra = (id: string, f: Partial<Good>) => extra.set(id, { ...(extra.get(id) ?? {}), ...f });

// Clothing: `item.tunic` `{...}` (...); `item.shawl` `{...}`.
for (const m of bullet("Clothing").matchAll(/`(item\.[a-z_]+)` `(\{[^`]+\})`(?: \(([^)]*)\))?/g)) {
  setExtra(m[1], { clothing: JSON.parse(m[2]) });
  if (m[3]) evidenceNote(m[1], `Clothing: ${m[3]}`);
}
// Weapons: `item.x` a / d / g
for (const m of bullet("Weapons").matchAll(/`(item\.[a-z_]+)` (\d+) \/ (\d+) \/ (\d+)/g)) {
  setExtra(m[1], { weapon: { attack: Number(m[2]), damage: Number(m[3]), guard: Number(m[4]) } });
}
// Weights
{
  const b = bullet("Weights");
  const t = /`(item\.[a-z_]+)` is `(true_set)`/.exec(b);
  if (!t) throw new Error("Weights bullet: no true set");
  setExtra(t[1], { weights: "true_set" });
  const f = /New item `(item\.[a-z_]+)`\s*\("([^"]+)", (\d+) grains, ([^)]*)\) is `(false_set)`; (.*)$/.exec(b);
  if (!f) throw new Error("Weights bullet: no false set");
  newEntry(f[1], noArticle(f[2]), Number(f[3]), [`Sold: ${f[4]}`, f[6]]);
  setExtra(f[1], { weights: "false_set" });
}
// Material
{
  const b = bullet("Material");
  const m = /`(good\.[a-z_]+)` \(([^,]+), (a [a-z]+); ([^)]*)\) has `material: true`/.exec(b);
  if (!m) throw new Error("Material bullet not understood");
  if (!evidence.has(m[1])) newEntry(m[1], noArticle(m[2]), undefined, [`Unit: ${m[3]}`, m[4]]);
  setExtra(m[1], { material: true });
}
// Carnelian
{
  const b = bullet("Carnelian");
  const m = /`(good\.carnelian)`, ([^(]+?) \((.*)\), (sold to and bought by .*)$/.exec(b);
  if (!m) throw new Error("Carnelian bullet not understood");
  newEntry(m[1], noArticle(m[2]), undefined, [m[3], m[4].replace(/\.$/, "")]);
}
// Amulets: `item.x` (a ..., domain `d`), ... ; N grains each, sold at ...; invented.
{
  const b = bullet("Amulets");
  const price = /(\d+) grains each/.exec(b);
  const sold = /grains each, ([^;]+);/.exec(b);
  if (!price || !sold) throw new Error("Amulets bullet not understood");
  for (const m of b.matchAll(/`(item\.amulet_[a-z_]+)` \(([^,]+), (?:domain )?`([a-z_]+)`\)/g)) {
    newEntry(m[1], noArticle(m[2]), Number(price[1]), [`Amulet (a good, not a remedy; heavens.md); ${sold[1]}`]);
    setExtra(m[1], { amulet: { domain: m[3] } });
  }
}
// Household gods
{
  const b = bullet("Household gods");
  const m = /`(item\.[a-z_]+)` \(([^,]+), (\d+) grains, ([^)]*)\) has `household_god: true`; (.*)$/.exec(b);
  if (!m) throw new Error("Household gods bullet not understood");
  newEntry(m[1], noArticle(m[2]), Number(m[3]), [`Sold at: ${m[4]}`, m[5].replace(/\.$/, "")]);
  setExtra(m[1], { household_god: true });
}

function newEntry(id: string, name: string, price: number | undefined, note: string[]): void {
  if (evidence.has(id)) throw new Error(`${id} defined twice`);
  evidence.set(id, { name, mark: "invented", price, note: note.map((x) => prose(x)) });
}
function evidenceNote(id: string, line: string): void {
  evidence.get(id)?.note.push(prose(line));
}

// ---- Machine data ----
const machine = tableWithHeader(md, "Id", "`unit`", "`price_qty`");
function seasonal(cell: string): number[] {
  const s = Array(12).fill(1000);
  if (cell.trim() === "—") return s;
  for (const part of cell.split(";")) {
    const m = new RegExp(`^\\s*(\\d+) in ${ROMAN_RE}(?:–${ROMAN_RE}| and ${ROMAN_RE})?\\s*$`).exec(part);
    if (!m) throw new Error(`seasonal part not understood: "${part}"`);
    const v = Number(m[1]);
    const months = m[3] ? monthRange(roman(m[2]), roman(m[3])) : m[4] ? [roman(m[2]), roman(m[4])] : [roman(m[2])];
    for (const x of months) s[x - 1] = v;
  }
  return s;
}
function pair(cell: string): [number, number] | null {
  if (cell.trim() === "—") return null;
  const m = /^\s*(−?-?\d+) \/ (−?-?\d+)\s*$/.exec(cell);
  if (!m) throw new Error(`pair not understood: "${cell}"`);
  return [num(m[1]), num(m[2])];
}
function unitOf(cell: string): Good["unit"] {
  const u = cell.trim().split(" ")[0];
  if (u !== "sila" && u !== "shekel_wt" && u !== "mina" && u !== "count") throw new Error(`unit "${cell}"`);
  return u;
}

interface Row { unit: Good["unit"]; price_qty: number; price: number | "listed" | "price_column"; seasonal: number[]; lot: number; bulk: number; depth: number; shelf: [number, number] | null; food: [number, number] | null }
const rowsFor = new Map<string, Row>();
let otherItems: Row | null = null;
for (const r of machine.rows) {
  const o = rowObj(machine, r);
  const priceCell = o["`base_price_grains`"];
  const row: Row = {
    unit: unitOf(o["`unit`"]),
    price_qty: Number(o["`price_qty`"]),
    price: /^\d+$/.test(priceCell) ? Number(priceCell) : /as listed above/.test(priceCell) ? "listed" : "price_column",
    seasonal: seasonal(o["`seasonal`"]),
    lot: Number(o["`lot`"]),
    bulk: Number(o["`bulk_milli`"]),
    depth: Number(o["`market_depth`"]),
    shelf: pair(o["`shelf_days` / `decay_bp`"]),
    food: pair(o["`food` (satiety / thirst per lot)"]),
  };
  if (/other `item\.` entries/.test(o["Id"])) otherItems = row;
  else for (const id of idsIn(o["Id"], "good", "item")) rowsFor.set(id, row);
}
if (!otherItems) throw new Error("no 'other item.' row in machine data");

// ---- assemble, in the order of goods.md: trade goods, machine-only goods, livestock, items, new items ----
const order: string[] = [];
for (const id of [...idsIn(trade.rows.map((r) => r[0]).join(" "), "good")]) order.push(id);
for (const id of rowsFor.keys()) if (id.startsWith("good.") && !order.includes(id) && !idsIn(live.rows.map((r) => r[0]).join(" "), "good").includes(id)) order.push(id);
for (const id of idsIn(live.rows.map((r) => r[0]).join(" "), "good")) order.push(id);
for (const id of evidence.keys()) if (!order.includes(id)) order.push(id);

// ---- how each good is written on a tablet ("Written on tablets") ----
const writtenT = tableWithHeader(md, "Id", "Written");
const WRITTEN = new Map(writtenT.rows.map((r) => [idOf(r[0]), r[1].trim()] as const));

const out: Good[] = [];
for (const id of order) {
  const ev = evidence.get(id);
  if (!ev) throw new Error(`${id} is in machine data but has no evidence row or definition`);
  const row = rowsFor.get(id) ?? (id.startsWith("item.") ? otherItems : undefined);
  if (!row) throw new Error(`${id} has no machine data row`);
  const price = row.price === "listed" || row.price === "price_column" ? ev.price : row.price;
  if (price === undefined) throw new Error(`${id}: no price`);
  const g = {
    id,
    name: ev.name,
    written: WRITTEN.get(id) ?? (() => { throw new Error(`${id}: no row in "Written on tablets"`); })(),
    unit: row.unit,
    price_qty: row.price_qty,
    base_price_grains: price,
    seasonal: row.seasonal,
    lot: row.lot,
    bulk_milli: row.bulk,
    market_depth: row.depth,
    shelf_days: row.shelf ? row.shelf[0] : null,
    decay_bp: row.shelf ? row.shelf[1] : 0,
  } as Good; // mark and the optional fields are set below, after the extra fields
  if (row.food) g.food = { satiety: row.food[0], thirst: row.food[1] };
  Object.assign(g, extra.get(id) ?? {});
  g.mark = ev.mark;
  if (ev.source && playerSource(ev.source)) g.source = playerSource(ev.source);
  if (ev.note.length) g.note = ev.note.join(". ").replace(/\.\./g, ".");
  const { amulet, ...rest } = g;
  assertNoDomain(id, rest);
  out.push(g);
}

writeData("goods.json", out);
console.log(`goods.json: ${out.length} goods and items (${out.filter((g) => g.id.startsWith("good.")).length} good., ${out.filter((g) => g.id.startsWith("item.")).length} item.)`);
