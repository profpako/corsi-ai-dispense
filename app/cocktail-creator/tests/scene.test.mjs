import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Simulazione } from "../js/engine.js";
import { Scena } from "../js/scene.js";

const data = JSON.parse(readFileSync(new URL("../data/ricette.json", import.meta.url), "utf8"));

// Basta il sottoinsieme SVG usato dalla scena per controllare gli attributi prodotti.
class NodoSvg {
  constructor(tag) {
    this.tag = tag;
    this.attrs = {};
    this.children = [];
    this.classList = { toggle() {} };
    this.style = {};
  }

  appendChild(nodo) {
    nodo.parent = this;
    this.children.push(nodo);
  }
  remove() { this.parent.children = this.parent.children.filter((n) => n !== this); }
  animate(frames) {
    this.frames = frames;
    return { finished: Promise.resolve() };
  }
  setAttribute(nome, valore) { this.attrs[nome] = String(valore); }
  set textContent(_) { this.children = []; }
}

globalThis.document = { createElementNS: (_, tag) => new NodoSvg(tag) };

function preparaRicetta(id, passi) {
  const ricetta = data.ricette.find((r) => r.id === id);
  const sim = new Simulazione(ricetta, data, "demo");
  const scena = new Scena(new NodoSvg("svg"), data);
  scena.setMotion(true);
  scena.setRicetta(ricetta, sim);
  for (let i = 0; i < passi; i++) sim.applicaPasso(i);
  scena.render(sim);
  return scena;
}

function trapezio(path) {
  const [a, topY, b, , c, botY, d] = path.attrs.d.match(/-?[\d.]+/g).map(Number);
  return {
    topY, botY,
    larghezza(y) { return b - a + ((c - d) - (b - a)) * (y - topY) / (botY - topY); }
  };
}

test("il liquido del Dry Martini riempie il fondo e segue le pareti della coppa", () => {
  const { bicchiere: coppa } = preparaRicetta("dry-martini", 5).gruppi;
  const esterno = trapezio(coppa.contenuto.children.find((n) => n.tag === "path"));
  const interno = trapezio(coppa.contenuto.children.find((n) => n.tag === "clipPath").children[0]);
  assert.ok(interno.larghezza(interno.topY) < esterno.larghezza(interno.topY));
  assert.ok(interno.larghezza(interno.botY) < esterno.larghezza(interno.botY));
  assert.ok(interno.larghezza(interno.botY) < interno.larghezza(interno.topY) / 3);
  const primoStrato = coppa.liquidi.children[0].attrs;
  assert.equal(Number(primoStrato.y) + Number(primoStrato.height), interno.botY);
});

test("il ghiaccio usa il ritaglio dei liquidi nella coppa e nel mixing glass", () => {
  const { bicchiere, mixing } = preparaRicetta("dry-martini", 3).gruppi;
  assert.equal(mixing.ghiaccio.children.length, 4);
  for (const vaso of [bicchiere, mixing]) {
    assert.equal(vaso.ghiaccio.attrs["clip-path"], vaso.liquidi.attrs["clip-path"]);
    assert.match(vaso.ghiaccio.attrs["clip-path"], /^url\(#clip-/);
  }
});

test("i cubetti in caduta entrano nell'imboccatura del mixing glass", async () => {
  const scena = preparaRicetta("dry-martini", 3);
  scena.setMotion(false);
  const step = scena.ricetta.passi[2];
  const animazione = scena.animaPasso(step, scena.sim);
  const [effetto] = scena.layerOverlay.children;
  const caduta = Number(effetto.frames.at(-1).transform.match(/\d+/)[0]);
  const { x: centro } = scena.posVaso(step.dove);
  const clip = scena.gruppi[step.dove].contenuto.children.find((n) => n.tag === "clipPath");
  const interno = trapezio(clip.children[0]);
  assert.equal(effetto.children.length, 4);
  for (const { attrs } of effetto.children) {
    const fondo = Number(attrs.y) + caduta + Number(attrs.height) + 0.5;
    const bordo = Math.abs(Number(attrs.x) + Number(attrs.width) / 2 - centro) + Number(attrs.width) / 2 + 0.5;
    assert.ok(fondo > interno.topY && fondo < interno.botY);
    assert.ok(bordo <= interno.larghezza(fondo) / 2);
  }
  await animazione;
});
