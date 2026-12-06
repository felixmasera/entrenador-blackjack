#!/usr/bin/env node
/* Pruebas de zapato, conteo Hi-Lo, conteo real y estrategia basica.
   Se corre con: node probar-logica.js */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

function cargarLogica() {
  const dir = __dirname;
  const modulo = path.join(dir, "_logica.js");
  if (fs.existsSync(modulo)) return require(modulo);
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!m) throw new Error("No hay script en index.html");
  const contexto = { module: { exports: {} }, exports: {}, console: console };
  contexto.module.exports = contexto.exports;
  vm.runInNewContext(m[1], contexto, { filename: "index.html" });
  return contexto.module.exports;
}

const L = cargarLogica();
let fallos = 0;
let ok = 0;

function carta(valor) {
  return { valor: valor, palo: "picas", simbolo: "♠", color: "negro" };
}
function mano(a, b) { return [carta(a), carta(b)]; }
function crupier(v) { return carta(v); }

function assertEq(nombre, obtenido, esperado) {
  const a = JSON.stringify(obtenido);
  const b = JSON.stringify(esperado);
  if (a === b) {
    ok += 1;
    return;
  }
  fallos += 1;
  console.error("FALLO:", nombre, "esperado", esperado, "obtuvo", obtenido);
}

const reglasS17 = {
  mazos: 8,
  crupierPideBlando17: false,
  doblarDespuesDeDividir: true,
  rendirse: false
};
const reglasS17Rend = Object.assign({}, reglasS17, { rendirse: true });
const reglasH17Rend = Object.assign({}, reglasS17, { crupierPideBlando17: true, rendirse: true });
const reglasH17 = Object.assign({}, reglasS17, { crupierPideBlando17: true });
const reglasSinDas = Object.assign({}, reglasS17, { doblarDespuesDeDividir: false });
const ctxFull = { puedeDoblar: true, puedeDividir: true, puedeRendirse: true };
const ctxNoRend = { puedeDoblar: true, puedeDividir: true, puedeRendirse: false };
const ctxSinDoblar = { puedeDoblar: false, puedeDividir: false, puedeRendirse: false };
const ctxPar = { puedeDoblar: true, puedeDividir: true, puedeRendirse: false };
const ctxDura = { puedeDoblar: true, puedeDividir: false, puedeRendirse: false };

/* --- Zapato --- */
const zapato8 = L.crearZapato(8);
assertEq("8 mazos = 416 cartas", zapato8.length, 416);
const porValor = {};
const porPalo = {};
zapato8.forEach(function (c) {
  porValor[c.valor] = (porValor[c.valor] || 0) + 1;
  porPalo[c.palo] = (porPalo[c.palo] || 0) + 1;
});
assertEq("32 ases en 8 mazos", porValor.A, 32);
assertEq("32 doses", porValor["2"], 32);
assertEq("128 dieces de valor (10+J+Q+K)", (porValor["10"] + porValor.J + porValor.Q + porValor.K), 128);
assertEq("104 de cada palo", porPalo.picas, 104);

const zapato1 = L.crearZapato(1);
assertEq("1 mazo = 52", zapato1.length, 52);
assertEq("Hi-Lo de un mazo completo es 0", zapato1.reduce(function (s, c) { return s + L.valorHiLo(c); }, 0), 0);
assertEq("Hi-Lo de 8 mazos es 0", zapato8.reduce(function (s, c) { return s + L.valorHiLo(c); }, 0), 0);

/* --- Conteo Hi-Lo --- */
["2","3","4","5","6"].forEach(function (v) { assertEq("Hi-Lo "+v, L.valorHiLo(carta(v)), 1); });
["7","8","9"].forEach(function (v) { assertEq("Hi-Lo "+v, L.valorHiLo(carta(v)), 0); });
["10","J","Q","K","A"].forEach(function (v) { assertEq("Hi-Lo "+v, L.valorHiLo(carta(v)), -1); });

const corrida = ["2","3","4","5","6","7","8","9","10","A"].map(carta);
const corriente = corrida.reduce(function (s, c) { return s + L.valorHiLo(c); }, 0);
assertEq("corrida 2-A corriente", corriente, 3); /* +5 + 0 + -2 = 3 */

/* --- Conteo real --- */
assertEq("TC 8 / 4 mazos", L.conteoReal(8, 4 * 52), 2);
assertEq("TC 7 / 4 mazos", Number(L.conteoReal(7, 4 * 52).toFixed(2)), 1.75);
assertEq("TC -6 / 2 mazos", L.conteoReal(-6, 2 * 52), -3);
assertEq("redondeo 1.75 -> 2", L.conteoRealEntero(1.75), 2);
assertEq("redondeo 1.4 -> 1", L.conteoRealEntero(1.4), 1);
assertEq("redondeo -1.75 -> -2", L.conteoRealEntero(-1.75), -2);
assertEq("redondeo 0.5 se aleja de 0", L.conteoRealEntero(0.5), 1);
assertEq("redondeo -0.5 se aleja de 0", L.conteoRealEntero(-0.5), -1);

/* --- Valor de mano --- */
assertEq("blackjack A+10", L.esBlackjack(mano("A","10")), true);
assertEq("A+A no es blackjack de 21 como BJ? total", L.valorMano(mano("A","A")).total, 12);
assertEq("A+A blanda", L.valorMano(mano("A","A")).blanda, true);
assertEq("A+6+5 duro 12", L.valorMano([carta("A"), carta("6"), carta("5")]).total, 12);
assertEq("A+6+5 no blanda", L.valorMano([carta("A"), carta("6"), carta("5")]).blanda, false);
assertEq("par de 10s", L.esPar(mano("10","K")), true);
assertEq("no par 10+9", L.esPar(mano("10","9")), false);

function jb(cartas, up, reglas, ctx) {
  return L.jugadaBasica(cartas, crupier(up), reglas, ctx);
}

/* --- Estrategia S17 DAS, sin rendicion (Wizard of Odds) --- */
assertEq("16 vs 10 pedir", jb(mano("10","6"), "10", reglasS17, ctxDura), "pedir");
assertEq("16 vs 6 plantar", jb(mano("10","6"), "6", reglasS17, ctxDura), "plantarse");
assertEq("12 vs 2 pedir", jb(mano("8","4"), "2", reglasS17, ctxDura), "pedir");
assertEq("12 vs 3 pedir", jb(mano("8","4"), "3", reglasS17, ctxDura), "pedir");
assertEq("12 vs 4 plantar", jb(mano("8","4"), "4", reglasS17, ctxDura), "plantarse");
assertEq("13 vs 2 plantar", jb(mano("10","3"), "2", reglasS17, ctxDura), "plantarse");
assertEq("11 vs A pedir S17", jb(mano("6","5"), "A", reglasS17, ctxDura), "pedir");
assertEq("11 vs 10 doblar S17", jb(mano("6","5"), "10", reglasS17, ctxDura), "doblar");
assertEq("10 vs 9 doblar", jb(mano("6","4"), "9", reglasS17, ctxDura), "doblar");
assertEq("10 vs 10 pedir", jb(mano("6","4"), "10", reglasS17, ctxDura), "pedir");
assertEq("9 vs 2 pedir", jb(mano("6","3"), "2", reglasS17, ctxDura), "pedir");
assertEq("9 vs 3 doblar", jb(mano("6","3"), "3", reglasS17, ctxDura), "doblar");
assertEq("8 vs 5 pedir", jb(mano("5","3"), "5", reglasS17, ctxDura), "pedir");
assertEq("17 vs A plantar S17", jb(mano("10","7"), "A", reglasS17, ctxDura), "plantarse");

assertEq("A,7 vs 2 plantar S17", jb(mano("A","7"), "2", reglasS17, ctxDura), "plantarse");
assertEq("A,7 vs 3 doblar S17", jb(mano("A","7"), "3", reglasS17, ctxDura), "doblar");
assertEq("A,7 vs 8 plantar", jb(mano("A","7"), "8", reglasS17, ctxDura), "plantarse");
assertEq("A,7 vs 9 pedir", jb(mano("A","7"), "9", reglasS17, ctxDura), "pedir");
assertEq("A,8 vs 6 plantar S17", jb(mano("A","8"), "6", reglasS17, ctxDura), "plantarse");
assertEq("A,6 vs 3 doblar", jb(mano("A","6"), "3", reglasS17, ctxDura), "doblar");
assertEq("A,6 vs 2 pedir", jb(mano("A","6"), "2", reglasS17, ctxDura), "pedir");
assertEq("A,4 vs 4 doblar", jb(mano("A","4"), "4", reglasS17, ctxDura), "doblar");
assertEq("A,2 vs 5 doblar", jb(mano("A","2"), "5", reglasS17, ctxDura), "doblar");
assertEq("A,2 vs 4 pedir", jb(mano("A","2"), "4", reglasS17, ctxDura), "pedir");
assertEq("A,9 siempre plantar vs 6", jb(mano("A","9"), "6", reglasS17, ctxDura), "plantarse");

assertEq("8,8 vs A dividir S17", jb(mano("8","8"), "A", reglasS17, ctxPar), "dividir");
assertEq("A,A vs 10 dividir", jb(mano("A","A"), "10", reglasS17, ctxPar), "dividir");
assertEq("9,9 vs 7 plantar", jb(mano("9","9"), "7", reglasS17, ctxPar), "plantarse");
assertEq("9,9 vs 8 dividir", jb(mano("9","9"), "8", reglasS17, ctxPar), "dividir");
assertEq("9,9 vs 10 plantar", jb(mano("9","9"), "10", reglasS17, ctxPar), "plantarse");
assertEq("5,5 vs 6 doblar no dividir", jb(mano("5","5"), "6", reglasS17, ctxPar), "doblar");
assertEq("10,10 vs 6 plantar", jb(mano("10","K"), "6", reglasS17, ctxPar), "plantarse");
assertEq("4,4 vs 5 dividir DAS", jb(mano("4","4"), "5", reglasS17, ctxPar), "dividir");
assertEq("2,2 vs 2 dividir DAS", jb(mano("2","2"), "2", reglasS17, ctxPar), "dividir");
assertEq("6,6 vs 2 dividir DAS", jb(mano("6","6"), "2", reglasS17, ctxPar), "dividir");
assertEq("7,7 vs 7 dividir", jb(mano("7","7"), "7", reglasS17, ctxPar), "dividir");
assertEq("7,7 vs 8 pedir", jb(mano("7","7"), "8", reglasS17, ctxPar), "pedir");

/* --- Sin DAS --- */
assertEq("2,2 vs 2 pedir sin DAS", jb(mano("2","2"), "2", reglasSinDas, ctxPar), "pedir");
assertEq("2,2 vs 4 dividir sin DAS", jb(mano("2","2"), "4", reglasSinDas, ctxPar), "dividir");
assertEq("4,4 vs 5 pedir sin DAS", jb(mano("4","4"), "5", reglasSinDas, ctxPar), "pedir");
assertEq("6,6 vs 2 pedir sin DAS", jb(mano("6","6"), "2", reglasSinDas, ctxPar), "pedir");
assertEq("6,6 vs 3 dividir sin DAS", jb(mano("6","6"), "3", reglasSinDas, ctxPar), "dividir");

/* --- Rendicion S17 --- */
assertEq("16 vs 9 rendirse S17", jb(mano("10","6"), "9", reglasS17Rend, ctxFull), "rendirse");
assertEq("16 vs 10 rendirse S17", jb(mano("10","6"), "10", reglasS17Rend, ctxFull), "rendirse");
assertEq("16 vs A rendirse S17", jb(mano("10","6"), "A", reglasS17Rend, ctxFull), "rendirse");
assertEq("15 vs 10 rendirse S17", jb(mano("10","5"), "10", reglasS17Rend, ctxFull), "rendirse");
assertEq("15 vs A pedir S17", jb(mano("10","5"), "A", reglasS17Rend, ctxFull), "pedir");
assertEq("8,8 vs 10 dividir no rendirse S17", jb(mano("8","8"), "10", reglasS17Rend, ctxFull), "dividir");
assertEq("17 vs A plantar S17 con rendicion", jb(mano("10","7"), "A", reglasS17Rend, ctxFull), "plantarse");

/* --- H17 --- */
assertEq("11 vs A doblar H17", jb(mano("6","5"), "A", reglasH17, ctxDura), "doblar");
assertEq("A,7 vs 2 doblar H17", jb(mano("A","7"), "2", reglasH17, ctxDura), "doblar");
assertEq("A,8 vs 6 doblar H17", jb(mano("A","8"), "6", reglasH17, ctxDura), "doblar");
assertEq("15 vs A rendirse H17", jb(mano("10","5"), "A", reglasH17Rend, ctxFull), "rendirse");
assertEq("17 vs A rendirse H17", jb(mano("10","7"), "A", reglasH17Rend, ctxFull), "rendirse");
assertEq("8,8 vs A rendirse H17", jb(mano("8","8"), "A", reglasH17Rend, ctxFull), "rendirse");
assertEq("8,8 vs A dividir H17 sin rendicion", jb(mano("8","8"), "A", reglasH17, ctxPar), "dividir");
assertEq("15 vs A pedir H17 sin rendicion", jb(mano("10","5"), "A", reglasH17, ctxDura), "pedir");
assertEq("17 vs A plantar H17 sin rendicion", jb(mano("10","7"), "A", reglasH17, ctxDura), "plantarse");

/* Fallbacks */
assertEq("11 vs 6 3 cartas pedir", L.jugadaBasica([carta("4"),carta("4"),carta("3")], crupier("6"), reglasS17, ctxSinDoblar), "pedir");
assertEq("A7 vs 6 sin doblar plantar", L.jugadaBasica([carta("A"),carta("3"),carta("4")], crupier("6"), reglasS17, ctxSinDoblar), "plantarse");
assertEq("A6 vs 6 sin doblar pedir", L.jugadaBasica([carta("A"),carta("2"),carta("4")], crupier("6"), reglasS17, ctxSinDoblar), "pedir");

/* --- Illustrious 18 --- */
function desv(cartas, up, ctx, tc) {
  return L.jugadaConDesviaciones(cartas, crupier(up), reglasS17, ctx, tc);
}
assertEq("16v10 TC 0 plantar", desv(mano("10","6"), "10", ctxDura, 0).accion, "plantarse");
assertEq("16v10 TC -1 pedir", desv(mano("10","6"), "10", ctxDura, -1).accion, "pedir");
assertEq("15v10 TC 4 plantar", desv(mano("10","5"), "10", ctxDura, 4).accion, "plantarse");
assertEq("15v10 TC 3 pedir", desv(mano("10","5"), "10", ctxDura, 3).accion, "pedir");
assertEq("12v3 TC 2 plantar", desv(mano("8","4"), "3", ctxDura, 2).accion, "plantarse");
assertEq("12v2 TC 3 plantar", desv(mano("8","4"), "2", ctxDura, 3).accion, "plantarse");
assertEq("13v2 TC -1 plantar", desv(mano("10","3"), "2", ctxDura, -1).accion, "plantarse");
assertEq("13v2 TC -2 pedir", desv(mano("10","3"), "2", ctxDura, -2).accion, "pedir");
assertEq("12v5 TC -2 plantar", desv(mano("8","4"), "5", ctxDura, -2).accion, "plantarse");
assertEq("12v5 TC -3 pedir", desv(mano("8","4"), "5", ctxDura, -3).accion, "pedir");
assertEq("10,10 vs 5 TC 5 dividir", desv(mano("10","K"), "5", ctxPar, 5).accion, "dividir");
assertEq("10,10 vs 5 TC 4 plantar", desv(mano("10","K"), "5", ctxPar, 4).accion, "plantarse");
assertEq("10 vs 10 TC 4 doblar", desv(mano("6","4"), "10", ctxDura, 4).accion, "doblar");
assertEq("11 vs A TC 1 doblar", desv(mano("6","5"), "A", ctxDura, 1).accion, "doblar");
assertEq("9 vs 2 TC 1 doblar", desv(mano("6","3"), "2", ctxDura, 1).accion, "doblar");
assertEq("9 vs 7 TC 3 doblar", desv(mano("6","3"), "7", ctxDura, 3).accion, "doblar");
assertEq("16 vs 9 TC 5 plantar", desv(mano("10","6"), "9", ctxDura, 5).accion, "plantarse");
assertEq("I18 no pisa rendicion 16 vs 10", L.jugadaConDesviaciones(mano("10","6"), crupier("10"), reglasS17Rend, ctxFull, 0).accion, "rendirse");

/* Spread y pagos */
assertEq("spread TC 1", L.unidadesRecomendadas(1, L.SPREAD_POR_DEFECTO), 1);
assertEq("spread TC 2", L.unidadesRecomendadas(2, L.SPREAD_POR_DEFECTO), 2);
assertEq("spread TC 3", L.unidadesRecomendadas(3, L.SPREAD_POR_DEFECTO), 4);
assertEq("spread TC 4", L.unidadesRecomendadas(4, L.SPREAD_POR_DEFECTO), 6);
assertEq("spread TC 0", L.unidadesRecomendadas(0, L.SPREAD_POR_DEFECTO), 1);
assertEq("BJ paga 3:2", L.pagarMano(21, 20, { apuesta: 10, blackjackJugador: true, blackjackCrupier: false }), 15);
assertEq("empate BJ", L.pagarMano(21, 21, { apuesta: 10, blackjackJugador: true, blackjackCrupier: true }), 0);
assertEq("rendirse pierde mitad", L.pagarMano(16, 20, { apuesta: 10, rendida: true }), -5);
assertEq("crupier se pasa", L.pagarMano(18, 22, { apuesta: 10 }), 10);
assertEq("jugador se pasa", L.pagarMano(22, 18, { apuesta: 10 }), -10);

console.log("Listas: " + ok + " pruebas ok, " + fallos + " fallos.");
process.exit(fallos ? 1 : 0);
