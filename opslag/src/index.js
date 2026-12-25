// Opslag voor Aan tafel!. Eén rij per profiel: een onherkenbaar nummer en een pakketje dat de app zelf versleutelde.
// Wie hier binnenkijkt, ziet geen namen en geen resultaten: de sleutel ontstaat op het toestel uit naam en code.
//
// GET    /p/<id>             -> 200 pakket, kop "Versie"
// PUT    /p/<id>  kop Basis  -> 200, of 409 als iemand anders intussen bewaarde (met het nieuwste pakket en zijn versie)
// DELETE /p/<id>             -> 204
// Kop "Sleutel" bewijst dat je het profiel mag lezen en schrijven. De opslag bewaart er alleen een controlegetal van.

const MAX_PAKKET = 400_000;
const MAX_PROFIELEN = 60;
const HEX = /^[0-9a-f]{64}$/;

const antwoord = (status, inhoud = null, versie = 0) =>
  new Response(inhoud, { status, headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", Versie: String(versie) } });

async function controle(tekst) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(tekst));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

let klaar = false;
async function tabel(db) {
  if (klaar) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS profiel (id TEXT PRIMARY KEY, controle TEXT NOT NULL, versie INTEGER NOT NULL, pakket BLOB NOT NULL, tijd INTEGER NOT NULL)").run();
  klaar = true;
}

export default {
  async fetch(vraag, env) {
    const pad = new URL(vraag.url).pathname;
    if (pad === "/") return new Response("Aan tafel! De opslag werkt.");
    const id = pad.startsWith("/p/") ? pad.slice(3) : "";
    const sleutel = vraag.headers.get("Sleutel") ?? "";
    if (!HEX.test(id) || !HEX.test(sleutel)) return antwoord(404);
    await tabel(env.DB);
    const rij = await env.DB.prepare("SELECT controle, versie, pakket FROM profiel WHERE id = ?").bind(id).first();
    const c = await controle(sleutel);
    if (rij && rij.controle !== c) return antwoord(404);      // niet te onderscheiden van een profiel dat niet bestaat

    if (vraag.method === "GET") return rij ? antwoord(200, new Uint8Array(rij.pakket), rij.versie) : antwoord(404);

    if (vraag.method === "DELETE") {
      await env.DB.prepare("DELETE FROM profiel WHERE id = ? AND controle = ?").bind(id, c).run();
      return antwoord(204);
    }

    if (vraag.method === "PUT") {
      if (Number(vraag.headers.get("Content-Length") ?? 0) > MAX_PAKKET) return antwoord(413);
      const pakket = await vraag.arrayBuffer();
      if (pakket.byteLength === 0 || pakket.byteLength > MAX_PAKKET) return antwoord(413);
      const basis = Number(vraag.headers.get("Basis"));
      if (!Number.isSafeInteger(basis) || basis < 0) return antwoord(400);
      const nu = Date.now();
      let r;
      if (basis === 0) {
        r = await env.DB.prepare("INSERT INTO profiel (id, controle, versie, pakket, tijd) SELECT ?1, ?2, 1, ?3, ?4 WHERE (SELECT COUNT(*) FROM profiel) < ?5 ON CONFLICT (id) DO NOTHING")
          .bind(id, c, pakket, nu, MAX_PROFIELEN).run();
      } else {
        r = await env.DB.prepare("UPDATE profiel SET pakket = ?1, versie = versie + 1, tijd = ?2 WHERE id = ?3 AND controle = ?4 AND versie = ?5")
          .bind(pakket, nu, id, c, basis).run();
      }
      if (r.meta.changes === 1) return antwoord(200, null, basis + 1);
      const nieuw = await env.DB.prepare("SELECT versie, pakket FROM profiel WHERE id = ? AND controle = ?").bind(id, c).first();
      return nieuw ? antwoord(409, new Uint8Array(nieuw.pakket), nieuw.versie) : antwoord(basis === 0 ? 507 : 404);
    }
    return antwoord(405);
  },
};
