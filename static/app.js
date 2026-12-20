const D = /*__DATOS__*/null;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const hhmm = d => d.toLocaleTimeString("es-AR", {hour:"2-digit", minute:"2-digit", hour12:false});
const pelis = D.pelis.map((p, i) => ({...p, i, ini:new Date(p.ini), fin:new Date(p.fin)}));
const abiertos = new Set();
const progs = (D.progs || []).map((p, i) => ({...p, i, ini:new Date(p.ini), fin:new Date(p.fin)}));
const SECS = [["pelis", "Películas"], ["series", "Series"], ["deportes", "Deportes"], ["noticias", "Noticias"], ["aire", "Aire"], ["documentales", "Documentales"]]
  .filter(([k]) => k === "pelis" || progs.some(p => p.s === k));
const canalesDe = sec => [...new Set((sec === "pelis" ? pelis : progs.filter(p => p.s === sec)).map(p => p.canal))].sort();

// --- estado (se recuerda en el teléfono) ---
const def = {seccion:"pelis", vista:"todas", orden:"puntaje", min:6, term:false, apagados:[], q:""};
let est = {...def};
try { Object.assign(est, JSON.parse(localStorage.getItem("pelis-est") || "{}")); } catch(e) {}
est.q = "";
const guardar = () => {
  try {
    const copia = {...est};
    delete copia.q;
    localStorage.setItem("pelis-est", JSON.stringify(copia));
  } catch(e) {}
};
delete est.sinp;

// --- días: se calculan con el reloj del teléfono ---
const TZ = "America/Argentina/Buenos_Aires";
const fechaAR = d => d.toLocaleDateString("en-CA", {timeZone: TZ});
const iniDia = iso => new Date(iso + "T00:00:00-03:00");
const finDia = iso => new Date(iniDia(iso).getTime() + 864e5);
const enDia = (p, iso) => p.ini < new Date(finDia(iso).getTime() + 5 * 36e5) && p.fin > iniDia(iso);
const ultimaFecha = [...pelis, ...progs].reduce((m, p) => { const f = fechaAR(p.ini); return f > m ? f : m; }, "");
const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function listaDias() {
  const hoy = fechaAR(new Date()), dias = [];
  for (let f = hoy < ultimaFecha ? hoy : ultimaFecha; f <= ultimaFecha; f = fechaAR(new Date(finDia(f).getTime() + 36e5))) {
    dias.push({fecha: f, corto: f === hoy ? "Hoy" : DIAS_CORTOS[new Date(f + "T12:00:00-03:00").getUTCDay()],
               num: f.slice(8, 10) + "/" + f.slice(5, 7)});
  }
  return dias;
}

let diasHtml = "";
function pintarDias() {
  const dias = listaDias();
  if (!dias.some(d => d.fecha === est.dia)) est.dia = dias[0]?.fecha;
  const html = dias.map(d => `<button class="dia" data-d="${d.fecha}"><b>${esc(d.corto)}</b><span>${esc(d.num)}</span></button>`).join("");
  if (html !== diasHtml) { $("#dias").innerHTML = diasHtml = html; }
}

let secCanalesActual = "";
function pintarCanales() {
  const lista = canalesDe(est.seccion);
  const clave = est.seccion + ":" + lista.join(",");
  if (clave !== secCanalesActual) {
    $("#canales").innerHTML = lista.map(c => `<button class="canal-chip" data-c="${esc(c)}">${esc(c)}</button>`).join("");
    secCanalesActual = clave;
  }
}

$("#gen").textContent = "Actualizado " + D.generado;
if (!SECS.some(([k]) => k === est.seccion)) est.seccion = "pelis";
$("#secs").innerHTML = SECS.map(([k, n]) => `<button class="sec" data-s="${k}">${n}</button>`).join("");
$("#secs").onclick = e => { const b = e.target.closest(".sec"); if (b) { est.seccion = b.dataset.s; guardar(); pintar(); scrollTo({top:0}); } };

// --- controles ---
$("#dias").onclick = e => { const b = e.target.closest(".dia"); if (b) { est.dia = b.dataset.d; pintar(); scrollTo({top:0}); } };
$("#vista").onclick = e => { const b = e.target.closest("button"); if (b) { est.vista = b.dataset.v; guardar(); pintar(); } };
$("#orden").onchange = e => { est.orden = e.target.value; guardar(); pintar(); };
$("#q").oninput = e => { est.q = e.target.value.trim().toLowerCase(); pintar(); };
$("#fbtn").onclick = () => $("#filtros").classList.toggle("abierto");
$("#min").oninput = e => { est.min = +e.target.value; guardar(); pintar(); };
$("#term").onchange = e => { est.term = e.target.checked; guardar(); pintar(); };
$("#canales").onclick = e => {
  const b = e.target.closest(".canal-chip"); if (!b) return;
  const c = b.dataset.c, i = est.apagados.indexOf(c);
  i >= 0 ? est.apagados.splice(i, 1) : est.apagados.push(c);
  guardar(); pintar();
};

function coincideBusqueda(p, q) {
  if (!q) return true;
  return (p.titulo && p.titulo.toLowerCase().includes(q)) ||
         (p.sub && p.sub.toLowerCase().includes(q)) ||
         (p.genero && p.genero.toLowerCase().includes(q)) ||
         (p.sinopsis && p.sinopsis.toLowerCase().includes(q));
}

function fondo(canal) {
  let h = 0; for (const c of canal) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(135deg, hsl(${h} 45% 28%), hsl(${(h + 40) % 360} 40% 14%))`;
}

function nivel(p) {
  if (p.puntaje == null) return "npreg";
  return p.puntaje >= 8 ? "n8" : p.puntaje >= 7 ? "n7" : p.puntaje >= 6 ? "n6" : "n0";
}

function tarjeta(p, ahora, alts = null) {
  const vivo = p.ini <= ahora && ahora < p.fin, termino = p.fin <= ahora;
  const avance = vivo ? Math.round((ahora - p.ini) / (p.fin - p.ini) * 100) : 0;
  const pts = p.puntaje == null ? "?" : p.puntaje.toFixed(1);
  const img = p.img
    ? `<img loading="lazy" src="${esc(p.img)}" alt="" onerror="this.remove()">` : "";
  return `<article class="card${termino ? " fin" : ""}">
    <div class="banner">
      <div class="ph" style="background:${fondo(p.canal)}">${esc(p.titulo)}</div>${img}
      ${vivo ? '<span class="vivo">EN VIVO</span>' : ""}
      <span class="pts ${nivel(p)}">${pts}${p.fuente === "TMDB" ? "<small>TMDB</small>" : ""}</span>
      <div class="hora">${hhmm(p.ini)} <span>→ ${hhmm(p.fin)}</span></div>
      ${vivo ? `<div class="prog"><i style="width:${avance}%"></i></div>` : ""}
    </div>
    <div class="info">
      <h3>${esc(p.titulo)} ${p.anio ? `<small>(${p.anio})</small>` : ""}</h3>
      <div class="meta"><span class="canal-tag">${esc(p.canal)}</span>${p.genero ? `<span>${esc(p.genero)}</span>` : ""}
        ${fechaAR(p.ini) !== est.dia ? `<span>· ${p.ini.toLocaleDateString("es-AR",{weekday:"short", day:"numeric", timeZone: TZ})}</span>` : ""}</div>
      ${p.sinopsis ? `<p class="sin${abiertos.has("s" + p.i) ? " abierta" : ""}" data-k="s${p.i}">${esc(p.sinopsis)}</p>` : ""}
    </div>
    ${alts && alts.length ? `<div class="alts"><h4>También a esta hora</h4>${alts.map(a => {
      const k = "a" + p.i + "-" + a.i;
      const extra = [a.genero, a.anio, `${hhmm(a.ini)} → ${hhmm(a.fin)}`].filter(Boolean).join(" · ");
      return `<div class="alt-item${abiertos.has(k) ? " abierta" : ""}" data-k="${k}">
        <div class="alt"><span class="h">${hhmm(a.ini)}</span><span class="p ${nivel(a)}">${a.puntaje.toFixed(1)}</span>
          <span class="t">${esc(a.titulo)}</span><span class="c">${esc(a.canal)}</span></div>
        <div class="alt-det"><div class="m">${esc(extra)}${a.fuente === "TMDB" ? " · puntaje TMDB" : ""}</div>
          ${esc(a.sinopsis || "Sin descripción disponible.")}</div>
      </div>`;
    }).join("")}</div>` : ""}
  </article>`;
}

function fila(p, ahora) {
  const vivo = p.ini <= ahora && ahora < p.fin, termino = p.fin <= ahora, k = "p" + p.i;
  const avance = vivo ? Math.round((ahora - p.ini) / (p.fin - p.ini) * 100) : 0;
  const sub = p.sub && p.sub !== p.titulo ? `<span>${esc(p.sub)}</span>` : "";
  return `<div class="prog-row${termino ? " fin" : ""}${abiertos.has(k) ? " abierta" : ""}" data-k="${k}">
    <div class="pr-top">
      <div class="pr-h">${hhmm(p.ini)}<small>${hhmm(p.fin)}</small></div>
      ${p.img ? `<img class="pr-img" loading="lazy" src="${esc(p.img)}" alt="" onerror="this.remove()">` : ""}
      <div class="pr-main"><b>${esc(p.titulo)}</b>
        <div class="pr-meta">${vivo ? '<span class="pr-vivo">EN VIVO</span>' : ""}<span class="canal-tag">${esc(p.canal)}</span>
          ${p.puntaje != null ? `<span class="p ${nivel(p)}">${p.puntaje.toFixed(1)}</span>` : ""}${sub}</div>
      </div>
    </div>
    <div class="pr-det">${esc(p.sinopsis || "Sin descripción disponible.")}</div>
    ${vivo ? `<div class="prog"><i style="width:${avance}%"></i></div>` : ""}
  </div>`;
}

function pintarSeccion(ahora) {
  const lista = progs.filter(p => p.s === est.seccion && enDia(p, est.dia) &&
    !est.apagados.includes(p.canal) && (est.term || p.fin > ahora) && coincideBusqueda(p, est.q));
  const vivos = lista.filter(p => p.ini <= ahora && ahora < p.fin);
  const resto = lista.filter(p => !(p.ini <= ahora && ahora < p.fin));
  let html = "";
  if (vivos.length) html += `<div class="grupo vivo-t">● Ahora en vivo</div>` + vivos.map(p => fila(p, ahora)).join("");
  if (resto.length) html += `<div class="grupo">${vivos.length ? "Más tarde" : "Programación"}</div>` + resto.map(p => fila(p, ahora)).join("");
  $("#cuenta").textContent = `${lista.length} programas`;
  $("#lista").innerHTML = html || `<div class="vacio">No hay programas con estos filtros.</div>`;
}

function duracion(ms) {
  const m = Math.round(ms / 60000), h = Math.floor(m / 60);
  return h ? `${h} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`;
}

function pintar() {
  const ahora = new Date();
  pintarDias();
  pintarCanales();
  const enPelis = est.seccion === "pelis";
  document.querySelectorAll(".sec").forEach(b => b.classList.toggle("on", b.dataset.s === est.seccion));
  document.querySelectorAll(".solo-pelis").forEach(el => el.classList.toggle("oculto", !enPelis));
  document.querySelectorAll(".dia").forEach(b => b.classList.toggle("on", b.dataset.d === est.dia));
  document.querySelectorAll("#vista button").forEach(b => b.classList.toggle("on", b.dataset.v === est.vista));
  document.querySelectorAll(".canal-chip").forEach(b => b.classList.toggle("on", !est.apagados.includes(b.dataset.c)));
  $("#orden").value = est.orden; $("#min").value = est.min; $("#minv").textContent = est.min.toFixed(1);
  $("#term").checked = est.term;
  const filtrando = enPelis ? (est.min > 0 || est.apagados.length)
                            : canalesDe(est.seccion).some(c => est.apagados.includes(c));
  $("#fbtn").classList.toggle("on", filtrando);
  $("#orden").disabled = est.vista === "rutina";
  if (!enPelis) return pintarSeccion(ahora);

  let lista = pelis.filter(p => enDia(p, est.dia) && !est.apagados.includes(p.canal) &&
    (est.term || p.fin > ahora) && coincideBusqueda(p, est.q));
  let html = "";
  if (est.vista === "rutina") {
    const {rutina, alts, minimo} = planificar(lista, D.minRutina, D.minAlt, est.min);
    lista = rutina;
    lista.forEach((p, i) => {
      if (i) { const libre = p.ini - lista[i-1].fin; if (libre >= 10*60e3) html += `<div class="hueco">libre ${duracion(libre)}</div>`; }
      html += tarjeta(p, ahora, alts.get(p));
    });
    $("#cuenta").textContent = lista.length ? `Rutina de ${lista.length} películas sin superposiciones (${minimo}+)` : "";
  } else {
    lista = lista.filter(p => p.puntaje == null || p.puntaje >= est.min);
    const orden = {
      puntaje: (a, b) => (b.puntaje ?? -1) - (a.puntaje ?? -1) || a.ini - b.ini,
      hora: (a, b) => a.ini - b.ini || (b.puntaje ?? -1) - (a.puntaje ?? -1),
      canal: (a, b) => a.canal.localeCompare(b.canal) || a.ini - b.ini,
    }[est.orden];
    lista.sort(orden);
    html = lista.map(p => tarjeta(p, ahora)).join("");
    $("#cuenta").textContent = `${lista.length} películas`;
  }
  $("#lista").innerHTML = html || `<div class="vacio">No hay películas con estos filtros.</div>`;
}

$("#lista").addEventListener("click", e => {
  const el = e.target.closest(".alt-item") || e.target.closest(".sin") || e.target.closest(".prog-row");
  if (!el) return;
  const k = el.dataset.k;
  el.classList.toggle("abierta") ? abiertos.add(k) : abiertos.delete(k);
});
pintar();
setInterval(() => { if (!document.hidden) pintar(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) pintar(); });
