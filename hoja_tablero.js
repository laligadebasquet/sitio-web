/* =====================================================================
   hoja_tablero.js — Reloj de juego y tablero fisico para la hoja digital
   (Mauricio, 2026-12-02). Archivo APARTE de admin.html a proposito: otras
   sesiones editan admin.html todo el tiempo y esto se engancha desde fuera,
   envolviendo funciones globales de la hoja (hdRender, hdTiempoFuera,
   hdSeleccionarCuarto, hdArrancarReloj). Para quitarlo basta con quitar su
   <script>; la hoja queda exactamente como estaba.

   Lo que hace:
   - Reloj de juego en la barra de arriba (10:00 por cuarto, 5:00 por tiempo
     extra), INICIAR/DETENER, flechas de posesion, chicharra y ajustar.
   - Tiempo fuera: al marcarlo en la hoja el reloj se detiene solo y arranca
     una cuenta de 1:00 que tambien se ve en el tablero.
   - Medio tiempo: al acabar el 2o cuarto arranca sola una cuenta de 3:00.
   - Fin de cuarto: chicharra y pregunta si pasa al siguiente. Con empate al
     final del 4o (o de un tiempo extra) ofrece tiempo extra de 5:00.
   - BONUS desde la 4a falta de equipo (pedido de Mauricio). En el tablero
     se ve el numero de faltas con tope en 5, no la palabra BONUS.
   - Quita el aviso de los 12:30 (con reloj de verdad ya no tiene caso).
   - Manda todo a los tableros por la caja USB de Reynaldo (WebUSB en la
     tableta Android, Web Serial en computadora). Sin caja la hoja funciona
     igual que siempre.

   DOS MODOS (Mauricio, 2026-12-02): antes de cada partido la mesa elige en
   "Antes de empezar" entre "Sin reloj (como siempre)" y "Con reloj y
   tablero". Sin reloj, este archivo no hace NADA: la hoja queda igual que
   antes (control fisico, aviso de los 12:30, BONUS como estaba). Es el plan
   B por si la caja no esta lista o falla. Se recuerda por partido y la
   ultima eleccion queda como la de la siguiente vez.

   El formato del mensaje es confidencial del fabricante y este repo es
   publico: NO vive aqui. Lo entrega Apps Script (accion leerFormatoTablero,
   Propiedad del script TABLERO_FORMATO) solo con clave de admin o staff, y
   se guarda copia en la tableta para gimnasios sin internet.
   ===================================================================== */
(function(){
'use strict';
if (typeof window.hdRender !== 'function') return;   // no es la hoja digital

var F = null;   // formato; sin el no se manda nada
var D = function(n){ return String(n); };

function formatoValido(f){
  return !!(f && f.v === 1 && f.baud > 0 && Array.isArray(f.pre) && Array.isArray(f.post) && Array.isArray(f.orden) &&
    f.orden.length && typeof f.vacio === 'string' && f.reloj && f.relojMin && f.flecha && Array.isArray(f.chich) && f.chich.length === 2);
}
function relojChars(ms, f){
  // A B = minutos, C D = segundos, E = decimas, _ = apagado. Redondea hacia
  // arriba, como SCB: el 0 solo aparece cuando de verdad se acabo.
  ms = Math.max(0, ms);
  var dec = Math.ceil(ms / 100), corto = dec < 600;
  var seg = corto ? Math.floor(dec / 10) : Math.ceil(ms / 1000);
  var m = Math.min(99, Math.floor(seg / 60)), ss = seg % 60;
  var v = { A: m >= 10 ? D(Math.floor(m / 10)) : f.vacio, B: D(m % 10),
            C: corto && ss < 10 ? f.vacio : D(Math.floor(ss / 10)), D: D(ss % 10), E: D(dec % 10), _: f.vacio };
  return (corto ? f.relojMin : f.reloj).split('').map(function(c){ return v[c]; }).join('');
}
function rellenar(n, ancho, max, f){
  var t = String(Math.max(0, Math.min(max, n | 0)));
  while (t.length < ancho) t = f.vacio + t;
  return t;
}
function trama(st, f){
  var campo = {
    reloj: function(){ return relojChars(st.ms, f); },
    r24: function(){ return st.r24 == null ? f.vacio + f.vacio : rellenar(st.r24, 2, 99, f); },
    sL: function(){ return rellenar(st.sL, 3, 199, f); }, sV: function(){ return rellenar(st.sV, 3, 199, f); },
    fL: function(){ return rellenar(st.fL, 1, 9, f); }, fV: function(){ return rellenar(st.fV, 1, 9, f); },
    per: function(){ return rellenar(st.per, 1, 9, f); },
    flecha: function(){ return f.flecha[st.flecha] || f.flecha['0']; },
    chich: function(){ return f.chich[st.chich ? 1 : 0]; }
  };
  var txt = f.orden.map(function(k){ return campo[k](); }).join('');
  return new Uint8Array(f.pre.concat(txt.split('').map(function(c){ return c.charCodeAt(0); }), f.post));
}
var FILTROS = [{ vendorId: 0x1A86 }, { vendorId: 0x0403 }];   // CH340, FTDI
var puertos = [];   // { nombre, escribir(bytes), cerrar() }

function hex(n){ return ('000' + n.toString(16).toUpperCase()).slice(-4); }

async function abrirWebSerial(){
  var port = await navigator.serial.requestPort({ filters: FILTROS.map(function(f){ return { usbVendorId: f.vendorId }; }) });
  await port.open({ baudRate: F.baud, dataBits: 8, parity: 'none', stopBits: 1, flowControl: 'none' });
  var info = port.getInfo ? port.getInfo() : {};
  var w = port.writable.getWriter();
  return {
    nombre: chipNombre(info.usbVendorId) + ' (Web Serial)',
    escribir: function(b){ return w.write(b); },
    cerrar: async function(){ try { w.releaseLock(); } catch(e){} try { await port.close(); } catch(e){} }
  };
}

function chipNombre(v){ return v === 0x1A86 ? 'CH340 · cable largo' : v === 0x0403 ? 'FTDI · cable corto' : 'USB ' + (v ? hex(v) : '?'); }

async function abrirWebUSB(){
  var dev = await navigator.usb.requestDevice({ filters: FILTROS });
  await dev.open();
  if (dev.configuration === null) await dev.selectConfiguration(1);
  var itf = dev.configuration.interfaces[0];
  await dev.claimInterface(itf.interfaceNumber);
  var eps = itf.alternate.endpoints;
  var epOut = eps.find(function(e){ return e.direction === 'out' && e.type === 'bulk'; });
  if (!epOut) throw new Error('La caja no tiene salida bulk');
  var vOut = function(req, value, index){
    return dev.controlTransferOut({ requestType: 'vendor', recipient: 'device', request: req, value: value, index: index });
  };
  var vIn = function(req, value, index, len){
    return dev.controlTransferIn({ requestType: 'vendor', recipient: 'device', request: req, value: value, index: index }, len);
  };

  if (dev.vendorId === 0x1A86){
    // CH340/CH341, secuencia de Ch34xSerialDriver.initialize().
    var factor = Math.floor(1532620800 / F.baud), div = 3;
    while (factor > 0xFFF0 && div > 0){ factor >>= 3; div--; }
    factor = 0x10000 - factor;
    var baud = async function(){ await vOut(0x9A, 0x1312, (factor & 0xFF00) | div | 0x80); await vOut(0x9A, 0x0F2C, factor & 0xFF); };
    await vIn(0x5F, 0, 0, 2);
    await vOut(0xA1, 0, 0);
    await baud();
    await vIn(0x95, 0x2518, 0, 2);
    await vOut(0x9A, 0x2518, 0x00C3);        // RX + TX + 8 bits, sin paridad, 1 stop
    await vIn(0x95, 0x0706, 0, 2);
    await vOut(0xA1, 0x501F, 0xD90A);
    await baud();
    await vOut(0xA4, ~((1 << 5) | (1 << 6)) & 0xFFFF, 0);   // DTR y RTS prendidos
  } else if (dev.vendorId === 0x0403){
    // FTDI (FT232R), órdenes SIO. El divisor lleva la fracción en octavos.
    var oct = Math.round(24000000 / F.baud), frac = [0, 3, 2, 4, 1, 5, 6, 7][oct & 7];
    var idx = itf.interfaceNumber + 1;
    await vOut(0, 0, idx);                   // reset
    await vOut(2, 0, idx);                   // sin control de flujo
    await vOut(3, (oct >> 3) | ((frac & 3) << 14), frac >> 2);   // velocidad
    await vOut(4, 0x0008, idx);              // 8 bits, sin paridad, 1 stop
    await vOut(1, 0x0303, idx);              // DTR y RTS prendidos
  }
  return {
    nombre: chipNombre(dev.vendorId) + ' (WebUSB)',
    escribir: function(b){ return dev.transferOut(epOut.endpointNumber, b); },
    cerrar: async function(){ try { await dev.close(); } catch(e){} }
  };
}


/* =====================================================================
   3) FORMATO: de Apps Script (con clave) y copia en la tableta
   ===================================================================== */
var COPIA = 'hdTablero.formato', pidiendo = false, ultimoIntento = 0, motivoFormato = '';
try { var c0 = JSON.parse(localStorage.getItem(COPIA) || 'null'); if (formatoValido(c0)) F = c0; } catch(e){}
// Por que no hay formato, en palabras de la mesa (2026-12-17: en la Compaq solo
// salia "todavia no llega" y no se sabia la causa). Lo que dice Apps Script se
// traduce; cualquier otra cosa se muestra tal cual.
function traducirMotivo(m){
  m = String(m || '');
  if (/no autorizado/i.test(m)) return 'El servidor no reconoce tu sesión (¿se bloqueó la hoja?). Escribe tu clave otra vez y toca Conectar.';
  if (/no le toca/i.test(m)) return m + ' Pide que le den permiso de cédulas, o entra con la clave de admin.';
  if (/TABLERO_FORMATO/.test(m)) return 'Falta la configuración del tablero en el servidor (propiedad TABLERO_FORMATO). Avísale a Mauricio.';
  if (/failed to fetch|network|HTTP|contactar|load failed/i.test(m)) return 'No hubo respuesta del servidor (internet). Toca Conectar otra vez.';
  return 'No llegó la configuración: ' + m;
}
// forzar = lo pide aunque haya pedido hace poco (cada toque en Conectar vuelve a intentar).
function pedirFormato(forzar){
  // Se pide antes de conectar porque Chrome solo deja abrir la ventana de la
  // caja dentro del toque; si primero esperaramos a internet, se pierde.
  if (pidiendo || typeof postAppsScript !== 'function') return;
  if (!forzar && Date.now() - ultimoIntento < 60000) return;
  var hayClave = (typeof CONFIG !== 'undefined' && CONFIG.adminPassword) || (typeof STAFF !== 'undefined' && STAFF && STAFF.clave);
  if (!hayClave){ motivoFormato = 'Tu sesión no tiene la clave (¿se bloqueó la hoja?). Escribe tu clave y toca Conectar otra vez.'; return; }
  pidiendo = true; ultimoIntento = Date.now(); motivoFormato = '';
  postAppsScript({ action: 'leerFormatoTablero', clave: CONFIG.adminPassword }).then(function(d){
    var t = d && d.formato, f = null;
    try { f = JSON.parse(t); } catch(e){}
    if (formatoValido(f)){ F = f; motivoFormato = ''; try { localStorage.setItem(COPIA, t); } catch(e){} pintar(); if (forzar) aviso('Listo: llegó la configuración del tablero. Toca Conectar.'); }
    else motivoFormato = 'La configuración del tablero llegó incompleta del servidor. Avísale a Mauricio.';
  }).catch(function(e){ motivoFormato = traducirMotivo(e && e.message); }).then(function(){
    pidiendo = false;
    if (forzar && !F) aviso(motivoFormato || 'No llegó la configuración del tablero. Toca Conectar otra vez.');
  });
}

/* =====================================================================
   4) RELOJ DEL PARTIDO
   Uno por partido (HD.clave), guardado en la tableta para que recargar la
   pagina no lo pierda. "esp" = cuenta especial que se ve en el tablero en
   lugar del reloj de juego: 'tf' (tiempo fuera, 1:00) o 'medio' (3:00).
   ===================================================================== */
var TF_MS = 60000, MEDIO_MS = 180000, CHICH_MS = 1500, TOPE_FALTAS = 5, BONUS_DESDE = 4;
var R = null, claveR = null, chich = false, chichHasta = 0, ultimoEnvio = 0, enviando = false, pendiente = false;
var avisoFin = null;   // {tipo, c} del aviso de fin de cuarto en pantalla

/* ---------- Modo del partido ---------- */
function llaveModo(){ return 'hdTablero.usar.' + (HD && HD.clave ? HD.clave : 'x'); }
function activo(){
  if (!HD) return false;
  try {
    var v = localStorage.getItem(llaveModo());
    if (v === null) v = localStorage.getItem('hdTablero.usarUltimo');
    return v === '1';
  } catch(e){ return false; }
}
function elegirModo(si){
  try { localStorage.setItem(llaveModo(), si ? '1' : '0'); localStorage.setItem('hdTablero.usarUltimo', si ? '1' : '0'); } catch(e){}
  if (si) hdApagarReloj(); else if (HD && HD.cuarto && !HD.cerrado) orig.arrancar();
  window.hdRender();
}

function largo(c){ return c <= HD_CUARTOS ? 600000 : 300000; }
function nuevoR(){ return { ms: largo(HD && HD.cuarto ? HD.cuarto : 1), corre: false, finEn: 0, per: HD ? HD.cuarto : 0,
                            esp: null, espMs: 0, espCorre: false, espFin: 0, flecha: 0 }; }
function llave(){ return 'hdTablero.reloj.' + (HD && HD.clave ? HD.clave : 'x'); }
function asegurarR(){
  var k = HD ? llave() : null;
  if (k === claveR && R) return R;
  claveR = k; avisoFin = null; R = null;
  if (k){ try { var g = JSON.parse(localStorage.getItem(k) || 'null'); if (g && typeof g.ms === 'number') R = g; } catch(e){} }
  if (!R) R = nuevoR();
  return R;
}
function guardar(){ if (R && claveR){ try { localStorage.setItem(claveR, JSON.stringify(R)); } catch(e){} } }
function msJuego(){ return R.corre ? Math.max(0, R.finEn - Date.now()) : R.ms; }
function msEsp(){ return R.espCorre ? Math.max(0, R.espFin - Date.now()) : R.espMs; }
function msTablero(){ return R.esp ? msEsp() : msJuego(); }
function pararJuego(){ if (R.corre){ R.ms = msJuego(); R.corre = false; } }
function arrancarJuego(){ if (!R.corre && R.ms > 0){ R.corre = true; R.finEn = Date.now() + R.ms; } }
function empezarEsp(tipo, ms){ R.esp = tipo; R.espMs = ms; R.espCorre = true; R.espFin = Date.now() + ms; }
function acabarEsp(){ R.esp = null; R.espCorre = false; R.espMs = 0; }
function fmt(ms){   // como el control de UDEM: MM:SS; con menos de 1 min, SS.d
  ms = Math.max(0, ms);
  var d = Math.ceil(ms / 100);
  if (d < 600) return (Math.floor(d / 10) < 10 ? '0' : '') + Math.floor(d / 10) + '.' + (d % 10);
  var t = Math.ceil(ms / 1000), m = Math.floor(t / 60), s = t % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}
function faltasTablero(lado){ return Math.min(TOPE_FALTAS, HD && HD.cuarto ? hdFaltasEquipoCuarto(HD, lado, HD.cuarto) : 0); }
function chicharra(){ chich = true; chichHasta = Date.now() + CHICH_MS; enviar(true); }

/* ---------- Envio al tablero ---------- */
function enviar(forzar){
  if (!puertos.length || !F || !HD) return Promise.resolve();
  if (enviando){ if (forzar) pendiente = true; return Promise.resolve(); }
  if (!forzar && Date.now() - ultimoEnvio < 190) return Promise.resolve();
  enviando = true;
  return (async function(){
    do {
      pendiente = false; ultimoEnvio = Date.now();
      var bytes = trama({ ms: msTablero(), r24: null, sL: hdTotal(HD, 'local'), sV: hdTotal(HD, 'visit'),
                          fL: faltasTablero('local'), fV: faltasTablero('visit'), per: Math.max(1, HD.cuarto || 1),
                          flecha: R.flecha, chich: chich }, F);
      window.__hdtUltima = bytes;
      for (var i = 0; i < puertos.length; i++){
        try { await puertos[i].escribir(bytes); }
        catch(e){ aviso('Falló al mandar al tablero: ' + e.message); }
      }
    } while (pendiente);
    enviando = false;
  })();
}

/* ---------- Conectar / desconectar la caja ---------- */
var tieneSerial = !!navigator.serial, tieneUSB = !!navigator.usb;
/* 17 dic 2026: en la Compaq, Chrome estaba en "Version para computadora" y
   su navegador se presenta como Linux de escritorio, sin "Android". La hoja
   abria primero la ventana de puerto en serie, que en Android no ve la caja,
   y habia que Cancelar y tocar Conectar otra vez. Ahora: Linux con pantalla
   tactil (y no Chromebook) cuenta como Android, y ademas se recuerda el
   camino que si conecto en esta tableta y se usa primero la proxima vez. */
var ua = navigator.userAgent || '';
var esAndroid = /Android/i.test(ua) ||
  (/Linux/i.test(ua) && !/CrOS/i.test(ua) && (navigator.maxTouchPoints || 0) > 0);
var orden = (esAndroid ? ['usb', 'serial'] : ['serial', 'usb']).filter(function(m){ return m === 'usb' ? tieneUSB : tieneSerial; });
var MODO_KEY = 'hdTablero.modo';
try {
  var modoBueno = localStorage.getItem(MODO_KEY);
  if (modoBueno && orden.indexOf(modoBueno) > 0){ orden.splice(orden.indexOf(modoBueno), 1); orden.unshift(modoBueno); }
} catch(e){}
async function conectar(){
  if (!orden.length){ aviso('Este navegador no puede hablar con la caja. Usa Chrome en la tableta.'); return; }
  if (!F){
    pedirFormato(true);
    aviso(motivoFormato && !pidiendo ? motivoFormato : 'Pidiendo la configuración del tablero al servidor… (solo la primera vez, con internet)');
    return;
  }
  var modo = orden[0], p = null;
  try { p = modo === 'usb' ? await abrirWebUSB() : await abrirWebSerial(); }
  catch(e){
    var otro = orden.length > 1; if (otro) orden.push(orden.shift());
    aviso((e && e.name === 'NotFoundError' ? 'No se escogió ninguna caja' : 'No se conectó: ' + (e && e.message)) + (otro ? '. Toca Conectar otra vez.' : ''));
    return;
  }
  try { localStorage.setItem(MODO_KEY, modo); } catch(e){}
  puertos.push(p); aviso('Tablero conectado'); pintar(); enviar(true);
}
async function desconectar(){
  // Chicharra en 0 antes de soltar la caja: un "1" se queda pitando (16 nov).
  chich = false; await enviar(true);
  for (var i = 0; i < puertos.length; i++) await puertos[i].cerrar();
  puertos = []; pintar(); aviso('Tablero desconectado');
}

/* ---------- Ganchos en la hoja ---------- */
var orig = { render: window.hdRender, cuarto: window.hdSeleccionarCuarto, tf: window.hdTiempoFuera, arrancar: window.hdArrancarReloj };

// Con reloj no hace falta el aviso de los 12:30; sin reloj se queda igual.
window.hdArrancarReloj = function(){ if (activo()) hdApagarReloj(); else orig.arrancar.apply(this, arguments); };
if (activo()) hdApagarReloj();

window.hdSeleccionarCuarto = function(c){
  if (!activo()) return orig.cuarto.apply(this, arguments);
  var antes = HD ? HD.cuarto : 0, maxAntes = HD ? HD.cuartoMax : 0;
  if (HD) asegurarR();
  if (R && R.corre && HD && c !== antes){ aviso('Detén el reloj antes de cambiar de periodo'); return; }
  orig.cuarto.apply(this, arguments);
  if (!HD || HD.cuarto === antes) return;
  asegurarR();
  if (HD.cuarto > maxAntes || R.per !== HD.cuarto){
    // Periodo nuevo: reloj listo (10:00 o 5:00 en tiempo extra) y sin cuentas.
    R.ms = largo(HD.cuarto); R.corre = false; R.per = HD.cuarto;
    if (R.esp === 'medio' || R.esp === 'tf') acabarEsp();
  }
  avisoFin = null; guardar(); window.hdRender(); enviar(true);
};

window.hdTiempoFuera = function(lado){
  if (!activo()) return orig.tf.apply(this, arguments);
  var antes = HD ? JSON.stringify(HD.tiemposFuera) : '';
  orig.tf.apply(this, arguments);
  if (!HD || JSON.stringify(HD.tiemposFuera) === antes) return;   // no se pidio (tope, sin cuarto)
  asegurarR(); pararJuego(); empezarEsp('tf', TF_MS);
  guardar(); window.hdRender(); enviar(true);
};

window.hdRender = function(){
  orig.render.apply(this, arguments);
  try { decorar(); } catch(e){ console.warn('hoja_tablero:', e); }
  // Toda accion de la hoja (canasta, falta, cuarto) termina en hdRender: se
  // manda al tablero en ese momento, no al siguiente segundo.
  if (HD && !HD.cerrado && activo()) enviar(true);
};

/* ---------- Botones ---------- */
var acciones = {
  inicio: function(){
    if (!HD || !HD.cuarto){ alert('Primero selecciona el periodo en el que va el partido.'); return; }
    if (R.corre){ pararJuego(); }
    else if (R.esp === 'medio'){ acabarEsp(); window.hdSeleccionarCuarto(3); asegurarR(); arrancarJuego(); }
    else {
      if (R.esp === 'tf') acabarEsp();
      if (R.ms <= 0){ aviso('Se acabó el periodo: pasa al siguiente.'); return; }
      arrancarJuego();
    }
    guardar(); pintar(); enviar(true);
  },
  flecha: function(l){ R.flecha = R.flecha === l ? 0 : l; guardar(); pintar(); enviar(true); },
  chich: function(){ chicharra(); },
  ajustar: function(){
    var t = window.prompt('Tiempo del reloj (por ejemplo 7:42, 742 o 5):', fmt(msJuego()));
    if (t == null) return;
    t = String(t).trim().replace(/[.,\s]/g, ':');
    var m = t.match(/^(\d{1,2}):(\d{2})$/) || (t.match(/^(\d{1,2})$/) ? [t, t, '00'] : null) || t.match(/^(\d{1,2})(\d{2})$/);
    if (!m || +m[2] > 59){ alert('Escribe el tiempo como MM:SS'); return; }
    pararJuego(); R.ms = (+m[1] * 60 + +m[2]) * 1000; guardar(); pintar(); enviar(true);
  },
  finEsp: function(){ var era = R.esp; acabarEsp(); guardar(); if (era === 'medio') preguntarSiguiente(2); pintar(); enviar(true); },
  caja: function(){ if (puertos.length && window.confirm('¿Desconectar el tablero?')) desconectar(); },
  conectar: function(){ conectar(); },
  modo: function(v){ elegirModo(v === '1'); },
  siPasar: function(){ var a = avisoFin; avisoFin = null; if (a) window.hdSeleccionarCuarto(a.sig); pintar(); },
  noPasar: function(){ avisoFin = null; pintar(); }
};
document.addEventListener('click', function(e){
  var b = e.target.closest && e.target.closest('[data-hdt]');
  if (!b) return;
  e.preventDefault();
  var a = b.getAttribute('data-hdt').split(':');
  if (acciones[a[0]]) acciones[a[0]](a[1]);
});

/* ---------- Fin de cuarto, medio tiempo y tiempo extra ---------- */
function preguntarSiguiente(c){
  var sig = c + 1, max = HD_CUARTOS + HD_MAX_EXTRAS;
  if (c < HD_CUARTOS) avisoFin = { c: c, sig: sig, txt: 'Fin del ' + hdNombrePeriodo(c).toLowerCase(), q: '¿Pasamos al ' + hdNombrePeriodo(sig).toLowerCase() + '? (reloj a 10:00 y faltas en 0)' };
  else if (hdTotal(HD, 'local') === hdTotal(HD, 'visit') && sig <= max)
    avisoFin = { c: c, sig: sig, txt: 'Empate ' + hdTotal(HD, 'local') + '-' + hdTotal(HD, 'visit'), q: '¿Jugamos ' + hdNombrePeriodo(sig).toLowerCase() + ' de 5:00?' };
  else avisoFin = { c: c, sig: 0, txt: 'Fin del partido', q: 'Revisa el marcador y cierra el partido como siempre.' };
}
function finDeCuarto(){
  var c = HD.cuarto;
  chicharra();
  if (c === 2){ empezarEsp('medio', MEDIO_MS); avisoFin = null; }   // medio tiempo: 3:00 solos
  else preguntarSiguiente(c);
  guardar(); pintar(); enviar(true);
}

function tic(){
  if (!HD || HD.cerrado || !(typeof hdYaInicio === 'function' && hdYaInicio()) || !activo()) return;
  asegurarR();
  if (R.corre && msJuego() <= 0){ R.corre = false; R.ms = 0; finDeCuarto(); }
  if (R.esp && R.espCorre && msEsp() <= 0){
    var era = R.esp; acabarEsp(); chicharra(); guardar();
    if (era === 'medio') preguntarSiguiente(2);
    pintar();
  }
  if (chich && Date.now() >= chichHasta){ chich = false; enviar(true); }
  var n = document.querySelector('.hdt-reloj');
  if (n){ var t = fmt(msTablero()); if (n.textContent !== t) n.textContent = t; n.classList.toggle('ultimo', !R.esp && msJuego() < 60000); }
  if (R.corre || R.espCorre || chich) enviar(false); else if (Date.now() - ultimoEnvio > 1000) enviar(true);
}
setInterval(tic, 50);
document.addEventListener('visibilitychange', function(){ if (document.hidden && chich){ chich = false; enviar(true); } });
window.addEventListener('pagehide', function(){ if (chich){ chich = false; enviar(true); } });

/* ---------- Pintar ---------- */
function pintar(){ if (typeof hdRender === 'function') window.hdRender(); }
function decorar(){
  var m0 = document.querySelector('.hdt-modal'); if (m0 && !activo()) m0.remove();
  // Pantalla "Antes de empezar": la mesa elige el modo.
  var previo = document.querySelector('.hd-previo-btns');
  if (previo && HD && !HD.cerrado && !document.querySelector('.hdt-modo')){
    var si = activo(), d = document.createElement('div');
    d.className = 'hdt-modo';
    d.innerHTML = '<div class="hdt-modo-tit">¿Cómo se lleva el tiempo?</div>' +
      '<div class="hdt-modo-btns"><button class="hdt-op' + (si ? '' : ' on') + '" data-hdt="modo:0">Sin reloj<small>Control físico, como siempre</small></button>' +
      '<button class="hdt-op' + (si ? ' on' : '') + '" data-hdt="modo:1">⏱ Con reloj y tablero<small>Reloj en la hoja y la caja USB</small></button></div>';
    previo.parentNode.insertBefore(d, previo);
  }
  if (!activo()) return;
  var bar = document.querySelector('.hd-bf-periodos');
  if (!bar || !HD || HD.cerrado) return;
  asegurarR(); pedirFormato();
  // BONUS desde la 4a falta (antes la barra lo marcaba hasta la 5a).
  ['local', 'visit'].forEach(function(l){
    var rival = l === 'local' ? 'visit' : 'local', lado = document.querySelector('.hd-bf-' + l);
    if (!lado || !HD.cuarto) return;
    var favor = hdFaltasEquipoCuarto(HD, rival, HD.cuarto) >= BONUS_DESDE, tiene = lado.querySelector('.hd-bf-favor');
    if (favor && !tiene){ var s = document.createElement('span'); s.className = 'hd-bf-favor'; s.title = 'El rival ya lleva ' + BONUS_DESDE + ' faltas: la siguiente es tiro libre'; s.textContent = 'BONUS'; lado.querySelector('.hd-bf-nombre').after(s); }
    if (!favor && tiene) tiene.remove();
    var caja = lado.querySelector('.hd-bf-faltas'); if (caja) caja.classList.toggle('bonus', hdFaltasEquipoCuarto(HD, l, HD.cuarto) >= BONUS_DESDE);
  });
  var botones = bar.querySelector('.hd-bf-botones'), pc = bar.querySelector('.hd-bf-pc');
  var esp = R.esp === 'tf' ? 'TIEMPO FUERA' : R.esp === 'medio' ? 'MEDIO TIEMPO' : '';
  var conectado = puertos.length;
  bar.classList.add('hdt-centro');
  bar.innerHTML =
    '<div class="hdt-fila"><span class="hdt-per">' + (HD.cuarto ? hdNombrePeriodo(HD.cuarto) : 'Sin iniciar') + '</span>' +
      '<button class="hdt-caja ' + (conectado ? 'on' : 'off') + '" data-hdt="caja">' + (conectado ? '● ' + (conectado === 2 ? '2 TABLEROS' : 'TABLERO CONECTADO') : '○ SIN TABLERO') + '</button>' +
      (conectado < 2 ? '<button class="hdt-mini hdt-con" data-hdt="conectar">🔌 ' + (conectado ? '+ Otro' : 'Conectar') + '</button>' : '') + '</div>' +
    '<div class="hdt-fila hdt-pers"></div>' +
    (esp ? '<div class="hdt-esp">' + esp + '</div>' : '') +
    '<div class="hdt-fila">' +
      '<button class="hdt-flecha' + (R.flecha === 'L' ? ' on' : '') + '" data-hdt="flecha:L" title="Posesión ' + HD.local + '">◀</button>' +
      '<span class="hdt-reloj' + (esp ? ' esp' : '') + '">' + fmt(msTablero()) + '</span>' +
      '<button class="hdt-flecha' + (R.flecha === 'V' ? ' on' : '') + '" data-hdt="flecha:V" title="Posesión ' + HD.visit + '">▶</button>' +
    '</div>' +
    '<div class="hdt-fila">' +
      (esp ? '<button class="hdt-go" data-hdt="inicio">▶ REANUDAR</button><button class="hdt-mini" data-hdt="finEsp">Terminar ' + (R.esp === 'tf' ? 'T. fuera' : 'medio') + '</button>'
           : '<button class="hdt-go' + (R.corre ? ' stop' : '') + '" data-hdt="inicio">' + (R.corre ? '❚❚ DETENER' : '▶ INICIAR') + '</button>') +
      '<button class="hdt-mini hdt-chich" data-hdt="chich" title="Chicharra">📣</button>' +
      '<button class="hdt-mini" data-hdt="ajustar">⏱ Ajustar</button>' +
    '</div>';
  if (botones) bar.querySelector('.hdt-pers').appendChild(botones);
  if (pc){ pc.classList.add('hdt-mini'); pc.textContent = document.body.classList.contains('hd-pc') ? '✕' : '⛶'; bar.querySelector('.hdt-fila:last-child').appendChild(pc); }
  var m = document.querySelector('.hdt-modal'); if (m) m.remove();
  if (avisoFin){
    m = document.createElement('div'); m.className = 'hdt-modal';
    m.innerHTML = '<div><b>' + avisoFin.txt + '</b><p>' + avisoFin.q + '</p>' +
      (avisoFin.sig ? '<button class="hdt-go" data-hdt="siPasar">Sí, pasar</button> <button class="hdt-mini" data-hdt="noPasar">Todavía no</button>'
                    : '<button class="hdt-mini" data-hdt="noPasar">Entendido</button>') + '</div>';
    document.body.appendChild(m);
  }
}

var tAviso = null;
function aviso(txt){
  var t = document.querySelector('.hdt-toast');
  if (!t){ t = document.createElement('div'); t.className = 'hdt-toast'; document.body.appendChild(t); }
  t.textContent = txt; t.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(function(){ t.classList.remove('ver'); }, Math.max(3200, String(txt).length * 70));
}

var css = document.createElement('style');
css.textContent =
  '.hdt-centro{display:flex!important;flex-direction:column;align-items:center;gap:6px;min-width:360px}' +
  '.hdt-fila{display:flex;align-items:center;gap:8px;flex-wrap:nowrap}' +
  '.hdt-per{font:800 11px system-ui;letter-spacing:1px;color:#ff4d6d;text-transform:uppercase}' +
  '.hdt-pers .hd-cuarto-btn{min-height:30px!important;padding:2px 10px!important;font-size:13px!important}' +
  '.hdt-reloj{font:800 54px/1 ui-monospace,Menlo,monospace;color:#ff453a;text-shadow:0 0 18px rgba(255,69,58,.35);min-width:190px;text-align:center}' +
  '.hdt-reloj.esp{color:#f5e94a;text-shadow:0 0 18px rgba(245,233,74,.3)}' +
  '.hdt-esp{font:900 13px system-ui;letter-spacing:2px;color:#111;background:#f5e94a;border-radius:6px;padding:2px 10px}' +
  '.hdt-flecha{width:46px;height:40px;border-radius:10px;border:2px solid #333;background:#1b1b1b;color:#666;font-size:20px;font-weight:900;cursor:pointer}' +
  '.hdt-flecha.on{background:#f5e94a;border-color:#f5e94a;color:#111}' +
  '.hdt-go{min-width:170px;height:44px;border-radius:12px;border:none;background:#1fa84a;color:#fff;font:800 19px system-ui;letter-spacing:.5px;cursor:pointer}' +
  '.hdt-go.stop{background:#e0352b}' +
  '.hdt-mini{height:44px;min-width:44px;border-radius:12px;border:2px solid #333;background:#1b1b1b;color:#ddd;font:700 13px system-ui;padding:0 10px;cursor:pointer}' +
  '.hdt-chich{background:#7a1c12;border-color:#c0392b;color:#fff}' +
  '.hdt-con{height:28px;border-radius:99px;font-size:11px}' +
  '.hdt-caja{display:inline-flex;align-items:center;height:28px;padding:0 10px;border:none;border-radius:99px;font:800 11px system-ui;letter-spacing:.5px;cursor:pointer}' +
  '.hdt-caja.on{background:#1f3d23;color:#7be08a}.hdt-caja.off{background:#3d1f1f;color:#ff8a7d}' +
  '.hdt-modal{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:9999}' +
  '.hdt-modal>div{background:#16130b;border:2px solid #3c331e;border-radius:16px;padding:22px 26px;color:#f6f1e2;font:600 16px system-ui;max-width:460px;text-align:center}' +
  '.hdt-modal b{display:block;font-size:22px;margin-bottom:8px;color:#f5e94a}' +
  '.hdt-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#f6f1e2;color:#141109;padding:10px 18px;border-radius:10px;font:600 15px system-ui;opacity:0;pointer-events:none;transition:opacity .2s;z-index:10000}' +
  '.hdt-toast.ver{opacity:1}' +
  '.hdt-modo{margin:0 0 14px}.hdt-modo-tit{font:800 12px system-ui;letter-spacing:.5px;text-transform:uppercase;color:#888;margin-bottom:8px}' +
  '.hdt-modo-btns{display:flex;gap:10px;flex-wrap:wrap}' +
  '.hdt-op{flex:1;min-width:220px;min-height:64px;border-radius:12px;border:2px solid #ccc;background:#fff;color:#222;font:800 16px system-ui;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}' +
  '.hdt-op small{font:600 12px system-ui;color:#777}' +
  '.hdt-op.on{border-color:#1fa84a;background:#eaf8ee;box-shadow:0 0 0 2px #1fa84a inset}';
document.head.appendChild(css);

window.__hdt = { usar: function(v){ elegirModo(!!v); }, orden: function(){ return orden.slice(); }, activo: function(){ return activo(); }, R: function(){ return asegurarR(); }, puertos: function(){ return puertos.length; }, formato: function(){ return !!F; },
                 ponFormato: function(f){ if (formatoValido(f)) F = f; return !!F; }, ms: function(){ return msTablero(); } };
if (HD) window.hdRender();
})();
