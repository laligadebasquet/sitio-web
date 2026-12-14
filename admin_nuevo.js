/* ============================================================
   DISEÑO NUEVO DEL ADMIN (30 nov 2026)

   Mauricio: "está muy amontonado, te pierdes, yo lo entiendo nada más". La
   maqueta aprobada es diseno_nuevo/maqueta_admin.html. Aquí NO hay otro
   Admin: es una capa encima del de siempre. Las pestañas viejas siguen
   existiendo (escondidas) y este menú las aprieta con irA(), así los
   permisos del staff y los de temporada siguen siendo los mismos y no se
   duplica ninguna regla. Con ?nuevo=0 sale el Admin de antes. La hoja digital no se toca.
   ============================================================ */
(function(){
"use strict";
const el = id => document.getElementById(id);
const e = t => escHtml(t);
/* "jueves 19 de noviembre". */
function fecha(f){
  const p = String(f).slice(0, 10).split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]);
  return isNaN(d) ? String(f) : _DIAS[d.getDay()] + " " + d.getDate() + " de " + _MESES[d.getMonth()];
}

/* Cada sección con sus pantallas: [pestaña vieja, nombre, sub-pestaña de Pagos]. */
const SECCIONES = [
  ["hoy", "Hoy", [["hoy", "Hoy"]], "M3 11 12 4l9 7v9H3z"],
  ["partidos", "Partidos", [["rol", "Rol"], ["pasado", "Resultados"], ["minuta", "Minuta"], ["sanciones", "Sanciones"], ["links", "Videos y puntos"], ["cruces", "Cruces"], ["pdf", "PDF"]], "M4 6h16v14H4zM4 10h16M9 3v4M15 3v4"],
  ["equipos", "Equipos", [["equipos", "Equipos"], ["inscripciones", "Inscripciones"], ["asistencia", "Asistencia"], ["publico", "Público"], ["altas", "Alta de jugador"]], "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 20c0-4 3-6 6-6s6 2 6 6M17 11a3 3 0 1 0 0-6M22 20c0-3-2-5-4-5.5"],
  ["dinero", "Dinero", [["pagos", "Pagos", "equipos"], ["pagos", "Por aprobar", "jp"], ["pagos", "Finanzas", "general"], ["efectivo", "Casacas y efectivo"]], "M12 3v18M16 7H10a2.5 2.5 0 0 0 0 5h4a2.5 2.5 0 0 1 0 5H7"],
  ["mensajes", "Mensajes", [["correos", "Correos"], ["encuesta", "Encuesta"]], "M4 5h16v11H9l-5 4z"],
  ["simulacion", "Simulación", [["simulacion", "Simulación"]], "M4 20V10M10 20V4M16 20v-7M22 20H2"],
  ["ajustes", "Ajustes", [["cuentas", "Cuentas"], ["pruebas", "Pruebas"]], "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"]
];
/* El staff va directo: cada cosa suya es una sección. */
const STAFF_NOMBRES = { hoy: "Hoy", staffpagos: "Pagos", casacas: "Casacas", publico: "Público", sanciones: "Sanciones", altas: "Altas", minuta: "Minuta", links: "Videos y puntos" };
const STAFF_ICONOS = { hoy: "M3 11 12 4l9 7v9H3z", staffpagos: SECCIONES[3][3], casacas: "M8 4 4 8l3 3v9h10v-9l3-3-4-4-4 3z", publico: SECCIONES[2][3], sanciones: "M12 3 2 20h20zM12 10v4M12 17v.5", altas: "M12 5v14M5 12h14", minuta: SECCIONES[1][3], links: "M5 4l14 8-14 8z" };

let subPagos = "equipos";      // qué parte de Pagos se está viendo
const pestana = v => document.querySelector('nav.tabs button[data-view="' + v + '"]');
function visible(v){
  const b = pestana(v);
  return !!b && b.style.display !== "none" && !b.classList.contains("fuera-temporada");
}
function vistaActual(){ const b = document.querySelector("nav.tabs button.active"); return b ? b.dataset.view : "hoy"; }
function secciones(){
  if(STAFF) return Object.keys(STAFF_NOMBRES).filter(visible).map(v => [v, STAFF_NOMBRES[v], [[v, STAFF_NOMBRES[v]]], STAFF_ICONOS[v]]);
  return SECCIONES.map(s => [s[0], s[1], s[2].filter(x => visible(x[0])), s[3]]).filter(s => s[2].length);
}

/* ---------- encabezado ---------- */
function armar(){
  /* Con la Copa abierta el encabezado dice La Copa de Basquet y lleva su
     logo (Mauricio, 9 dic 2026: "todo lo de la copa no puede decir liga").
     Si admin.html viniera de caché sin MARCA, se queda el de la liga. */
  const M = typeof MARCA !== "undefined" ? MARCA : { logo: "logo-liga-800.png", nombre: "La Liga de Basquet" };
  const nv = document.createElement("div");
  nv.id = "nv";
  nv.innerHTML = `<div class="nvT">
      <div class="nvM"><img src="${M.logo}" alt=""><span>${M.nombre}<small id="nvRol">ADMIN</small></span></div>
      <div class="nvQ" id="nvQ"><input id="nvBusca" placeholder="Busca un equipo, jugador o pantalla" autocomplete="off" aria-label="Buscar"><div class="nvR" id="nvR"></div></div>
      <select id="nvTemp" aria-label="Temporada" style="display:none"></select>
      <button class="nvAct" id="nvAct">Actualizar</button>
    </div>
    <div class="nvS" id="nvS"></div>
    <div class="nvPas" id="nvPas"></div>
    <div class="nvC" id="nvC"></div>`;
  document.querySelector("header.topbar").after(nv);
  /* El selector de liga vive en el encabezado viejo, que aquí va escondido;
     sin moverlo Mauricio no tendría cómo cambiar entre Gante, Jaguares y
     Prepas (8 dic 2026). Se mueve el mismo nodo, ya pintado. */
  const sl = el("selectorLiga"); if(sl) nv.querySelector(".nvM").after(sl);
  const ab = document.createElement("nav"); ab.id = "nvAb"; document.body.appendChild(ab);
  const p = document.createElement("div"); p.className = "nvP"; p.id = "nvP"; p.innerHTML = '<div id="nvPC"></div>'; document.body.appendChild(p);
  el("nvAct").onclick = actualizar;
  el("nvTemp").onchange = () => cambiarTemporada(el("nvTemp").value);
  el("nvBusca").addEventListener("input", buscar);
  document.addEventListener("click", clic);
  document.addEventListener("change", ev => { const s = ev.target.closest && ev.target.closest("[data-cambia]"); if(s) cambiarDeEquipo(s); });
  document.addEventListener("keydown", ev => { if(ev.key === "Escape"){ cerrar(); el("nvR").classList.remove("ab"); } });
  new MutationObserver(pintar).observe(document.querySelector("nav.tabs"), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "style"] });
  // Las sub-pestañas de Pagos ahora son del menú.
  const st = el("stPagosEquipos"); if(st) (st.closest(".card") || st.parentElement).style.display = "none";
}
/* Actualizar sin recargar: al darle refresh al navegador se pierde la clave y
   hay que volver a escribirla (Mauricio, 1 dic 2026). Trae otra vez todo y
   vuelve a abrir la pantalla en la que estaba. */
let actualizando = false;
async function actualizar(){
  if(actualizando) return;
  const b = el("nvAct");
  /* A media captura no se cambian las listas de jugadores: para eso está
     "Refrescar rosters" dentro de la hoja. */
  if(HD && !HD.cerrado && hdYaInicio()){ alert("Hay un partido abierto en la hoja digital. Ciérralo antes de actualizar, o usa Refrescar rosters ahí mismo."); return; }
  actualizando = true; b.disabled = true; b.textContent = "Actualizando…";
  const vista = vistaActual();
  try{
    REPROGRAMACIONES = null; GASTOS = []; HOY.pedido = false; _reintentosAuto = 0;
    await initData();
    await cargarHoy();
    if(vista !== "hoy" && vista !== "cedulas") ir(vista, subPagos);
    b.textContent = ERRORES_CARGA.length ? "Faltó algo, reintentar" : "Actualizado " + new Date().toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
  }catch(_){ b.textContent = "No se pudo, reintentar"; }
  actualizando = false; b.disabled = false;
  if(/^Actualizado/.test(b.textContent)) setTimeout(() => { if(!actualizando) b.textContent = "Actualizar"; }, 8000);
}
function pintar(){
  const vista = vistaActual(), ss = secciones();
  const dentro = s => s[2].some(x => x[0] === vista);
  const num = n => n ? `<span class="nvN">${n}</span>` : "";
  const cuenta = s => s[0] === "hoy" ? PEND.length : 0;
  const boton = (s, dibujo) => `<button class="${dentro(s) ? "on" : ""}" data-nv="${s[2][0][0]}" data-sub="${s[2][0][2] || ""}">${dibujo ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${s[3]}"/></svg>` : ""}${e(s[1])}${num(cuenta(s))}</button>`;
  el("nvS").innerHTML = ss.map(s => boton(s)).join("") + (visible("cedulas") ? '<button class="nvHoja" data-nv="cedulas">Hoja digital</button>' : "");
  el("nvAb").innerHTML = ss.map(s => boton(s, true)).join("");
  const sec = ss.find(dentro);
  el("nvC").innerHTML = !sec || sec[2].length < 2 || vista === "cedulas" ? "" : sec[2].map(x =>
    `<button class="${x[0] === vista && (!x[2] || x[2] === subPagos) ? "on" : ""}" data-nv="${x[0]}" data-sub="${x[2] || ""}">${e(x[1])}${num(porPantalla(x))}</button>`).join("");
  el("nvRol").textContent = STAFF ? "STAFF · " + STAFF.nombre.toUpperCase() : "ADMIN";
  // El buscador y las temporadas pasadas son solo de Mauricio.
  el("nvQ").style.display = STAFF ? "none" : "";
}
function porPantalla(x){
  const de = { links: ["video", "puntos"], sanciones: ["sancion", "dictamen", "suplantacion"], minuta: ["minuta"], efectivo: ["casacas"] };
  if(x[2] === "jp") return PEND.filter(p => p.tipo === "pago").length;
  return PEND.filter(p => (de[x[0]] || []).indexOf(p.tipo) > -1).length;
}
function ir(v, sub){
  if(v === "pagos" && sub) subPagos = sub;
  irA(v);
  if(v === "pagos") pagosSubTab(subPagos);
  pintar();
}

/* ---------- Hoy: todo lo que está por resolver ---------- */
/* Mauricio: "esas cosas por resolver tienen que salir en la pantalla
   principal: el link, el link; la sanción, la sanción; la minuta, la minuta".
   El link solo aparece si el sistema no lo puso solo: se espera a que pase el
   día, porque la última revisión de YouTube es a la 1 a.m. */
let PEND = [], ABIERTO = "";
function pendientes(){
  const hoy = hoyLocal(), dia = f => String(f).slice(0, 10), salida = [];
  const listo = HOY.pedido && !HOY.cargando;
  if(puede("cedulas")) porCapturar().forEach(m => salida.push({ tipo: "resultado", et: "Resultado", t: m.local + " vs " + m.visit, d: fecha(m.fecha) + " · falta capturarlo", b: ["Capturar", "cedulas"] }));
  if(listo && puede("links")) CEDULAS.forEach(c => {
    const falta = !String(c.link || "").trim() && !c.sinVideo;
    if(c.totalPendientes > 0) salida.push({ tipo: "puntos", et: "Puntos", id: "c" + c.fila, t: c.local + " vs " + c.visit, d: fecha(c.fecha) + " · " + c.totalPendientes + " puntos sin jugador", abre: c, b: ["Asignar"] });
    else if(falta && dia(c.fecha) < hoy) salida.push({ tipo: "video", et: "Video", id: "c" + c.fila, t: c.local + " vs " + c.visit, d: fecha(c.fecha) + " · el sistema no encontró el video", abre: c, b: ["Poner link"] });
  });
  if(listo && puede("sanciones")){
    SANCIONES.filter(scPendienteReporte).forEach(s => salida.push({ tipo: "sancion", et: "Sanción", t: s.jugador || "", d: (s.equipo || "") + " · " + (STAFF ? "falta tu versión" : "nadie la ha descrito"), b: ["Escribir", "sanciones"] }));
    if(!STAFF) SANCIONES.filter(scPendienteDictamen).forEach(s => salida.push({ tipo: "dictamen", et: "Sanción", t: s.jugador || "", d: (s.equipo || "") + " · espera tu dictamen", b: ["Dictaminar", "sanciones"] }));
  }
  if(listo && puede("minuta") && HOY.minutas) mnPartidos().filter(p => !p.minuta && !porDefault(p)).forEach(p =>
    salida.push({ tipo: "minuta", et: "Minuta", t: p.local + " vs " + p.visit, d: fecha(p.fecha) + " · no tiene minuta", b: ["Ver", "minuta"] }));
  if(!STAFF && listo) SUPLANTACIONES.filter(x => x.estado === "Aplicada").forEach(x =>
    salida.push({ tipo: "suplantacion", et: "Suplantación", t: x.equipo + " · " + x.local + " vs " + x.visit, d: "la reportó " + x.reporto + ": " + (SUP_SANCIONA ? x.jugador + " (2) y " + x.capitan + " (1)" : x.jugador) + " · quedó por default", sup: x.id }));
  if(!STAFF && listo){
    PAGOS_JP.filter(p => String(p["Estado"]).trim() === "Pendiente").forEach(p =>
      salida.push({ tipo: "pago", et: "Pago", t: p["Equipo"] + " · " + pesos(p["Monto"]), d: "capturó " + (p["Capturó"] || ""), pago: p.__fila }));
    if(EF.cargado) EF.casacas.filter(c => c.forma === "Transferencia" && c.estado !== "Confirmado").forEach(c =>
      salida.push({ tipo: "casacas", et: "Casacas", t: c.equipo + " · " + pesos(c.monto), d: "transferencia por confirmar", casaca: c.id }));
  }
  return salida;
}
function porDefault(p){ return (p.ptsLocal === 20 && p.ptsVisit === 0) || (p.ptsLocal === 0 && p.ptsVisit === 20); }

function pintarHoy(){
  const caja = el("hoyCuerpo");
  if(!caja) return;
  if(CARGANDO){ caja.innerHTML = '<div class="empty-state">Cargando datos…</div>'; return; }
  PEND = pendientes();
  // Los badges viejos cuentan igual: los usan otras pantallas.
  const n = t => PEND.filter(p => t.indexOf(p.tipo) > -1).length;
  ponerBadge("badge-links", n(["video", "puntos"])); ponerBadge("badge-sanciones", n(["sancion", "dictamen", "suplantacion"]));
  ponerBadge("badge-pagos", n(["pago"])); ponerBadge("badge-efectivo", n(["casacas"]));
  // Las mismas tarjetas viven en Videos y puntos: dos con el mismo id se pisarían.
  if(ABIERTO && el("linksLista")) el("linksLista").innerHTML = "";
  const d = new Date(), hoy = hoyLocal();
  const deHoy = MATCHES.filter(m => String(m.fecha).slice(0, 10) === hoy).sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
  const fila = p => `<div class="nvF"><span class="nvTipo">${e(p.et)}</span><div class="x"><b>${e(p.t)}</b><small>${e(p.d)}</small></div>` +
    (p.pago !== undefined ? `<button class="nvB" data-pago="${p.pago}" data-que="rechazar">Rechazar</button><button class="nvB p" data-pago="${p.pago}" data-que="aprobar">Aprobar</button>`
      : p.sup !== undefined ? `<button class="nvB" data-sup="${e(p.sup)}" data-que="deshacer">Deshacer</button><button class="nvB p" data-sup="${e(p.sup)}" data-que="enterado">Enterado</button>`
      : p.casaca !== undefined ? `<button class="nvB p" data-casaca="${e(p.casaca)}">Ya llegó</button>`
      : p.abre ? `<button class="nvB p" data-abre="${p.id}">${ABIERTO === p.id ? "Cerrar" : p.b[0]}</button>`
      : `<button class="nvB p" data-nv="${p.b[1]}">${p.b[0]}</button>`) + "</div>" +
    (p.abre && ABIERTO === p.id ? `<div class="nvAbre">${tarjetaCedula(p.abre)}</div>` : "");
  const revisando = !HOY.pedido || HOY.cargando;
  let html = `<div class="nvH1">${STAFF ? "Hola, " + e(STAFF.nombre) : "Hoy"}</div><p class="nvSub">${_DIAS[d.getDay()]} ${d.getDate()} de ${_MESES[d.getMonth()]} · ${
    revisando ? "revisando lo pendiente…" : PEND.length ? (PEND.length === 1 ? "1 cosa por resolver" : PEND.length + " cosas por resolver") : "nada por resolver"}</p>`;
  html += `<div class="nvG"><div class="nvCaja${PEND.length ? " urg" : ""}"><h2>Por resolver</h2>${
    PEND.length ? PEND.map(fila).join("") : revisando ? '<div class="nvSub">Revisando…</div>' : '<div class="nvListo">Todo al día.</div>'}</div>`;
  if(puede("cedulas")) html += `<div class="nvCaja"><h2>Partidos de hoy</h2>${deHoy.length ? deHoy.map(m =>
    `<div class="nvF"><span class="hora">${e(horaCorta(m.hora))}</span><div class="x"><b>${e(m.local)} vs ${e(m.visit)}</b><small>${e(m.categoria || "")}</small></div></div>`).join("") +
    '<div style="padding-top:14px"><button class="nvB p" data-nv="cedulas">Abrir la hoja digital</button></div>' : '<div class="nvSub" style="padding-top:8px">Hoy no hay partidos.</div>'}</div>`;
  html += "</div>";
  if(!STAFF){
    const total = INSCRIPCIONES.reduce((s, i) => s + cuotaDe(i.equipo), 0), pagado = PAGOS.reduce((s, p) => s + montoDePago(p.monto), 0);
    html += `<div class="nvK"><div><b>${INSCRIPCIONES.length}</b><span>equipos inscritos</span></div><div><b>${Object.values(ROSTERS).reduce((s, r) => s + r.length, 0)}</b><span>jugadores</span></div>
      <div><b>${pesos(pagado)}</b><span>cobrado de ${pesos(total)}</span></div><div><b>${EF.cargado ? pesos(efNumeros().caja) : "—"}</b><span>efectivo con Juan</span></div></div>`;
  }else if(puede("pagos")){
    html += `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="nvB p" data-nv="casacas">Registrar casacas</button><button class="nvB p" data-nv="staffpagos">Registrar un pago</button></div>`;
  }
  caja.innerHTML = html;
  pintar();
}

/* ---------- buscador y ficha del equipo (solo Mauricio) ---------- */
const sinAc = t => aMayusSinAcentos(t);
function buscar(){
  const q = sinAc(el("nvBusca").value), r = el("nvR");
  if(q.length < 2){ r.classList.remove("ab"); return; }
  const eqs = EQUIPOS.filter(x => sinAc(x).includes(q)).slice(0, 6);
  const jug = [];
  Object.keys(ROSTERS).forEach(eq => ROSTERS[eq].forEach(j => { if(jug.length < 6 && sinAc(j).includes(q)) jug.push([j, eq]); }));
  const pant = [];
  secciones().forEach(s => s[2].forEach(x => { if(pant.length < 4 && sinAc(x[1]).includes(q)) pant.push([x, s[1]]); }));
  r.innerHTML = eqs.map(x => `<button data-eq="${e(x)}"><b>${e(x)}</b><small>${e(CATEGORIA_POR_EQUIPO[x] || "")}</small></button>`).join("") +
    jug.map(x => `<button data-eq="${e(x[1])}"><b>${e(x[0])}</b><small>Jugador de ${e(x[1])}</small></button>`).join("") +
    pant.map(x => `<button data-nv="${x[0][0]}" data-sub="${x[0][2] || ""}"><b>${e(x[0][1])}</b><small>Pantalla en ${e(x[1])}</small></button>`).join("") ||
    '<small style="display:block;padding:10px 18px">Nada con ese nombre.</small>';
  r.classList.add("ab");
}
function ficha(eq){
  const i = INSCRIPCIONES.find(x => x.equipo === eq) || {}, cuota = cuotaDe(eq);
  const pagos = PAGOS.filter(p => p.equipo === eq), pagado = pagos.reduce((s, p) => s + montoDePago(p.monto), 0);
  const res = RESULTADOS.filter(r => r.local === eq || r.visit === eq);
  const g = res.filter(r => (r.local === eq) === (r.ptsLocal > r.ptsVisit)).length;
  const caps = String(i.capSub || "").split("/").map((c, k) => {
    const tel = c.replace(/\D/g, "").slice(-10), nom = c.replace(/[\d+()\-.]/g, " ").replace(/\s+/g, " ").trim();
    return nom ? `<li><span><b>${e(aMayusSinAcentos(nom))}</b><br><small>${k ? "Sub-capitán" : MARCA.capitan}${tel.length === 10 ? " · " + tel : ""}</small></span>${tel.length === 10 ? `<a class="nvB" style="text-decoration:none;color:#111;align-self:center" target="_blank" rel="noopener" href="https://wa.me/52${tel}">WhatsApp</a>` : ""}</li>` : "";
  }).join("");
  const link = i.codigo ? linkDeEquipo(i.codigo) : "";
  const prox = MATCHES.filter(m => (m.local === eq || m.visit === eq) && String(m.fecha).slice(0, 10) >= hoyLocal()).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))[0];
  el("nvPC").innerHTML = `<button class="nvX" data-cerrar aria-label="Cerrar">×</button><div class="nvH1" style="font-size:36px">${e(eq)}</div>
    <p class="nvSub">${e(CATEGORIA_POR_EQUIPO[eq] || i.categoria || "")}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${link ? `<button class="nvB p" data-copia="${e(link)}">Copiar link del equipo</button>` : ""}<button class="nvB" data-nv="pagos" data-sub="equipos">Ver pagos</button></div>
    <div class="nvK"><div><b>${(ROSTERS[eq] || []).length}</b><span>jugadores</span></div><div><b>${cuota ? pesos(pagado) : "—"}</b><span>pagado</span></div><div><b>${cuota ? pesos(Math.max(0, cuota - pagado)) : "—"}</b><span>debe</span></div><div><b>${res.length ? g + "-" + (res.length - g) : "—"}</b><span>ganados y perdidos</span></div></div>
    ${prox ? `<p class="nvSub" style="margin:0">Siguiente partido: <b>${e(fecha(prox.fecha))} ${e(horaCorta(prox.hora))}</b> vs ${e(prox.local === eq ? prox.visit : prox.local)}</p>` : ""}
    <h2>Contacto</h2><ul>${caps || "<li>Sin datos.</li>"}</ul>
    <h2>Pagos</h2><ul>${pagos.map(p => `<li><span>${e(p.fecha)} <small>${e(p.metodoPago || "")}</small></span><b>${pesos(montoDePago(p.monto))}</b></li>`).join("") || "<li>Todavía no hay pagos.</li>"}</ul>
    <h2>Jugadores</h2><ul>${(ROSTERS[eq] || []).map(j => jugadorDeFicha(eq, j)).join("") || "<li>Todavía no hay jugadores.</li>"}</ul>`;
  el("nvP").classList.add("ab");
}
/* Cada jugador en la ficha: su trayectoria y el cambio de equipo (Mauricio,
   7 dic 2026). Ya no se puede inscribir en dos equipos; si pide cambiarse
   por WhatsApp, aquí se hace y queda anotado en "Cambios de Equipo". */
function jugadorDeFicha(eq, j){
  const tray = TRAYECTORIAS[eq + "|" + j] || [];
  const otros = EQUIPOS.filter(x => x !== eq).sort();
  return `<li style="display:block"><b>${e(j)}</b>${tray.map(l => `<br><small>${e(l)}</small>`).join("")}
    <br><select class="nvB" data-cambia="${e(j)}" data-de="${e(eq)}" style="margin-top:6px;padding:6px 8px" aria-label="Cambiar de equipo a ${e(j)}">
      <option value="">Cambiar de equipo…</option>${otros.map(x => `<option>${e(x)}</option>`).join("")}</select></li>`;
}
async function cambiarDeEquipo(sel){
  const a = sel.value, j = sel.dataset.cambia, de = sel.dataset.de;
  if(!a) return;
  if(!confirm(`¿Pasar a ${j} de ${de} a ${a}? Queda anotado en su trayectoria.`)){ sel.value = ""; return; }
  sel.disabled = true;
  try{
    await moverJugadorDeEquipo(de, j, a);
    ROSTERS[de] = (ROSTERS[de] || []).filter(x => x !== j);
    (ROSTERS[a] = ROSTERS[a] || []).push(j);
    const hoy = new Date(), corto = hoy.getDate() + " " + ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"][hoy.getMonth()];
    const antes = TRAYECTORIAS[de + "|" + j] || [];
    delete TRAYECTORIAS[de + "|" + j];
    const actual = (TEMPORADAS && TEMPORADAS.actual) || "";
    TRAYECTORIAS[a + "|" + j] = antes.length && antes[0].indexOf(actual) === 0
      ? [antes[0] + " → " + a + " (" + corto + ")"].concat(antes.slice(1))
      : [actual + " · " + de + " → " + a + " (" + corto + ")"].concat(antes);
    ficha(de);
  }catch(err){
    alert("No se pudo: " + (err && err.message ? err.message : err));
    sel.disabled = false; sel.value = "";
  }
}
function cerrar(){ el("nvP").classList.remove("ab"); }

async function clic(ev){
  const c = s => ev.target.closest(s);
  let x;
  if(!c("#nvQ")) el("nvR").classList.remove("ab");
  if(ev.target.id === "nvP" || c("[data-cerrar]")) return cerrar();
  if((x = c("[data-eq]")) && (c("#nvR") || c("#nvP"))){ el("nvR").classList.remove("ab"); el("nvBusca").value = ""; return ficha(x.dataset.eq); }
  if(x = c("[data-copia]")){ try{ await navigator.clipboard.writeText(x.dataset.copia); x.textContent = "Copiado"; }catch(_){ prompt("Copia el link:", x.dataset.copia); } return; }
  if(x = c("[data-nv]")){ cerrar(); el("nvR").classList.remove("ab"); el("nvBusca").value = ""; return ir(x.dataset.nv, x.dataset.sub); }
  if(x = c("[data-abre]")){ ABIERTO = ABIERTO === x.dataset.abre ? "" : x.dataset.abre; return pintarHoy(); }
  if(x = c("[data-pago]")){ await resolverPagoJP(Number(x.dataset.pago), x.dataset.que); return pintarHoy(); }
  if(x = c("[data-sup]")){ await supResolver(x.dataset.sup, x.dataset.que); return pintarHoy(); }
  if(x = c("[data-casaca]")){ await efConfirmar(x.dataset.casaca); return pintarHoy(); }
}

/* ---------- se engancha en lo de siempre ---------- */
renderHoy = pintarHoy;
const cargarHoyDeAntes = cargarHoy;
cargarHoy = async function(){
  await cargarHoyDeAntes();
  if(!puede("minuta")) return;
  /* Aparte y al final: la minuta trae jugada por jugada y es lo más pesado. */
  try{
    const d = await postAppsScript({ action: "leerMinutas", clave: CONFIG.adminPassword });
    MINUTAS = d.minutas || []; HOY.minutas = true;
    if(vistaActual() === "hoy") pintarHoy();
  }catch(_){ HOY.minutas = false; }
};
const cargarCedulasDeAntes = cargarCedulas;
cargarCedulas = async function(){
  await cargarCedulasDeAntes();
  if(vistaActual() === "hoy"){ if(el("linksLista")) el("linksLista").innerHTML = ""; pintarHoy(); }
};
const pintarTemporadaDeAntes = pintarTemporada;
pintarTemporada = function(){
  pintarTemporadaDeAntes();
  if(STAFF || !TEMPORADAS || !TEMPORADAS.pasadas.length) return;
  const s = el("nvTemp"), actual = TEMPORADA_VISTA || TEMPORADAS.actual;
  s.innerHTML = [TEMPORADAS.actual].concat(TEMPORADAS.pasadas).map(t => `<option${t === actual ? " selected" : ""}>${e(t)}</option>`).join("");
  s.style.display = "";
  el("nvPas").textContent = "Estás viendo " + actual.toUpperCase() + ": solo consulta, aquí no se guarda nada.";
  document.body.classList.toggle("nv-pasada", !!TEMPORADA_VISTA);
};
/* Las dos puertas de "volver a pintar" usan el nombre renderHoy, que ya es el
   nuevo; el título de cada pestaña vieja se queda. */
armar();
pintar();
window.NV = { actualizar, pendientes, pintarHoy, secciones, ficha, ir };
})();
