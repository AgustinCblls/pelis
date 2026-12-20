// --- rutina: se recalcula en el momento, con búsqueda binaria ---
function armarRutina(lista, minimo) {
  const c = lista.filter(p => p.puntaje != null && p.puntaje >= minimo).sort((a, b) => a.fin - b.fin);
  const n = c.length, mejor = new Array(n + 1).fill(0), prev = new Array(n + 1).fill(null);
  for (let i = 1; i <= n; i++) {
    let lo = 0, hi = i - 1;
    const ini = c[i - 1].ini;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (c[mid].fin <= ini) lo = mid + 1;
      else hi = mid;
    }
    const j = lo;
    const con = mejor[j] + (c[i - 1].puntaje - 6) ** 2;
    if (con > mejor[i - 1]) { mejor[i] = con; prev[i] = j; } else mejor[i] = mejor[i - 1];
  }
  const r = [];
  for (let i = n; i > 0;) {
    if (prev[i] !== null && mejor[i] !== mejor[i - 1]) { r.push(c[i - 1]); i = prev[i]; } else i--;
  }
  return r.reverse();
}

function alternativas(rutina, lista, minimo) {
  const alts = new Map(rutina.map(r => [r, []])), elegidas = new Set(rutina);
  for (const p of lista) {
    if (elegidas.has(p) || p.puntaje == null || p.puntaje < minimo) continue;
    let mejor = null, solape = 0;
    for (const r of rutina) {
      const comun = Math.min(p.fin, r.fin) - Math.max(p.ini, r.ini);
      if (comun > solape) { mejor = r; solape = comun; }
    }
    if (mejor) alts.get(mejor).push(p);
  }
  for (const l of alts.values()) l.sort((a, b) => a.ini - b.ini);
  return alts;
}


function planificar(lista, minRutina, minAlt, filtro = 0) {
  const minimo = Math.max(minRutina, filtro);
  const rutina = armarRutina(lista, minimo);
  const alts = alternativas(rutina, lista, Math.max(minAlt, filtro));
  return {rutina, alts, minimo};
}

function indicesRutina(lista, minRutina, minAlt) {
  const indices = new Map(lista.map((p, i) => [p, i]));
  const {rutina, alts} = planificar(lista, minRutina, minAlt);
  return rutina.map(p => [indices.get(p), alts.get(p).map(a => indices.get(a))]);
}
