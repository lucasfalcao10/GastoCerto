// Saves the Descobrir suggestions (OpenStreetMap, via Overpass) into
// public/overpass-prudente.json, so the published app loads them from its own
// site instead of waiting on a busy Overpass server. Never fails the build:
// if no server answers, the app simply asks Overpass live.
import { readFile, writeFile } from "node:fs/promises";

const SERVERS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const { query } = JSON.parse(await readFile(new URL("../lib/overpass-query.json", import.meta.url), "utf8"));
const out = new URL("../public/overpass-prudente.json", import.meta.url);

for (const server of SERVERS) {
  try {
    const response = await fetch(server, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "NossosRoles/1.0 (app pessoal, build)" },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(90000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const json = await response.json();
    if (!json.elements?.length) throw new Error("empty");
    // Keep only what the app reads, to make the file small.
    const elements = json.elements.map(({ type, id, lat, lon, center, tags }) => ({ type, id, lat, lon, center, tags }));
    await writeFile(out, JSON.stringify({ savedAt: new Date().toISOString(), elements }));
    console.log(`Descobrir: ${elements.length} lugares salvos de ${server}`);
    process.exit(0);
  } catch (error) {
    console.warn(`Descobrir: ${server} falhou (${error.message})`);
  }
}
console.warn("Descobrir: nenhum servidor respondeu; o app vai buscar ao vivo.");
