#!/usr/bin/env node
/*
 * Aggiorna la copia locale dei dati sul controllo del territorio in Ucraina usata dal Creatore mappe
 * (sezione "Aggiungi mappe esterne" > "Guerra in Ucraina" > "Linea del fronte").
 *
 * Fonte: Wikipedia in inglese, moduli "Russo-Ukrainian war overview map" e
 * "Russo-Ukrainian war detailed map" (testo e dati CC BY-SA 4.0, autori: contributori di Wikipedia).
 * Lo script ne estrae solo le località con il loro stato (controllo ucraino, russo o conteso):
 * la linea del fronte viene poi ricavata nel browser.
 *
 * Uso:  node scripts/update-front-snapshot.mjs [--date AAAA-MM-GG] [--from cartella-con-overview.lua-e-detailed.lua]
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/atlante/ucraina/fronte-wikipedia.json");
const MODS = { overview: "Module:Russo-Ukrainian war overview map", detailed: "Module:Russo-Ukrainian war detailed map" };
const UA = "catalogo-mappe-front-snapshot/1.0";

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };

/* stesso algoritmo di parseFrontLua() in public/atlante/editor.html */
export function parseFrontLua(texts) {
  const pts = new Map(), byName = new Map();
  const st = m => m === "rus" ? 1 : m === "ukr" ? 0 : (m === "con" || m === "shr" || /^[ru](NN|NE|EE|SE|SS|SW|WW|NW)$/.test(m)) ? 2 : -1;
  const nameOf = l => { if (!l) return ""; const m = /\[\[([^\]]+)\]\]/.exec(l); const s = m ? m[1] : l; return s.split("|").pop().trim(); };
  for (const txt of texts) {
    for (const line of txt.split("\n")) {
      if (!/\blat\s*=/.test(line) || !/\bmark\s*=\s*mk\./.test(line)) continue;
      const lat = /\blat\s*=\s*"?(-?[\d.]+)/.exec(line), lon = /\blong\s*=\s*"?(-?[\d.]+)/.exec(line), mk = /\bmark\s*=\s*mk\.(\w+)/.exec(line);
      if (!lat || !lon || !mk) continue;
      const s = st(mk[1]); if (s < 0) continue;
      const lab = /\blabel\s*=\s*"([^"]*)"/.exec(line);
      const p = [Math.round(+lon[1] * 1000) / 1000, Math.round(+lat[1] * 1000) / 1000, s];
      const key = p[0] + "," + p[1]; pts.set(key, p);
      const n = nameOf(lab && lab[1]); if (n) byName.set(n, key);
    }
    /* correzioni del tipo  mm["Nome"].mark = mk.rus */
    for (const m of txt.matchAll(/mm\["([^"]+)"\]\.mark\s*=\s*mk\.(\w+)/g)) {
      const key = byName.get(m[1]), s = st(m[2]); if (key && s >= 0) pts.get(key)[2] = s;
    }
  }
  return [...pts.values()];
}

async function load(name) {
  const dir = opt("--from");
  if (dir) return readFile(join(dir, name + ".lua"), "utf8");
  const url = "https://en.wikipedia.org/w/index.php?action=raw&title=" + encodeURIComponent(MODS[name]);
  const r = await fetch(url, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(name + ": HTTP " + r.status);
  return r.text();
}

const texts = [await load("overview"), await load("detailed")];
const pts = parseFrontLua(texts);
const count = [0, 0, 0]; pts.forEach(p => count[p[2]]++);
if (pts.length < 300 || count[1] < 50 || count[0] < 50) throw new Error("Dati inattesi: " + JSON.stringify(count));
const date = opt("--date") || new Date().toISOString().slice(0, 10);
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({
  source: "Wikipedia (en), Module:Russo-Ukrainian war detailed map, CC BY-SA 4.0",
  updated: date,
  legend: "s: 0 = controllo ucraino, 1 = controllo russo, 2 = conteso",
  pts
}) + "\n");
console.log(`Scritte ${pts.length} località (ucraine ${count[0]}, russe ${count[1]}, contese ${count[2]}) in ${OUT}`);
