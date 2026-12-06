const CLAVE_STORAGE = "entrenadorBlackjack.v1";
const EN_NAVEGADOR = typeof document !== "undefined";

const VALORES = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const PALOS = [
  { id: "picas", simbolo: "♠", color: "negro" },
  { id: "corazones", simbolo: "♥", color: "rojo" },
  { id: "treboles", simbolo: "♣", color: "negro" },
  { id: "diamantes", simbolo: "♦", color: "rojo" }
];

const SPREAD_POR_DEFECTO = { tc1: 1, tc2: 2, tc3: 4, tc4: 6 };

const REGLAS_POR_DEFECTO = {
  mazos: 8,
  crupierPideBlando17: false,
  doblarDespuesDeDividir: true,
  penetracion: 0.5,
  rendirse: false,
  unidad: 10,
  bancaInicial: 1000,
  pistasIllustrious: true,
  mostrarApuestaSugerida: true,
  spread: { tc1: 1, tc2: 2, tc3: 4, tc4: 6 }
};

/* Illustrious 18 (Hi-Lo, zapato de varios mazos).
   Si el conteo real es mayor o igual al indice: se hace la desviacion.
   Seguro: tomar si TC >= 3. */
const ILLUSTRIOUS_18 = [
  { id: "seguro", descripcion: "Seguro", indice: 3, tipo: "seguro" },
  { id: "16v10", descripcion: "16 vs 10", total: 16, crupier: 10, indice: 0, accion: "plantarse", tipo: "dura" },
  { id: "15v10", descripcion: "15 vs 10", total: 15, crupier: 10, indice: 4, accion: "plantarse", tipo: "dura" },
  { id: "ttv5", descripcion: "10-10 vs 5", par: 10, crupier: 5, indice: 5, accion: "dividir", tipo: "par" },
  { id: "ttv6", descripcion: "10-10 vs 6", par: 10, crupier: 6, indice: 4, accion: "dividir", tipo: "par" },
  { id: "10v10", descripcion: "10 vs 10", total: 10, crupier: 10, indice: 4, accion: "doblar", tipo: "dura" },
  { id: "12v3", descripcion: "12 vs 3", total: 12, crupier: 3, indice: 2, accion: "plantarse", tipo: "dura" },
  { id: "12v2", descripcion: "12 vs 2", total: 12, crupier: 2, indice: 3, accion: "plantarse", tipo: "dura" },
  { id: "11vA", descripcion: "11 vs A", total: 11, crupier: 11, indice: 1, accion: "doblar", tipo: "dura" },
  { id: "9v2", descripcion: "9 vs 2", total: 9, crupier: 2, indice: 1, accion: "doblar", tipo: "dura" },
  { id: "10vA", descripcion: "10 vs A", total: 10, crupier: 11, indice: 4, accion: "doblar", tipo: "dura" },
  { id: "9v7", descripcion: "9 vs 7", total: 9, crupier: 7, indice: 3, accion: "doblar", tipo: "dura" },
  { id: "16v9", descripcion: "16 vs 9", total: 16, crupier: 9, indice: 5, accion: "plantarse", tipo: "dura" },
  { id: "13v2", descripcion: "13 vs 2", total: 13, crupier: 2, indice: -1, accion: "plantarse", tipo: "dura" },
  { id: "12v4", descripcion: "12 vs 4", total: 12, crupier: 4, indice: 0, accion: "plantarse", tipo: "dura" },
  { id: "12v5", descripcion: "12 vs 5", total: 12, crupier: 5, indice: -2, accion: "plantarse", tipo: "dura" },
  { id: "12v6", descripcion: "12 vs 6", total: 12, crupier: 6, indice: -1, accion: "plantarse", tipo: "dura" },
  { id: "13v3", descripcion: "13 vs 3", total: 13, crupier: 3, indice: -2, accion: "plantarse", tipo: "dura" }
];

function valorPuntos(valor) {
  if (valor === "A") return 11;
  if (valor === "J" || valor === "Q" || valor === "K" || valor === "10") return 10;
  return Number(valor);
}

function valorHiLo(carta) {
  const n = valorPuntos(carta.valor);
  if (carta.valor === "A" || n === 10) return -1;
  if (n >= 2 && n <= 6) return 1;
  return 0;
}

function textoHiLo(n) {
  if (n > 0) return "+" + n;
  return String(n);
}

function barajar(cartas) {
  const mazo = cartas.slice();
  for (let i = mazo.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = mazo[i];
    mazo[i] = mazo[j];
    mazo[j] = tmp;
  }
  return mazo;
}

function crearZapato(cantidadMazos) {
  const cartas = [];
  let id = 0;
  for (let m = 0; m < cantidadMazos; m++) {
    for (const palo of PALOS) {
      for (const valor of VALORES) {
        cartas.push({
          id: id++,
          valor,
          palo: palo.id,
          simbolo: palo.simbolo,
          color: palo.color,
          mazo: m
        });
      }
    }
  }
  return barajar(cartas);
}

function mazosRestantes(cartasRestantes) {
  return Math.max(cartasRestantes / 52, 0.25);
}

function conteoReal(conteoCorriente, cartasRestantes) {
  return conteoCorriente / mazosRestantes(cartasRestantes);
}

/* Para apuestas y desviaciones: entero mas cercano (0.5 se aleja de cero). */
function conteoRealEntero(tc) {
  if (tc >= 0) return Math.round(tc);
  return -Math.round(-tc);
}

function valorMano(cartas) {
  let total = 0;
  let ases = 0;
  for (const carta of cartas) {
    if (carta.valor === "A") {
      ases += 1;
      total += 11;
    } else {
      total += valorPuntos(carta.valor);
    }
  }
  while (total > 21 && ases > 0) {
    total -= 10;
    ases -= 1;
  }
  return { total, blanda: ases > 0, asesComo11: ases };
}

function esBlackjack(cartas) {
  return cartas.length === 2 && valorMano(cartas).total === 21;
}

function esPar(cartas) {
  return cartas.length === 2 && valorPuntos(cartas[0].valor) === valorPuntos(cartas[1].valor);
}

function valorCrupier(carta) {
  return carta.valor === "A" ? 11 : valorPuntos(carta.valor);
}

function nombreAccion(accion) {
  return {
    pedir: "Pedir",
    plantarse: "Plantarse",
    doblar: "Doblar",
    dividir: "Dividir",
    rendirse: "Rendirse",
    seguro: "Tomar seguro"
  }[accion] || accion;
}

function aplicarFallback(accion, contexto) {
  if (accion === "doblar" && !contexto.puedeDoblar) return "pedir";
  if (accion === "doblar-o-plantar" && !contexto.puedeDoblar) return "plantarse";
  if (accion === "doblar-o-plantar") return "doblar";
  if (accion === "dividir" && !contexto.puedeDividir) return null;
  if (accion === "rendirse" && !contexto.puedeRendirse) return null;
  return accion;
}

/* Estrategia basica, 4-8 mazos. Primero rendirse, despues dividir, despues duras/blandas.
   Fuente: Wizard of Odds, 4-Deck to 8-Deck Blackjack Strategy. */
function jugadaBasica(cartasJugador, cartaCrupier, reglas, contexto) {
  const up = valorCrupier(cartaCrupier);
  const mano = valorMano(cartasJugador);
  const ctx = {
    puedeDoblar: contexto && contexto.puedeDoblar === true,
    puedeDividir: contexto && contexto.puedeDividir === true,
    puedeRendirse: contexto && contexto.puedeRendirse === true
  };
  const h17 = !!reglas.crupierPideBlando17;
  const das = reglas.doblarDespuesDeDividir !== false;

  if (ctx.puedeRendirse) {
    const parOchos = esPar(cartasJugador) && valorPuntos(cartasJugador[0].valor) === 8;
    if (mano.total === 16 && !mano.blanda && !parOchos && (up === 9 || up === 10 || up === 11)) {
      return "rendirse";
    }
    if (mano.total === 15 && !mano.blanda && up === 10) return "rendirse";
    if (h17) {
      if (mano.total === 15 && !mano.blanda && up === 11) return "rendirse";
      if (mano.total === 17 && !mano.blanda && up === 11) return "rendirse";
      if (parOchos && up === 11) return "rendirse";
    }
  }

  if (ctx.puedeDividir && esPar(cartasJugador)) {
    const par = valorPuntos(cartasJugador[0].valor);
    const esAs = cartasJugador[0].valor === "A";
    if (esAs || par === 8) return "dividir";
    if (par === 9 && up !== 7 && up !== 10 && up !== 11) return "dividir";
    if (par === 7 && up >= 2 && up <= 7) return "dividir";
    if (par === 6) {
      if (up >= 3 && up <= 6) return "dividir";
      if (up === 2 && das) return "dividir";
    }
    if (par === 2 || par === 3) {
      if (up >= 4 && up <= 7) return "dividir";
      if ((up === 2 || up === 3) && das) return "dividir";
    }
    if (par === 4 && das && (up === 5 || up === 6)) return "dividir";
    /* 5s y 10s nunca se dividen: siguen como total duro. */
  }

  if (mano.blanda) {
    const total = mano.total;
    if (total >= 20) return "plantarse";
    if (total === 19) {
      if (h17 && up === 6) return aplicarFallback("doblar-o-plantar", ctx);
      return "plantarse";
    }
    if (total === 18) {
      if (up >= 3 && up <= 6) return aplicarFallback("doblar-o-plantar", ctx);
      if (h17 && up === 2) return aplicarFallback("doblar-o-plantar", ctx);
      if (up === 2 || up === 7 || up === 8) return "plantarse";
      return "pedir";
    }
    if (total === 17) {
      if (up >= 3 && up <= 6) return aplicarFallback("doblar", ctx);
      return "pedir";
    }
    if (total === 15 || total === 16) {
      if (up >= 4 && up <= 6) return aplicarFallback("doblar", ctx);
      return "pedir";
    }
    if (total === 13 || total === 14) {
      if (up === 5 || up === 6) return aplicarFallback("doblar", ctx);
      return "pedir";
    }
    return "pedir";
  }

  const total = mano.total;
  if (total >= 17) return "plantarse";
  if (total >= 13 && total <= 16) return up >= 2 && up <= 6 ? "plantarse" : "pedir";
  if (total === 12) return up >= 4 && up <= 6 ? "plantarse" : "pedir";
  if (total === 11) {
    if (up === 11 && !h17) return "pedir";
    return aplicarFallback("doblar", ctx);
  }
  if (total === 10) {
    if (up === 10 || up === 11) return "pedir";
    return aplicarFallback("doblar", ctx);
  }
  if (total === 9) {
    if (up >= 3 && up <= 6) return aplicarFallback("doblar", ctx);
    return "pedir";
  }
  return "pedir";
}

function buscarDesviacion18(cartasJugador, cartaCrupier, contexto, tcEntero) {
  const up = valorCrupier(cartaCrupier);
  const mano = valorMano(cartasJugador);
  const par = esPar(cartasJugador) ? valorPuntos(cartasJugador[0].valor) : null;

  for (const item of ILLUSTRIOUS_18) {
    if (item.tipo === "seguro") continue;
    if (item.tipo === "par") {
      if (par === item.par && up === item.crupier && contexto.puedeDividir && tcEntero >= item.indice) {
        return item;
      }
      continue;
    }
    if (mano.blanda) continue;
    if (mano.total !== item.total || up !== item.crupier) continue;
    if (item.accion === "doblar" && !contexto.puedeDoblar) continue;
    if (tcEntero >= item.indice) return item;
    if (tcEntero < item.indice && item.accion === "plantarse") {
      return Object.assign({}, item, { accion: "pedir", porDebajo: true });
    }
  }
  return null;
}

function jugadaConDesviaciones(cartasJugador, cartaCrupier, reglas, contexto, tcEntero) {
  const basica = jugadaBasica(cartasJugador, cartaCrupier, reglas, contexto);
  if (typeof tcEntero !== "number") return { accion: basica, desviacion: null, basica: basica };
  /* Si la básica rinde, no se pisa con Illustrious 18 (eso sería Fab 4). */
  if (basica === "rendirse") return { accion: basica, desviacion: null, basica: basica };
  const desv = buscarDesviacion18(cartasJugador, cartaCrupier, contexto, tcEntero);
  if (!desv) return { accion: basica, desviacion: null, basica: basica };
  if (desv.porDebajo) return { accion: "pedir", desviacion: desv, basica: basica };
  return { accion: desv.accion, desviacion: desv, basica: basica };
}

function unidadesRecomendadas(tcEntero, spread) {
  const s = spread || SPREAD_POR_DEFECTO;
  if (tcEntero >= 4) return Number(s.tc4) || 6;
  if (tcEntero >= 3) return Number(s.tc3) || 4;
  if (tcEntero >= 2) return Number(s.tc2) || 2;
  return Number(s.tc1) || 1;
}

function pagarMano(totalJugador, totalCrupier, opciones) {
  if (opciones && opciones.rendida) return -0.5 * opciones.apuesta;
  if (opciones && opciones.blackjackJugador && !opciones.blackjackCrupier) return 1.5 * opciones.apuesta;
  if (opciones && opciones.blackjackJugador && opciones.blackjackCrupier) return 0;
  if (opciones && opciones.blackjackCrupier) return -opciones.apuesta;
  if (totalJugador > 21) return -opciones.apuesta;
  if (totalCrupier > 21) return opciones.apuesta;
  if (totalJugador > totalCrupier) return opciones.apuesta;
  if (totalJugador < totalCrupier) return -opciones.apuesta;
  return 0;
}

function estadisticasVacias() {
  return {
    conteo: { intentosCorriente: 0, aciertosCorriente: 0, intentosReal: 0, aciertosReal: 0, tiempoMs: 0 },
    estrategia: {
      duras: { ok: 0, total: 0 },
      blandas: { ok: 0, total: 0 },
      pares: { ok: 0, total: 0 }
    },
    mesa: { manos: 0, ganancia: 0, quizzesOk: 0, quizzesTotal: 0 }
  };
}

function cargarEstado() {
  const base = {
    reglas: Object.assign({}, REGLAS_POR_DEFECTO, { spread: Object.assign({}, SPREAD_POR_DEFECTO) }),
    stats: estadisticasVacias()
  };
  if (typeof localStorage === "undefined") return base;
  try {
    const raw = localStorage.getItem(CLAVE_STORAGE);
    if (!raw) return base;
    const data = JSON.parse(raw);
    const reglasIn = data.reglas || {};
    return {
      reglas: Object.assign({}, base.reglas, reglasIn, {
        spread: Object.assign({}, SPREAD_POR_DEFECTO, reglasIn.spread || {})
      }),
      stats: {
        conteo: Object.assign({}, base.stats.conteo, (data.stats || {}).conteo || {}),
        estrategia: {
          duras: Object.assign({}, base.stats.estrategia.duras, ((data.stats || {}).estrategia || {}).duras || {}),
          blandas: Object.assign({}, base.stats.estrategia.blandas, ((data.stats || {}).estrategia || {}).blandas || {}),
          pares: Object.assign({}, base.stats.estrategia.pares, ((data.stats || {}).estrategia || {}).pares || {})
        },
        mesa: Object.assign({}, base.stats.mesa, (data.stats || {}).mesa || {})
      }
    };
  } catch (err) {
    return base;
  }
}

function guardarEstado(estado) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(CLAVE_STORAGE, JSON.stringify(estado));
}

function porcentaje(ok, total) {
  if (!total) return "—";
  return Math.round((ok / total) * 100) + "%";
}

function etiquetaReglas(reglas) {
  const s17 = reglas.crupierPideBlando17 ? "H17 (pide en 17 blando)" : "S17 (se planta en 17 blando)";
  const das = reglas.doblarDespuesDeDividir ? "DAS sí" : "DAS no";
  const rend = reglas.rendirse ? "rendición tardía sí" : "sin rendición";
  const pen = Math.round(reglas.penetracion * 100);
  return reglas.mazos + " mazos · " + s17 + " · " + das + " · " + rend + " · corte al " + pen + "%";
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    VALORES: VALORES,
    PALOS: PALOS,
    ILLUSTRIOUS_18: ILLUSTRIOUS_18,
    REGLAS_POR_DEFECTO: REGLAS_POR_DEFECTO,
    SPREAD_POR_DEFECTO: SPREAD_POR_DEFECTO,
    valorPuntos: valorPuntos,
    valorHiLo: valorHiLo,
    textoHiLo: textoHiLo,
    barajar: barajar,
    crearZapato: crearZapato,
    mazosRestantes: mazosRestantes,
    conteoReal: conteoReal,
    conteoRealEntero: conteoRealEntero,
    valorMano: valorMano,
    esBlackjack: esBlackjack,
    esPar: esPar,
    valorCrupier: valorCrupier,
    jugadaBasica: jugadaBasica,
    buscarDesviacion18: buscarDesviacion18,
    jugadaConDesviaciones: jugadaConDesviaciones,
    unidadesRecomendadas: unidadesRecomendadas,
    pagarMano: pagarMano,
    nombreAccion: nombreAccion
  };
}
