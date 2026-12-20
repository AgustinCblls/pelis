const D = /*__DATOS__*/null;

// Imágenes de las fichas de cada señal en mi.tv/ar/canales.
const logos = {
  "TNT": "ar_tnt_m.png",
  "Star Channel": "ar_fox_m.png",
  "Space": "ar_space_m.png",
  "Cinecanal": "ar_cinecanal-1_m.png",
  "FX": "ar_fx_m.png",
  "AMC": "ar_amc_m.png",
  "Warner": "ar_warner-channel_m.png",
  "Sony": "ar_sony_m.png",
  "Cinemax": "ar_cinemax-sur_m.png",
  "TCM": "ar_tcm_m.png",
  "Paramount": "ar_paramount-channel_m.png",
  "Studio Universal": "ar_studio-universal_m.png",
  "FX Movies": "fx-movies-m.png",
  "Golden": "ar_golden_m.png",
  "I-SAT": "ar_i-sat_m.png",
  "Universal TV": "ar_universal-channel_m.png",
  "AXN": "co_axn_m.png",
  "TNT Series": "ar_tnt-series_m.png",
  "Comedy Central": "ar_comedy-central_m.png",
  "A&E": "ar_a-e-mundo_m.png",
  "Star Series": "ar_fox-1-este_m.png",
  "Star Life": "ar_fox-life_m.png",
  "Syfy": "ar_sy-fy_m.png",
  "Lifetime": "ar_lifetime_m.png",
  "Atreseries": "ar_atreseries_m.png",
  "TruTV": "ar_tru-tv_m.png",
  "TyC Sports": "ar_tyc-sports_m.png",
  "ESPN": "ar_espn_m.png",
  "ESPN 2": "ar_espn-2_m.png",
  "FOX Sports": "ar_fox-sports-cono-sur-capital_m.png",
  "TNT Sports": "ar_tnt-sports_m.png",
  "DeporTV": "ar_dxtv_m.png",
  "TyC Sports 2": "ar_tyc-alternativa_m.png",
  "ESPN 3": "ar_espn-3_m.png",
  "ESPN Extra": "ar_espn-1_m.png",
  "FOX Sports 2": "ar_fox-sports-2_m.png",
  "FOX Sports 3": "ar_fox-sports-3_m.png",
  "FOX Sports Premium": "ar_fox-sports-premium_m.png",
  "Gol TV": "ar_gol-tv_m.png",
  "NBA TV": "ar_nba-tv_m.png",
  "América Sports": "ar_america-sports_m.png",
  "TN": "ar_tn_m.png",
  "C5N": "ar_c5n_m.png",
  "LN+": "ar_la-nacion_m.png",
  "A24": "ar_america-24_m.png",
  "Crónica": "ar_cronica_m.png",
  "Canal 26": "ar_26-tv_m.png",
  "CN23": "ar_cn-23_m.png",
  "CNN en Español": "ar_cnn-en-espanol_m.png",
  "Canal U": "ar_cba-24n_m.png",
  "Telefe": "ar_telefe_m.png",
  "Canal 13": "ar_el-trece_m.png",
  "América": "ar_america-2-capital_m.png",
  "Telefe Córdoba": "ar_teleocho_m.png",
  "Discovery": "ar_discovery_m.png",
  "Nat Geo": "ar_national-geographic_m.png",
  "History": "ar_history_m.png",
  "Animal Planet": "ar_animal-planet_m.png",
  "ID": "ar_investigation-discovery_m.png"
};

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const hhmm = d => d.toLocaleTimeString("es-AR", {hour:"2-digit", minute:"2-digit", hour12:false,timeZone:TZ});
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
    $("#canales").innerHTML = lista.map(c => `<button class="canal-chip" data-c="${esc(c)}">${canal(c)}</button>`).join("");
    secCanalesActual = clave;
  }
}

$("#gen").textContent = "Actualizado " + D.generado;
if (!SECS.some(([k]) => k === est.seccion)) est.seccion = "pelis";
$("#secs").innerHTML = SECS.map(([k, n]) => `<button class="sec" data-s="${k}">${n}</button>`).join("");
$("#secs").onclick = e => { const b = e.target.closest(".sec"); if (b) { est.seccion = b.dataset.s; guardar(); pintar(); scrollTo({top:0}); } };

// --- controles ---
$("#dias").onclick = e => { const b = e.target.closest(".dia"); if (b) { est.dia = b.dataset.d; pintar(); scrollTo({top:0}); } };
$("#vista").onclick = e => { const b = e.target.closest("button"); if (b) { est.vista = b.dataset.v; guardar(); pintar(); $(".barra").scrollIntoView({block:"start"}); } };
$("#orden").onchange = e => { est.orden = e.target.value; guardar(); pintar(); };
$("#q").oninput = e => { est.q = e.target.value.trim().toLowerCase(); pintar(); scrollTo({top:0}); };
$("#fbtn").onclick = () => $("#fbtn").setAttribute("aria-expanded", $("#filtros").classList.toggle("abierto"));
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

function cantidad(lista) {
  return `${lista.length} película${lista.length === 1 ? "" : "s"}`;
}

function canal(nombre) {
  const logo = logos[nombre];
  return `<span class="canal-tag">${logo ? `<img loading="lazy" alt="" src="https://cdn.mitvstatic.com/channels/${logo}" onerror="this.remove()">` : ""}${esc(nombre)}</span>`;
}

function nota(p, corta = false) {
  if (p.puntaje == null) return '<span class="pts">S/P</span>';
  return `<span class="pts">★ <b>${p.puntaje.toFixed(1)}</b>${!corta && p.fuente === "TMDB" ? "<small>TMDB</small>" : ""}</span>`;
}

function imagen(p) {
  return p.img ? `<img class="foto" src="${esc(p.img)}" alt="" onerror="this.remove()">` : "";
}

function horario(p) {
  const dia = fechaAR(p.ini) === est.dia ? "" : p.ini.toLocaleDateString("es-AR", {weekday:"short", day:"numeric", timeZone:TZ}) + " · ";
  return `${dia}${hhmm(p.ini)} – ${hhmm(p.fin)}`;
}

function portada(lista, ahora) {
  const mejores = lista.filter(p => p.fin > ahora && p.puntaje != null)
    .sort((a,b) => b.puntaje - a.puntaje || a.ini - b.ini);
  const p = mejores[0];
  if (p) {
    const el = $("#destacada");
    el.hidden = false;
    const id = est.dia + "-" + p.i;
    if (el.dataset.id !== id) {
      el.dataset.id = id;
      el.style.background = fondo(p.canal);
      el.innerHTML = `${imagen(p)}
        <div class="hero">
          <div class="elegida"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 1Q11 11 20 12Q11 13 10 23Q9 13 0 12Q9 11 10 1M19 0Q20 5 24 5Q20 6 19 10Q18 6 14 5Q18 5 19 0"/></svg>Recomendada del día</div>
          <h2>${esc(p.titulo)}</h2>
          <div class="datos">${nota(p,true)}${[p.anio,p.genero,duracion(p.fin-p.ini)].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join("")}</div>
          <p>${esc(p.sinopsis)}</p>
          <div class="emision">${canal(p.canal)} <strong>${horario(p)}</strong></div>
          <button data-peli="${p.i}">Ver detalles <span>→</span></button>
        </div>`;
    }
  }
  const vivos = lista.filter(p => p.ini <= ahora && ahora < p.fin);
  if (!vivos.length) return;
  $("#directo").hidden = false;
  const carril = $("#carril");
  const pos = carril.scrollLeft;
  carril.innerHTML = vivos.map(p => `<button data-peli="${p.i}" style="background:${fondo(p.canal)}">
    ${imagen(p)}${nota(p,true)}
    <span class="directo-txt"><b>${esc(p.titulo)}</b>${esc(p.canal)} · Hasta las ${hhmm(p.fin)}</span>
    <span class="prog"><i style="width:${100*(ahora-p.ini)/(p.fin-p.ini)}%"></i></span>
  </button>`).join("");
  carril.scrollLeft = pos;
  ajustarFlechas();
}

function ajustarFlechas() {
  const carril = $("#carril");
  $("#flechas").hidden = carril.scrollWidth <= carril.clientWidth;
}
window.addEventListener("resize", ajustarFlechas);
$("#flechas").onclick = e => {
  const btn = e.target.closest("button");
  if (btn) $("#carril").scrollBy({left: (btn === $("#flechas").firstElementChild ? -1 : 1) * $("#carril").clientWidth});
};

document.addEventListener("click", e => {
  const btn = e.target.closest("[data-peli]");
  if (!btn) return;
  const p = pelis[btn.dataset.peli];
  $("#ficha").innerHTML = `${imagen(p)}<div class="contenido">
    <h2 id="nombrePeli">${esc(p.titulo)}</h2>
    <div class="datos">${nota(p)} ${esc([p.anio,p.genero,duracion(p.fin-p.ini)].filter(Boolean).join(" · "))}</div>
    <div class="emision">${canal(p.canal)} ${horario(p)}</div>
    <p>${esc(p.sinopsis || "Sin descripción disponible.")}</p></div>`;
  $("#detalle").showModal();
  $("#detalle").scrollTop = 0;
});


function tarjeta(p, ahora, alts = null) {
  const vivo = p.ini <= ahora && ahora < p.fin, termino = p.fin <= ahora;
  const avance = vivo ? Math.round((ahora - p.ini) / (p.fin - p.ini) * 100) : 0;
  const img = p.img
    ? `<img loading="lazy" src="${esc(p.img)}" alt="" onerror="this.remove()">` : "";
  return `<article class="card${termino ? " fin" : ""}">
    <button type="button" class="banner" data-peli="${p.i}" aria-label="Ver ficha de ${esc(p.titulo)}">
      <div class="ph" style="background:${fondo(p.canal)}">${esc(p.titulo)}</div>${img}
      ${vivo ? '<span class="vivo">EN VIVO</span>' : ""}
      ${nota(p)}
      <div class="hora">${hhmm(p.ini)} <span>→ ${hhmm(p.fin)}</span></div>
      ${vivo ? `<div class="prog"><i style="width:${avance}%"></i></div>` : ""}
    </button>
    <div class="info">
      <h3>${esc(p.titulo)} ${p.anio ? `<small>(${p.anio})</small>` : ""}</h3>
      <div class="meta">${canal(p.canal)}${p.genero ? `<span>${esc(p.genero)}</span>` : ""}
        ${fechaAR(p.ini) !== est.dia ? `<span>· ${p.ini.toLocaleDateString("es-AR",{weekday:"short", day:"numeric", timeZone: TZ})}</span>` : ""}</div>
      ${p.sinopsis ? `<p class="sin${abiertos.has("s" + p.i) ? " abierta" : ""}" data-k="s${p.i}">${esc(p.sinopsis)}</p>` : ""}
    </div>
    ${alts && alts.length ? `<div class="alts"><h4>También a esta hora</h4>${alts.map(a => {
      const k = "a" + p.i + "-" + a.i;
      const extra = [a.genero, a.anio, `${hhmm(a.ini)} → ${hhmm(a.fin)}`].filter(Boolean).join(" · ");
      return `<div class="alt-item${abiertos.has(k) ? " abierta" : ""}" data-k="${k}">
        <div class="alt"><span class="h">${hhmm(a.ini)}</span>${nota(a,true)}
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
        <div class="pr-meta">${vivo ? '<span class="pr-vivo">EN VIVO</span>' : ""}${canal(p.canal)}
          ${p.puntaje != null ? `${nota(p,true)}` : ""}${sub}</div>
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
  $("#cuenta").textContent = `${lista.length} programa${lista.length===1?"":"s"}`;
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
  const filtrando = enPelis ? (est.min !== def.min || est.term || canalesDe("pelis").some(c => est.apagados.includes(c)))
                            : canalesDe(est.seccion).some(c => est.apagados.includes(c));
  $("#fbtn").classList.toggle("on", filtrando);
  $("#orden").disabled = est.vista === "rutina";
  const rutinaActiva = enPelis && est.vista === "rutina";
  $("#lista").classList.toggle("timeline", rutinaActiva);
  $("#titulo").textContent = rutinaActiva ? "Tu rutina" : enPelis ? "Cartelera" : SECS.find(([k]) => k === est.seccion)[1];
  $("#destacada").hidden = $("#directo").hidden = true;
  if (!enPelis) return pintarSeccion(ahora);

  let lista = pelis.filter(p => enDia(p, est.dia) && !est.apagados.includes(p.canal) &&
    (est.term || p.fin > ahora) && coincideBusqueda(p, est.q));
  let html = "";
  if (est.vista === "rutina") {
    const {rutina, alts, minimo} = planificar(lista, D.minRutina, D.minAlt, est.min);
    lista = rutina;
    lista.forEach((p, i) => {
      if (i) { const libre = p.ini - lista[i-1].fin; if (libre >= 10*60e3) html += `<div class="hueco">libre ${duracion(libre)}</div>`; }
      html += `<div class="turno"><time>${hhmm(p.ini)}</time>${tarjeta(p, ahora, alts.get(p))}</div>`;
    });
    $("#cuenta").textContent = lista.length ? `${cantidad(lista)} · ${minimo}+` : "";
  } else {
    lista = lista.filter(p => p.puntaje == null || p.puntaje >= est.min);
    const orden = {
      puntaje: (a, b) => (b.puntaje ?? -1) - (a.puntaje ?? -1) || a.ini - b.ini,
      hora: (a, b) => a.ini - b.ini || (b.puntaje ?? -1) - (a.puntaje ?? -1),
      canal: (a, b) => a.canal.localeCompare(b.canal) || a.ini - b.ini,
    }[est.orden];
    lista.sort(orden);
    if (!est.q) portada(lista, ahora);
    html = lista.map(p => tarjeta(p, ahora)).join("");
    $("#cuenta").textContent = cantidad(lista);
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
