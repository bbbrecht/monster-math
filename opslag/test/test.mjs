// Start eerst `npx wrangler dev --port 8787`. Gebruik: node test/test.mjs [adres]
import assert from "node:assert/strict";
const A = process.argv[2] ?? "http://127.0.0.1:8787";
const hex = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
const id = hex(), s = hex(), url = `${A}/p/${id}`;
const doe = (method, extra = {}, body, sleutel = s, u = url) => fetch(u, { method, body, headers: { Sleutel: sleutel, ...extra } });
const gelijk = async (r, status, versie, tekst) => {
  assert.equal(r.status, status); if (versie !== undefined) assert.equal(r.headers.get("Versie"), String(versie));
  const t = await r.text(); if (tekst !== undefined) assert.equal(t, tekst);
};
await gelijk(await fetch(A + "/"), 200);
await gelijk(await doe("GET"), 404);
await gelijk(await doe("PUT", { Basis: "0" }, "een"), 200, 1);
await gelijk(await doe("GET"), 200, 1, "een");
await gelijk(await doe("PUT", { Basis: "1" }, "twee"), 200, 2);
await gelijk(await doe("PUT", { Basis: "1" }, "oud"), 409, 2, "twee");
await gelijk(await doe("PUT", { Basis: "0" }, "oud"), 409, 2, "twee");
await gelijk(await doe("GET", {}, undefined, hex()), 404);               // verkeerde sleutel
await gelijk(await doe("PUT", { Basis: "2" }, "x", hex()), 404);
await gelijk(await doe("PUT", { Basis: "0" }, "x", hex()), 404);
await gelijk(await doe("DELETE", {}, undefined, hex()), 404);
await gelijk(await doe("GET"), 200, 2, "twee");
await gelijk(await doe("PUT", { Basis: "2" }, new Uint8Array(400_001)), 413);
await gelijk(await doe("PUT", { Basis: "2" }, ""), 413);
await gelijk(await doe("PUT", { Basis: "x" }, "x"), 400);
await gelijk(await doe("PUT", { Basis: "2" }, new Uint8Array(399_000)), 200, 3);
await gelijk(await doe("GET", {}, undefined, s, `${A}/p/../../x`), 404);
await gelijk(await doe("GET", {}, undefined, "kort"), 404);
const race = await Promise.all([1, 2, 3, 4].map((x) => doe("PUT", { Basis: "3" }, "r" + x)));   // hooguit één wint
assert.equal(race.filter((r) => r.status === 200).length, 1);
await gelijk(await doe("DELETE"), 204);
await gelijk(await doe("GET"), 404);
console.log("OPSLAG OK");
