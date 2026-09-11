// ============================================================
// ESTADO GLOBAL
// ============================================================
const state = {
  screen: 'loading',
  allQuestions: [],
  locales: [],       // [{nombre, isCausa, emails}]

  // Auth
  user:         null,   // {email, nombre, rol, locales, token, savedAt}
  auditor:      '',
  auditorEmail: '',
  acompanante:         '',
  posicionAcompanante: '',

  // Setup
  local: null,       // {nombre, isCausa, emails}
  fecha: (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })(),

  // Audit
  categories:    [],
  categoryIndex: 0,
  questionIndex: 0,  // una pregunta a la vez
  answers:       {},
  skipped:       {},

  // Submit
  submitting:      false,
  enviando:        false,
  auditId:         '',
  auditIdEnCurso:  '',
  error:           '',
  returnScreen:    '',
  sendUnconfirmed: false,

  // Admin
  adminTab:              'usuarios',
  adminUsers:            [],
  adminLoading:          false,
  adminError:            '',
  adminSearch:           '',
  adminEditingUserEmail: null,
  adminLocales:          [],
  adminLocalesLoading:   false,
  adminLocalesError:     '',
  adminEditingLocalIdx:  null,
  adminLocalesSearch:      '',
  adminShowCreateUser:     false,
  adminShowCreateLocal:    false,
  adminEditingUserViaticos: false,
  adminExpandedUserEmail:  null,
  adminExpandedLocalIdx:   null,
  adminAddEmailLocalIdx:   null,
  loginShowForgot:         false,

  historial:              null,
  historialLoading:       false,
  historialError:         '',
  historialSearch:        '',
  historialBorradoMsg:    '',
  historialDetalle:       null,
  historialDetalleLoading: false,
  historialDetalleError:  '',
  historialBorrando:      false,
  historialAccionando:    '',
  editingAuditId:         '',
  heChanges:              {},   // historial-editar: { control → {valor,observacion,rawValor,fechaRaw} }
  heEditCats:             null, // historial-editar: categorías para saber tipos de pregunta
  heSaving:               false,

  dashboard:              null,
  dashboardLoading:       false,
  dashboardError:         '',
  dashboardLocal:         '',
  dashboardTipo:          'Oficial',
  dashboardView:          'local',
  dashboardRankingPeriod: 'mesActual',

  historialTipo:          '',

  // ABM Preguntas (admin)
  adminPreguntas:         null,   // array cargado desde API
  adminPreguntasLoading:  false,
  adminPreguntasError:    '',
  adminPreguntasSearch:   '',
  adminPreguntasMarca:    '',     // filtro: '' | 'Multimarca' | 'Causa'
  adminPreguntasCat:      '',     // filtro por categoría
  adminEditingPregunta:   null,   // {rowIndex, ...campos} o null
  adminPreguntasSaving:   false,
  adminPreguntasMsg:      '',
  // Modal ayuda pregunta (durante auditoría)
  helpModalQid:           null,

  // Reenvío de informe desde el historial
  reenvioModal:   null,    // { auditId, local, fecha } o null
  reenvioEmail:   '',
  reenviando:     false,
  reenvioMsg:     '',

  // Fix REPROBADO: umbral de críticos configurable
  umbralCriticos: 10,

  // Modal "Revisar pregunta" (durante auditoría)
  revisarModalQid: null,   // id de la pregunta o null
  revisarDest:     '',
  revisarComent:   '',
  revisarEnviando: false,
  revisarMsg:      '',
  usuariosBasico:  null,   // [{email, nombre, rol}] o null si no cargado

  // Calendario
  calendarioVisitas:      null,   // array de visitas o null si no cargado
  calendarioLoading:      false,
  calendarioError:        '',
  calendarioMes:          new Date().getMonth(),   // 0-11
  calendarioAnio:         new Date().getFullYear(),
  calendarioTab:          'calendario', // 'calendario' | 'visitas' | 'resumen'
  calendarioVisitasFiltro: 'proximas',  // 'proximas' | 'pasadas'
  calendarioDiaSeleccionado: null,  // 'YYYY-MM-DD' o null
  calendarioFallasCargando: {},     // { visitaId: true/false }
  calendarioFallas:       {},       // { local: [{auditId, fecha, fallas}] }
  calEditandoVisita:      null,     // visitaId o null

  // Gastos / Viáticos
  gastosScreen:           'list',
  gastosMes:              '',
  gastosData:             null,
  gastosEditing:          null,
  gastosPhotoRemoved:     false,
  gastosPhotoData:        null,
  adminGastosData:        null,
  adminGastosAuditor:     null,
  adminGastosMes:         '',
  adminGastoModal:        null,
  adminViatModal:         null,
  gastosSolicitarModal:   false,

  adminConfig:            null,
  adminConfigLoading:     false,

  // Cachés de performance
  historialDetalleCache:  {},   // { auditId: res }
  gastosMesCache:         {},   // { 'YYYY-MM': data }
  dashboardTipoLoaded:    null, // último tipo de dashboard cargado
};

// ============================================================
// INICIALIZACIÓN
// ============================================================
async function init() {
  try {
    const [questionsText, localesText] = await Promise.all([
      fetchText(CONFIG.questionsURL),
      fetchText(CONFIG.localesURL).catch(() => ''),
    ]);

    const qRows = parseCSV(questionsText);
    state.allQuestions = qRows.slice(1).filter(r => r[0]);

    if (localesText) {
      const lRows = parseCSV(localesText);
      // Hoja Locales: A=nombre, B=TRUE si es Causa, C=emails
      state.locales = lRows.slice(1)
        .map(r => ({
          nombre:  (r[0] || '').trim(),
          isCausa: (r[1] || '').trim().toUpperCase() === 'TRUE',
          emails:  (r[2] || '').trim(),
        }))
        .filter(l => l.nombre);
    }

    if (!state.locales.length) {
      state.locales = [{ nombre: '(Sin locales cargados)', isCausa: false, emails: '' }];
    }

    // Umbral de críticos para reprobar — configurable desde el panel de Admin
    fetch(CONFIG.appsScriptURL + '?action=getUmbral')
      .then(function(r) { return r.json(); })
      .then(function(d) {
        var u = parseFloat(d && d.umbral_criticos_pct);
        if (!isNaN(u) && u > 0) state.umbralCriticos = u;
      })
      .catch(function() { /* queda el default */ });

    const session = loadSession();
    if (session) {
      state.user         = session;
      state.auditor      = session.nombre;
      state.auditorEmail = session.email;
      setState({ screen: session.rol === 'Admin' ? 'admin' : 'welcome', adminTab: 'menu' });
      setTimeout(recargarHistorialSilente, 800);
      if (session.rol === 'Auditor') setTimeout(precargarCalendarioAuditor, 1200);
      cargarUsuariosBasico();
    } else {
      setState({ screen: 'login' });
    }
  } catch (err) {
    console.error(err);
    setState({ screen: 'error', error: 'No se pudieron cargar los datos. Verificá tu conexión a internet.' });
  }
}

async function cargarUsuariosBasico() {
  if (state.usuariosBasico || !state.user) return;
  try {
    const res = await callAPI({
      action: 'getUsuariosBasico',
      email:  state.user.email,
      token:  state.user.token,
    });
    if (res.success) state.usuariosBasico = res.usuarios || [];
  } catch (e) { /* silencioso */ }
}

async function fetchText(url) {
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

// ============================================================
// AUTH
// ============================================================
async function hashPwd(password) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function callAPI(params) {
  const qs = Object.keys(params)
    .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
    .join('&');
  const r = await fetch(CONFIG.appsScriptURL + '?' + qs, { redirect: 'follow' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

function loadSession() {
  try {
    const raw = localStorage.getItem('user_session');
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.email || !s.token) return null;
    if (Date.now() - (s.savedAt || 0) > 7 * 24 * 3600 * 1000) { clearSession(); return null; }
    return s;
  } catch(e) { return null; }
}

function saveSession(user) {
  try {
    localStorage.setItem('user_session', JSON.stringify(Object.assign({}, user, { savedAt: Date.now() })));
  } catch(e) {}
}

function clearSession() {
  try { localStorage.removeItem('user_session'); } catch(e) {}
}

function logout() {
  clearSession();
  state.user        = null;
  state.auditor     = '';
  state.auditorEmail = '';
  setState({ screen: 'login' });
}

// ============================================================
// CSV PARSER
// ============================================================
function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], n = text[i + 1];
    if (inQ) {
      if (c === '"' && n === '"') { field += '"'; i++; }
      else if (c === '"')         { inQ = false; }
      else                        { field += c; }
    } else {
      if      (c === '"')                            { inQ = true; }
      else if (c === ',')                            { row.push(field.trim()); field = ''; }
      else if (c === '\n' || (c === '\r' && n === '\n')) {
        if (c === '\r') i++;
        row.push(field.trim()); rows.push(row); row = []; field = '';
      } else { field += c; }
    }
  }
  if (field || row.length) { row.push(field.trim()); rows.push(row); }
  return rows;
}

// ============================================================
// PROCESAR PREGUNTAS
// ============================================================
function buildCategories(isCausa) {
  const qs = state.allQuestions.filter(r => {
    const m = (r[0] || '').trim();
    return m === 'Multimarca' || (isCausa && m === 'Causa');
  });

  const map = new Map();
  qs.forEach((r, idx) => {
    const cat = (r[1] || 'Sin categoría').trim();
    if (!map.has(cat)) map.set(cat, []);
    map.get(cat).push({
      id:           `q_${idx}`,
      marca:        r[0] || '',
      categoria:    r[1] || '',
      subcategoria: r[2] || '',
      control:      r[3] || '',
      importancia:  (r[4] || '').trim(),
      explicacion:  r[5] || '',
      pregunta:     r[6] || '',
      imagen:       (r[7] || '').trim().toLowerCase(),
      tipoRespuesta: (r[8] || '').trim().toLowerCase(),
      explicacionDetallada: r[9] || '',
      validacion:   (r[10] || '').trim(),
    });
  });

  return Array.from(map.entries()).map(([name, questions]) => ({ name, questions }));
}

function parseAnswerType(pregunta, tipoRespuesta) {
  if (tipoRespuesta) {
    const tr = tipoRespuesta.toLowerCase();
    if (tr === 'numero') return { type: 'number', options: [] };
    if (tr === 'fecha')  return { type: 'fecha',  options: [] };
    if (tr.startsWith('radio')) {
      const colonIdx = tr.indexOf(':');
      if (colonIdx > -1) {
        const opts = tipoRespuesta.slice(colonIdx + 1).split('/').map(o => o.trim()).filter(Boolean);
        return { type: 'radio', options: opts };
      }
      return { type: 'radio', options: ['Cumple', 'Cumple parcialmente', 'No Cumple', 'No aplica'] };
    }
  }
  // Backward-compat: detectar desde texto de pregunta
  if (!pregunta) return { type: 'text', options: [] };
  const lower = pregunta.toLowerCase();
  if (lower.includes('numerico') || lower.includes('numérico') || lower.includes('valor medido')) {
    return { type: 'number', options: [] };
  }
  if (pregunta.includes('/')) {
    return { type: 'radio', options: pregunta.split('/').map(o => o.trim()).filter(Boolean) };
  }
  return { type: 'text', options: [] };
}

function parseValidacion(v) {
  if (!v) return null;
  const parts = v.split('|');
  const tipo = parts[0].toLowerCase();
  if (tipo === 'headcount') return { tipo: 'headcount' };
  if (tipo === 'fecha') return { tipo: 'fecha', allowNA: parts.includes('NA') };
  if (tipo === 'numero') {
    const allowNA = parts.includes('NA');
    const cumples = [], parciales = [];
    parts.forEach(p => {
      if (p.startsWith('C:')) {
        const [,a,b] = p.split(':');
        cumples.push({ min: a === '*' ? null : parseFloat(a), max: b === undefined ? null : (b === '*' ? null : parseFloat(b)) });
      } else if (p.startsWith('P:')) {
        const [,a,b] = p.split(':');
        parciales.push({ min: parseFloat(a), max: parseFloat(b) });
      }
    });
    return { tipo: 'numero', cumple: cumples[0]||null, parcial: parciales[0]||null, cumples, parciales, allowNA };
  }
  return null;
}

function evaluarNumero(val, regla) {
  if (!regla || regla.tipo !== 'numero') return null;
  const n = parseFloat(String(val).replace(',', '.'));
  if (isNaN(n)) return null;
  const cumples  = (regla.cumples  && regla.cumples.length)  ? regla.cumples  : (regla.cumple  ? [regla.cumple]  : []);
  const parciales = (regla.parciales && regla.parciales.length) ? regla.parciales : (regla.parcial ? [regla.parcial] : []);
  for (var i = 0; i < cumples.length; i++) {
    const c = cumples[i];
    if ((c.min === null || n >= c.min) && (c.max === null || n <= c.max)) return 'Cumple';
  }
  for (var j = 0; j < parciales.length; j++) {
    const p = parciales[j];
    if (n >= p.min && n <= p.max) return 'Cumple parcialmente';
  }
  return 'No Cumple';
}

function evaluarFecha(val) {
  if (!val) return null;
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const fecha = new Date(val + 'T00:00:00');
  if (isNaN(fecha.getTime())) return null;
  if (fecha < hoy) return { resultado: 'No Cumple', advertencia: null };
  const tresMeses = new Date(hoy); tresMeses.setMonth(tresMeses.getMonth() + 3);
  if (fecha <= tresMeses) return { resultado: 'Cumple', advertencia: 'Próximo a vencer' };
  return { resultado: 'Cumple', advertencia: null };
}

// Restaura el estado de respuesta de una pregunta a partir de una fila del historial
function restoreAnswerFromRow(q, row) {
  const regla = parseValidacion(q.validacion || '');
  const ans = { valor: row.respuesta || '', observacion: row.observacion || '' };
  if (regla && regla.tipo === 'numero') {
    ans.rawValor = row.rawValor || '';
    // Si rawValor existe, recalcular valor (por si el rango cambió); si no, mantener respuesta
    if (ans.rawValor) ans.valor = evaluarNumero(ans.rawValor, regla) || ans.rawValor;
  } else if (regla && regla.tipo === 'fecha') {
    ans.fechaRaw = row.rawValor || '';
    if (ans.fechaRaw) {
      const ev = evaluarFecha(ans.fechaRaw);
      ans.valor = ev ? ev.resultado : ans.fechaRaw;
    }
  } else if (regla && regla.tipo === 'headcount') {
    // observacion tiene "salon: 3 | cocina: 2" — restaurar headcount object
    ans.valor = 'N/A';
    if (row.observacion) {
      ans.headcount = {};
      row.observacion.split('|').forEach(part => {
        const [k, v] = part.split(':').map(s => s.trim());
        if (k && v !== undefined) ans.headcount[k.replace(/ /g, '_')] = v;
      });
    }
  }
  return ans;
}

// ============================================================
// SISTEMA DE PUNTOS
// ============================================================
function calcularPuntaje(questions, answers) {
  const maxPts     = { 'critico': 4, 'crítico': 4, 'alta': 3, 'media': 2, 'baja': 1 };
  const parcialPts = { 'critico': 2, 'crítico': 2, 'alta': 1, 'media': 1, 'baja': 0 };

  let obtenido = 0, posible = 0;
  let criticosTotal = 0, criticosFallidos = 0;

  questions.forEach(q => {
    const { type } = parseAnswerType(q.pregunta, q.tipoRespuesta);
    const regla = parseValidacion(q.validacion || '');
    // Solo puntúan: radio, número con validación y fecha con validación
    const tieneValidacion = regla && (regla.tipo === 'numero' || regla.tipo === 'fecha');
    if (type !== 'radio' && !tieneValidacion) return;
    // headcount nunca puntúa
    if (regla && regla.tipo === 'headcount') return;

    const imp = (q.importancia || '').toLowerCase().trim();
    const val = (answers[q.id]?.valor || '').toLowerCase().trim();
    const max = maxPts[imp];

    if (!max) return;                        // importancia desconocida
    if (!val) return;                        // sin responder
    if (val.includes('aplica')) return;      // No aplica → excluir del cálculo

    posible += max;

    if (val === 'cumple') {
      obtenido += max;
    } else if (val.includes('parcial')) {
      obtenido += parcialPts[imp] || 0;
    }
    // Contar críticos para la regla del umbral (igual que el backend)
    if (imp === 'critico' || imp === 'crítico') {
      criticosTotal++;
      if (val.includes('no cumple') || val === 'nocumple') criticosFallidos++;
    }
  });

  const pct = posible > 0 ? Math.round((obtenido / posible) * 100) : 0;
  const umbral = state.umbralCriticos || 10;
  const reprobado = criticosTotal > 0 && (criticosFallidos / criticosTotal * 100) >= umbral;

  let nivel, nivelClass, nivelEmoji;
  if (reprobado)    { nivel = 'Reprobado';       nivelClass = 'reprobado';    nivelEmoji = '⛔'; }
  else if (pct >= 90) { nivel = 'Excelente';     nivelClass = 'excelente';    nivelEmoji = '🟢'; }
  else if (pct >= 75) { nivel = 'Satisfactorio'; nivelClass = 'satisfactorio';nivelEmoji = '🟡'; }
  else if (pct >= 60) { nivel = 'A mejorar';     nivelClass = 'mejora';       nivelEmoji = '🟠'; }
  else                { nivel = 'Deficiente';    nivelClass = 'deficiente';   nivelEmoji = '🔴'; }

  return { obtenido, posible, pct, reprobado, nivel, nivelClass, nivelEmoji };
}

function importanciaClass(imp) {
  const i = (imp || '').toLowerCase();
  if (i === 'critico' || i === 'crítico') return 'critico';
  if (i === 'alta')  return 'alta';
  if (i === 'media') return 'media';
  if (i === 'baja')  return 'baja';
  return 'media';
}

function answerClass(option) {
  const o = (option || '').toLowerCase();
  if (o === 'cumple') return 'selected-cumple';
  if (o.includes('parcial')) return 'selected-parcial';
  if (o.includes('no cumple') || o === 'nocumple') return 'selected-nocumple';
  return 'selected-noaplic';
}

// ============================================================
// STATE
// ============================================================
function setState(patch) {
  Object.assign(state, patch);
  render();
}

// ============================================================
// RENDER
// ============================================================
const NO_NAV_SCREENS = new Set(['loading', 'login', 'change-password', 'error']);

function render() {
  // Los modales cuelgan del body, así que no los limpia el innerHTML de #app.
  // Hay que sacarlos en cada render o se apilan.
  ['help-modal-backdrop', 'revisar-modal'].forEach(function(id) {
    const viejo = document.getElementById(id);
    if (viejo) viejo.remove();
  });
  const app    = document.getElementById('app');
  const hasNav = !!state.user && !NO_NAV_SCREENS.has(state.screen);
  document.body.classList.toggle('admin-nav', hasNav);
  switch (state.screen) {
    case 'loading':          app.innerHTML = renderLoading();          break;
    case 'login':            app.innerHTML = renderLogin();            break;
    case 'change-password':  app.innerHTML = renderChangePassword();   break;
    case 'welcome':          app.innerHTML = renderWelcome();          break;
    case 'setup':            app.innerHTML = renderSetup();            break;
    case 'cat-select':       app.innerHTML = renderCatSelect();        break;
    case 'audit':            app.innerHTML = renderAudit();            break;
    case 'incumplimientos':  app.innerHTML = renderIncumplimientos();  break;
    case 'summary':          app.innerHTML = renderSummary();          break;
    case 'success':          app.innerHTML = renderSuccess();          break;
    case 'admin':            app.innerHTML = renderAdmin();            break;
    case 'historial':         app.innerHTML = renderHistorial();         break;
    case 'historial-detalle': app.innerHTML = renderHistorialDetalle();  break;
    case 'historial-editar':  app.innerHTML = renderHistorialEditar();   break;
    case 'dashboard':         app.innerHTML = renderDashboard();         break;
    case 'ranking':           app.innerHTML = renderRanking();           break;
    case 'calendario':        app.innerHTML = renderCalendario();        break;
    case 'gastos':            app.innerHTML = state.gastosScreen === 'form' ? renderGastosForm() : renderGastos(); break;
    case 'admin-gastos':      app.innerHTML = renderAdminGastos();      break;
    case 'admin-gastos-detalle': app.innerHTML = renderAdminGastosDetalle(); break;
    case 'error':            app.innerHTML = renderError();            break;
  }
  if (hasNav) {
    app.insertAdjacentHTML('beforeend',
      state.user.rol === 'Admin' ? renderAdminBottomNav() : renderUserBottomNav()
    );
  }
  // Modal ayuda de pregunta
  if (state.helpModalQid) {
    const allQs = state.categories ? state.categories.flatMap(function(c) { return c.questions; }) : [];
    const hq = allQs.find(function(q) { return q.id === state.helpModalQid; });
    if (hq && hq.explicacionDetallada) {
      const modal = document.createElement('div');
      modal.id = 'help-modal-backdrop';
      modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:500;display:flex;align-items:flex-end';
      modal.innerHTML = '<div style="background:#fff;border-radius:20px 20px 0 0;width:100%;max-height:75vh;overflow-y:auto;padding:20px 16px 36px">'
        + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">'
        + '<div style="font-weight:700;font-size:1rem;color:#1a1a1a">ℹ️ ' + escHtml(hq.control) + '</div>'
        + '<button id="btn-help-close" style="background:none;border:none;font-size:1.4rem;color:#9ca3af;cursor:pointer;padding:0 4px">&times;</button>'
        + '</div>'
        + '<div style="font-size:0.9rem;color:#374151;line-height:1.6;white-space:pre-wrap">' + escHtml(hq.explicacionDetallada) + '</div>'
        + '</div>';
      document.body.appendChild(modal);
      document.getElementById('btn-help-close').addEventListener('click', function() { state.helpModalQid = null; modal.remove(); });
      modal.addEventListener('click', function(e) { if (e.target === modal) { state.helpModalQid = null; modal.remove(); } });
    } else {
      state.helpModalQid = null;
    }
  }
  if (state.revisarModalQid) {
    const rq = state.categories ? state.categories.flatMap(function(c) { return c.questions; }).find(function(q) { return q.id === state.revisarModalQid; }) : null;
    if (rq) {
      // Las consultas van solo a Admins: son quienes definen el criterio de los controles
      const usuarios = (state.usuariosBasico || []).filter(function(u) {
        return u.rol === 'Admin' && u.email !== (state.user && state.user.email);
      });
      const opts = usuarios.map(function(u) {
        return '<option value="' + escHtml(u.email) + '"' + (state.revisarDest === u.email ? ' selected' : '') + '>' + escHtml(u.nombre) + ' (' + escHtml(u.rol) + ')</option>';
      }).join('');

      const modal = document.createElement('div');
      modal.id = 'revisar-modal';
      modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:500;display:flex;align-items:flex-end';
      modal.innerHTML =
          '<div style="background:#fff;border-radius:20px 20px 0 0;width:100%;max-height:85vh;overflow-y:auto;padding:20px 16px 36px">'
        + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:10px">'
        +   '<div style="font-weight:700;font-size:1rem">Consultar sobre este control</div>'
        +   '<button id="btn-revisar-close" style="background:none;border:none;font-size:1.4rem;color:#9ca3af;cursor:pointer;padding:0 4px;line-height:1">&times;</button>'
        + '</div>'
        + '<div style="background:#f9fafb;border-left:3px solid #e4001b;padding:10px 12px;margin-bottom:14px">'
        +   '<div style="font-size:0.88rem;font-weight:700">' + escHtml(rq.control) + '</div>'
        +   '<div style="font-size:0.75rem;color:#6b7280;margin-top:2px">' + escHtml(rq.categoria) + (rq.subcategoria ? ' · ' + escHtml(rq.subcategoria) : '') + '</div>'
        + '</div>'
        + '<label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Enviar a</label>'
        + (usuarios.length
            ? '<select id="sel-revisar-dest" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px;font-size:0.88rem;background:#fff;margin-bottom:12px">'
              + '<option value="">— Elegí un destinatario —</option>' + opts + '</select>'
            : (state.usuariosBasico === null
                ? '<div style="font-size:0.8rem;color:#9ca3af;margin-bottom:12px">Cargando usuarios...</div>'
                : '<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:10px 12px;font-size:0.8rem;color:#92400e;margin-bottom:12px">No hay administradores disponibles para recibir la consulta.</div>'))
        + '<label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Comentarios</label>'
        + '<textarea id="inp-revisar-coment" placeholder="Contá tu duda sobre este control..." style="width:100%;box-sizing:border-box;border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px;font-size:0.88rem;min-height:90px;margin-bottom:12px">' + escHtml(state.revisarComent || '') + '</textarea>'
        + (usuarios.length
            ? '<button id="btn-revisar-enviar" style="width:100%;background:#1a1a1a;color:#fff;border:none;border-radius:8px;padding:12px;font-size:0.88rem;font-weight:700;cursor:pointer">' + (state.revisarEnviando ? 'Enviando...' : 'Enviar consulta') + '</button>'
            : '')
        + (state.revisarMsg ? '<div style="margin-top:12px;font-size:0.82rem;color:' + (state.revisarMsg.indexOf('✓') === 0 ? '#16a34a' : '#e4001b') + '">' + escHtml(state.revisarMsg) + '</div>' : '')
        + '</div>';
      document.body.appendChild(modal);

      modal.addEventListener('click', function(ev) {
        if (ev.target === modal) setState({ revisarModalQid: null, revisarMsg: '' });
      });
    }
  }

  attachListeners();
}

// ============================================================
// PANTALLA: LOADING
// ============================================================
function renderLoading() {
  return `<div class="screen-center"><div class="spinner"></div><p class="loading-text">Cargando datos...</p></div>`;
}

// ============================================================
// PANTALLA: WELCOME
// ============================================================
function renderWelcome() {
  const u = state.user;
  const rolBadge = u ? `<span style="font-size:0.75rem;background:${u.rol === 'Admin' ? '#7c3aed' : u.rol === 'Franquiciado' ? '#0369a1' : '#166534'};color:#fff;padding:2px 8px;border-radius:999px;font-weight:600">${escHtml(u.rol)}</span>` : '';

  let draftBanner = '';
  try {
    const raw = localStorage.getItem('audit_draft');
    if (raw) {
      const draft = JSON.parse(raw);
      const age = Date.now() - (draft.ts || 0);
      const isUnconfirmed = !!localStorage.getItem('audit_unconfirmed');
      if (age < 259200000 && draft.local && draft.local.nombre) { // 72h window
        const tsStr = draft.ts ? new Date(draft.ts).toLocaleString('es-AR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : '';
        if (isUnconfirmed) {
          draftBanner = `
            <div id="draft-banner" style="background:#fff1f2;border:2px solid #e4001b;border-radius:12px;padding:16px;margin-bottom:20px;text-align:left;width:100%;box-sizing:border-box">
              <div style="font-size:0.9rem;font-weight:700;color:#b80015;margin-bottom:4px">⚠ Auditoría enviada sin confirmar</div>
              <div style="font-size:0.85rem;color:#1a1a1a;margin-bottom:4px">
                <strong>${escHtml(draft.local.nombre)}</strong> &mdash; ${escHtml(draft.fecha || '')}
              </div>
              <div style="font-size:0.78rem;color:#6b7280;margin-bottom:12px">El servidor no confirmó la recepción. Puede que igual haya llegado.</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-danger" id="btn-draft-reenviar" style="flex:1;font-size:0.82rem;min-width:120px">Reenviar ahora</button>
                <button class="btn btn-outline" id="btn-draft-export" style="flex:1;font-size:0.82rem;min-width:100px">Exportar datos</button>
                <button class="btn" id="btn-confirmar-igualmente" style="flex:1;font-size:0.82rem;min-width:100px;border:1px solid #d1d5db;color:#6b7280">Llegó igual</button>
              </div>
            </div>`;
        } else {
          draftBanner = `
            <div id="draft-banner" style="background:#fffbeb;border:2px solid #f97316;border-radius:12px;padding:16px;margin-bottom:20px;text-align:left;width:100%;box-sizing:border-box">
              <div style="font-size:0.9rem;font-weight:700;color:#92400e;margin-bottom:4px">Auditoría incompleta guardada</div>
              <div style="font-size:0.85rem;color:#1a1a1a;margin-bottom:4px">
                <strong>${escHtml(draft.local.nombre)}</strong> &mdash; ${escHtml(draft.fecha || '')}
              </div>
              ${tsStr ? `<div style="font-size:0.78rem;color:#6b7280;margin-bottom:12px">Guardada: ${tsStr}</div>` : '<div style="margin-bottom:12px"></div>'}
              <div style="display:flex;gap:8px">
                <button class="btn btn-primary" id="btn-draft-continue" style="flex:1;font-size:0.85rem">Continuar</button>
                <button class="btn btn-outline" id="btn-draft-export" style="flex:1;font-size:0.85rem">Exportar</button>
                <button class="btn btn-ghost" id="btn-draft-discard" style="flex:1;font-size:0.85rem;border:1px solid #d1d5db">Descartar</button>
              </div>
            </div>`;
        }
      }
    }
  } catch(e) {}

  return `
    <div class="screen-welcome">
      <img src="logo.png" alt="Sushi POP" class="welcome-logo" onerror="this.style.display='none'">
      <h1 class="welcome-title">Sistema de Auditorías</h1>
      ${u ? `<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">${rolBadge}<span style="font-size:0.9rem;color:#64748b">${escHtml(u.nombre)}</span><button id="btn-logout" title="Cerrar sesión" style="background:none;border:none;cursor:pointer;padding:2px 4px;color:#94a3b8;font-size:0.78rem;text-decoration:underline">Salir</button></div>` : ''}
      <p class="welcome-sub" style="margin-bottom:20px">${u && u.rol === 'Franquiciado' ? 'Auditoría interna' : 'Auditoría oficial'}</p>
      ${draftBanner}
      ${u && u.rol === 'Auditor' && u.viaticos ? `<button id="btn-welcome-gastos" style="width:100%;max-width:340px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px 18px;display:flex;align-items:center;gap:12px;cursor:pointer;margin-top:4px;text-align:left"><span style="font-size:1.5rem">💰</span><div><div style="font-size:0.9rem;font-weight:700;color:#1a1a1a">Gastos</div><div style="font-size:0.78rem;color:#6b7280">Registrar y ver viáticos</div></div><span style="margin-left:auto;color:#9ca3af;font-size:1.1rem">›</span></button>` : ''}
    </div>
  `;
}

// ============================================================
// PANTALLA: SETUP
// ============================================================
// ============================================================
// PANTALLA: LOGIN
// ============================================================
function renderLogin() {
  const showForgot = state.loginShowForgot;
  if (showForgot) {
    return `
      <div class="screen-welcome">
        <img src="logo.png" alt="Sushi POP" class="welcome-logo" onerror="this.style.display='none'">
        <h1 class="welcome-title" style="font-size:1.4rem">Recuperar contraseña</h1>
        <p class="welcome-sub" style="margin-bottom:24px">Ingresá tu email y te enviamos una contraseña temporal</p>
        <div style="width:100%;max-width:340px;text-align:left">
          <div class="form-group">
            <label class="form-label">Email</label>
            <input class="form-control" id="inp-forgot-email" type="email" placeholder="tu@email.com" autocomplete="email" inputmode="email">
          </div>
          <div id="forgot-msg" style="font-size:0.85rem;margin-bottom:12px;min-height:20px"></div>
          <button class="btn btn-primary btn-large" id="btn-forgot-submit" style="width:100%;margin-bottom:12px">Enviar email</button>
          <button class="btn btn-outline" id="btn-forgot-back" style="width:100%">Volver al login</button>
        </div>
      </div>`;
  }
  return `
    <div class="screen-welcome">
      <img src="logo.png" alt="Sushi POP" class="welcome-logo" onerror="this.style.display='none'">
      <h1 class="welcome-title">Sistema de Auditorías</h1>
      <p class="welcome-sub" style="margin-bottom:24px">Iniciá sesión para continuar</p>
      <div style="width:100%;max-width:340px;text-align:left">
        <div class="form-group">
          <label class="form-label">Email</label>
          <input class="form-control" id="inp-login-email" type="email" placeholder="tu@email.com" autocomplete="email" inputmode="email">
        </div>
        <div class="form-group">
          <label class="form-label">Contraseña</label>
          <input class="form-control" id="inp-login-pwd" type="password" placeholder="••••••••" autocomplete="current-password">
        </div>
        <div id="login-error" style="color:#ef4444;font-size:0.85rem;margin-bottom:12px;min-height:20px"></div>
        <button class="btn btn-primary btn-large" id="btn-login-submit" style="width:100%;margin-bottom:12px">Ingresar</button>
        <button class="btn btn-outline" id="btn-show-forgot" style="width:100%;font-size:0.85rem;color:#6b7280;border-color:#e5e7eb">Olvidé mi contraseña</button>
      </div>
    </div>`;
}

// ============================================================
// PANTALLA: CAMBIO DE CONTRASEÑA
// ============================================================
function renderChangePassword() {
  return `
    <div class="screen-welcome">
      <img src="logo.png" alt="Sushi POP" class="welcome-logo" onerror="this.style.display='none'">
      <h1 class="welcome-title" style="font-size:1.4rem">Primera vez que ingresás</h1>
      <p class="welcome-sub" style="margin-bottom:24px">Elegí una nueva contraseña para tu cuenta</p>
      <div style="width:100%;max-width:340px;text-align:left">
        <div class="form-group">
          <label class="form-label">Nueva contraseña</label>
          <input class="form-control" id="inp-newpwd" type="password" placeholder="Mínimo 6 caracteres" autocomplete="new-password">
        </div>
        <div class="form-group">
          <label class="form-label">Confirmar contraseña</label>
          <input class="form-control" id="inp-newpwd2" type="password" placeholder="Repetir contraseña" autocomplete="new-password">
        </div>
        <div id="changepwd-error" style="color:#ef4444;font-size:0.85rem;margin-bottom:12px;min-height:20px"></div>
        <button class="btn btn-primary btn-large" id="btn-changepwd-submit" style="width:100%">Cambiar contraseña</button>
      </div>
    </div>
  `;
}

// ============================================================
// PANTALLA: ADMIN
// ============================================================
function renderAdminBottomNav() {
  const tab         = state.adminTab || 'menu';
  const auditScreens = new Set(['setup','cat-select','audit','incumplimientos','summary','success','welcome']);
  const histScreens  = new Set(['historial','historial-detalle']);
  const isAudit      = auditScreens.has(state.screen);
  const isHistorial  = histScreens.has(state.screen);
  const isDashboard  = state.screen === 'dashboard';
  const isCalendario = state.screen === 'calendario';
  const onAdmin      = state.screen === 'admin';
  const active = 'color:#e4001b;font-weight:700';
  const idle   = 'color:#9ca3af;font-weight:400';
  const base   = 'flex:1;padding:6px 2px 5px;border:none;background:none;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;touch-action:manipulation';
  const iconStyle  = 'font-size:1.2rem;line-height:1';
  const labelStyle = 'font-size:0.6rem;letter-spacing:0.01em';
  return `
    <nav style="position:fixed;bottom:0;left:0;right:0;background:#fff;border-top:1px solid #e5e7eb;display:flex;align-items:center;z-index:100;padding-bottom:env(safe-area-inset-bottom,0px)">
      <button id="nav-admin-gestion" style="${base};${onAdmin?active:idle}">
        <span style="${iconStyle}">⚙️</span><span style="${labelStyle}">Gestión</span>
      </button>
      <button id="nav-admin-historial" style="${base};${isHistorial?active:idle}">
        <span style="${iconStyle}">📋</span><span style="${labelStyle}">Historial</span>
      </button>
      <button id="nav-admin-auditoria" style="flex:1;padding:0 2px 5px;border:none;background:none;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;touch-action:manipulation;position:relative;top:-10px">
        <div style="width:52px;height:52px;border-radius:50%;background:${isAudit?'#15803d':'#16a34a'};display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(22,163,74,0.4);transition:background 0.15s">
          <span style="color:#fff;font-size:1.8rem;line-height:1;font-weight:300">+</span>
        </div>
        <span style="${labelStyle};${isAudit?active:idle}">Nueva</span>
      </button>
      <button id="nav-admin-dashboard" style="${base};${isDashboard?active:idle}">
        <span style="${iconStyle}">📊</span><span style="${labelStyle}">Dashboard</span>
      </button>
      <button id="nav-admin-ranking" style="${base};${isDashboard&&state.dashboardView==='ranking'?active:idle}">
        <span style="${iconStyle}">🏆</span><span style="${labelStyle}">Ranking</span>
      </button>
    </nav>
    <div style="height:calc(68px + env(safe-area-inset-bottom,0px))"></div>`;
}

function renderUserBottomNav() {
  const auditScreens = new Set(['setup','cat-select','audit','incumplimientos','summary','success']);
  const histScreens  = new Set(['historial','historial-detalle']);
  const isAudit      = auditScreens.has(state.screen);
  const isHistorial  = histScreens.has(state.screen);
  const isDashboard  = state.screen === 'dashboard';
  const isCalendario = state.screen === 'calendario';
  const onWelcome    = state.screen === 'welcome';
  const rol          = state.user?.rol || '';
  const active = 'color:#e4001b;font-weight:700';
  const idle   = 'color:#9ca3af;font-weight:400';
  const base   = 'flex:1;padding:6px 2px 5px;border:none;background:none;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;touch-action:manipulation';
  const labelStyle = 'font-size:0.6rem;letter-spacing:0.01em';
  const centerBtn = `
    <button id="nav-user-auditoria" style="flex:1;padding:0 2px 5px;border:none;background:none;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;touch-action:manipulation;position:relative;top:-10px">
      <div style="width:52px;height:52px;border-radius:50%;background:${isAudit?'#15803d':'#16a34a'};display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(22,163,74,0.4)">
        <span style="color:#fff;font-size:1.8rem;line-height:1;font-weight:300">+</span>
      </div>
      <span style="${labelStyle};${isAudit?active:idle}">Nueva</span>
    </button>`;
  const isRanking = state.screen === 'ranking';
  const isGastos  = state.screen === 'gastos';
  if (rol === 'Franquiciado') {
    return `
    <nav style="position:fixed;bottom:0;left:0;right:0;background:#fff;border-top:1px solid #e5e7eb;display:flex;align-items:center;z-index:100;padding-bottom:env(safe-area-inset-bottom,0px)">
      <button id="nav-user-inicio" style="${base};${onWelcome?active:idle}">
        <span style="font-size:1.2rem;line-height:1">🏠</span><span style="${labelStyle}">Inicio</span>
      </button>
      <button id="nav-user-historial" style="${base};${isHistorial?active:idle}">
        <span style="font-size:1.2rem;line-height:1">📋</span><span style="${labelStyle}">Historial</span>
      </button>
      ${centerBtn}
      <button id="nav-user-dashboard" style="${base};${isDashboard?active:idle}">
        <span style="font-size:1.2rem;line-height:1">📊</span><span style="${labelStyle}">Dashboard</span>
      </button>
      <button id="nav-user-ranking" style="${base};${isRanking?active:idle}">
        <span style="font-size:1.2rem;line-height:1">🏆</span><span style="${labelStyle}">Ranking</span>
      </button>
    </nav>
    <div style="height:calc(68px + env(safe-area-inset-bottom,0px))"></div>`;
  }
  return `
    <nav style="position:fixed;bottom:0;left:0;right:0;background:#fff;border-top:1px solid #e5e7eb;display:flex;align-items:center;z-index:100;padding-bottom:env(safe-area-inset-bottom,0px)">
      <button id="nav-user-inicio" style="${base};${onWelcome?active:idle}">
        <span style="font-size:1.2rem;line-height:1">🏠</span><span style="${labelStyle}">Inicio</span>
      </button>
      <button id="nav-user-calendario" style="${base};${isCalendario?active:idle}">
        <span style="font-size:1.2rem;line-height:1;position:relative;display:inline-block">📅${(function(){const hoy=new Date().toISOString().slice(0,10);const cnt=(state.calendarioVisitas||[]).filter(function(v){return v.estado==='Pendiente'&&v.fecha>=hoy&&v.auditorEmail&&state.user&&v.auditorEmail.toLowerCase()===state.user.email.toLowerCase();}).length;return cnt>0?'<span style="position:absolute;top:-4px;right:-6px;background:#e4001b;color:#fff;border-radius:50%;width:14px;height:14px;font-size:0.55rem;font-weight:700;display:flex;align-items:center;justify-content:center;line-height:1">'+cnt+'</span>':'';}())}</span><span style="${labelStyle}">Calendario</span>
      </button>
      ${centerBtn}
      <button id="nav-user-dashboard" style="${base};${isDashboard?active:idle}">
        <span style="font-size:1.2rem;line-height:1">📊</span><span style="${labelStyle}">Dashboard</span>
      </button>
      <button id="nav-user-historial" style="${base};${isHistorial?active:idle}">
        <span style="font-size:1.2rem;line-height:1">📋</span><span style="${labelStyle}">Historial</span>
      </button>
    </nav>
    <div style="height:calc(68px + env(safe-area-inset-bottom,0px))"></div>`;
}

// ============================================================
// PANTALLA: CALENDARIO DE VISITAS
// ============================================================
function renderCalendario() {
  const u = state.user;
  if (!u) return '';
  const isAdmin = u.rol === 'Admin';

  if (state.calendarioLoading) {
    return `<div style="padding:24px;text-align:center"><div class="spinner"></div><p style="color:#6b7280;margin-top:12px;font-size:0.9rem">Cargando visitas...</p></div>`;
  }
  if (state.calendarioError) {
    return `<div style="padding:24px"><div style="background:#fff1f2;border:1px solid #fecaca;border-radius:10px;padding:16px;color:#e4001b;font-size:0.9rem">${escHtml(state.calendarioError)}</div></div>`;
  }
  if (!state.calendarioVisitas) {
    return `<div style="padding:24px;text-align:center"><p style="color:#6b7280;font-size:0.9rem">Cargando...</p></div>`;
  }

  const visitas = state.calendarioVisitas;
  const hoy = new Date();
  const hoyStr = hoy.getFullYear() + '-' + String(hoy.getMonth()+1).padStart(2,'0') + '-' + String(hoy.getDate()).padStart(2,'0');

  // ── Motivos de visita (reemplaza a los turnos) ──
  // El backend sigue recibiendo el parámetro `turno`: reusamos esa columna.
  const MOTIVOS = [
    { id: 'Auditoria',    label: 'Auditoría',    letra: 'A' },
    { id: 'Franco',       label: 'Franco',       letra: 'F' },
    { id: 'Capacitacion', label: 'Capacitación', letra: 'C' },
  ];
  const MOTIVO_LETRA = { 'Auditoria': 'A', 'Franco': 'F', 'Capacitacion': 'C' };
  const MOTIVO_LABEL = { 'Auditoria': 'Auditoría', 'Franco': 'Franco', 'Capacitacion': 'Capacitación' };

  // ── Colores por auditor ──
  // Paleta de 7 hues validada para daltonismo (protanopía/deuteranopía/tritanopía)
  // y contraste. NO agregar rojo: el rojo de marca marca "hoy" y "día seleccionado".
  // A partir del 8º auditor se usa gris — las iniciales siempre acompañan al color,
  // así que la identidad nunca depende solo del color.
  const AUDITOR_COLORS = ['#2563eb','#ea580c','#16a34a','#9333ea','#a16207','#0891b2','#db2777'];
  const AUDITOR_GRIS   = '#64748b';

  // Mapa email → color, estable: se ordena por email para que el color de cada
  // auditor no cambie al agregar o quitar otro.
  const auditoresOrdenados = (state.adminUsers || [])
    .filter(function(us) { return us.rol === 'Auditor'; })
    .map(function(us) { return String(us.email || '').toLowerCase(); })
    .sort();

  function colorAuditor(email) {
    const i = auditoresOrdenados.indexOf(String(email || '').toLowerCase());
    if (i === -1 || i >= AUDITOR_COLORS.length) return AUDITOR_GRIS;
    return AUDITOR_COLORS[i];
  }

  // "Hernán López" → "HL"; "Ana" → "AN"
  function iniciales(nombre) {
    const partes = String(nombre || '').trim().split(/\s+/).filter(Boolean);
    if (!partes.length) return '??';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  function estadobadge(estado) {
    if (estado === 'Realizada') return `<span style="display:inline-block;padding:2px 7px;border-radius:20px;font-size:0.72rem;font-weight:600;background:#dcfce7;color:#166534">${escHtml(estado)}</span>`;
    return `<span style="display:inline-block;padding:2px 7px;border-radius:20px;font-size:0.72rem;font-weight:600;background:#fef9c3;color:#854d0e">${escHtml(estado)}</span>`;
  }

  function formatFechaLarga(isoStr) {
    if (!isoStr) return '';
    const [y, m, d] = isoStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dias = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
    const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    return dias[dt.getDay()] + ' ' + d + ' de ' + meses[m - 1];
  }

  // ── ADMIN: 3 tabs ──
  if (isAdmin) {
    const mes  = state.calendarioMes;
    const anio = state.calendarioAnio;
    const tab  = state.calendarioTab || 'calendario';
    const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    const DIAS_CABECERA = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
    const mesStr = anio + '-' + String(mes + 1).padStart(2, '0');

    // Tabs pill buttons
    const tabsHtml = ['calendario','visitas','resumen'].map(function(t) {
      const labels = { calendario: '📅 Calendario', visitas: '📋 Visitas', resumen: '📊 Resumen' };
      const act = tab === t;
      return '<button data-cal-tab="' + t + '" style="flex:1;border:none;border-radius:8px;padding:8px 4px;font-size:0.75rem;font-weight:700;cursor:pointer;' + (act ? 'background:#1a1a1a;color:#fff' : 'background:#f3f4f6;color:#6b7280') + '">' + labels[t] + '</button>';
    }).join('');

    // Navegación de mes (usada en calendario y resumen)
    const navMesHtml = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">'
      + '<button id="btn-cal-prev-mes" style="background:none;border:1px solid #e5e7eb;border-radius:8px;padding:6px 12px;cursor:pointer;font-size:1rem;color:#374151">&#8249;</button>'
      + '<span style="font-weight:600;font-size:1rem;color:#1a1a1a">' + MESES[mes] + ' ' + anio + '</span>'
      + '<button id="btn-cal-next-mes" style="background:none;border:1px solid #e5e7eb;border-radius:8px;padding:6px 12px;cursor:pointer;font-size:1rem;color:#374151">&#8250;</button>'
      + '</div>';

    // ── TAB CALENDARIO ──
    let bodyHtml = '';
    let modalDia = '';
    if (tab === 'calendario') {
      const visitasPorDia = {};
      visitas.forEach(function(v) {
        if (!v.fecha.startsWith(mesStr)) return;
        if (!visitasPorDia[v.fecha]) visitasPorDia[v.fecha] = [];
        visitasPorDia[v.fecha].push(v);
      });

      // getDay() devuelve 0=Domingo; lo convertimos a 0=Lunes … 6=Domingo
      const primerDia = (new Date(anio, mes, 1).getDay() + 6) % 7;
      const diasEnMes = new Date(anio, mes + 1, 0).getDate();
      const estilosCal = '<style>'
        + '.cal-v{display:block;font-size:0.62rem;line-height:1.25;padding:1px 3px;border-radius:3px;'
        +   'color:#fff;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
        + '.cal-v .cal-det{display:none}'
        + '@media(min-width:760px){'
        +   '.cal-v{font-size:0.68rem;padding:2px 4px}'
        +   '.cal-v .cal-det{display:inline}'
        + '}'
        + '</style>';

      let celdasHtml = '';
      for (let i = 0; i < primerDia; i++) {
        celdasHtml += '<div style="min-height:44px;padding:4px;background:#f9fafb;border:1px solid #e5e7eb"></div>';
      }
      for (let d = 1; d <= diasEnMes; d++) {
        const dStr = anio + '-' + String(mes + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        const vsDay = visitasPorDia[dStr] || [];
        const isHoy = dStr === hoyStr;
        const isSel = dStr === state.calendarioDiaSeleccionado;

        // Una línea por visita: iniciales sobre el color del auditor.
        // En pantalla ancha se agrega " - Local - A".
        const items = vsDay.map(function(v) {
          const color = colorAuditor(v.auditorEmail);
          const ini   = iniciales(v.auditorNombre || v.auditorEmail);
          const esFranco = v.turno === 'Franco';
          const letra = MOTIVO_LETRA[v.turno] || '';
          // Franco no muestra local ni letra: el texto "Franco" ya lo dice todo
          const detalle = esFranco
            ? ' - Franco'
            : ' - ' + escHtml(v.local) + (letra ? ' - ' + letra : '');
          const titulo = ini + (esFranco ? ' - Franco' : ' - ' + v.local + (letra ? ' - ' + letra : ''));
          return '<span class="cal-v" style="background:' + color + '" title="' + escHtml(titulo) + '">'
            + escHtml(ini)
            + '<span class="cal-det">' + detalle + '</span>'
            + '</span>';
        }).join('');

        const borderStyle = isSel ? 'border:2px solid #e4001b' : (isHoy ? 'border:2px solid #16a34a' : 'border:1px solid #e5e7eb');
        const bgStyle     = isSel ? 'background:#fff1f2'      : (isHoy ? 'background:#f0fdf4'      : 'background:#fff');
        const numColor    = isHoy ? '#15803d' : (isSel ? '#e4001b' : '#1a1a1a');

        celdasHtml += '<div data-cal-dia="' + escHtml(dStr) + '" style="min-height:56px;padding:3px;cursor:pointer;overflow:hidden;' + bgStyle + ';' + borderStyle + ';border-radius:4px">'
          + '<div style="font-size:0.78rem;font-weight:' + (isHoy ? '700' : '500') + ';color:' + numColor + '">' + d + '</div>'
          + items
          + '</div>';
      }

      // Leyenda: un chip por auditor con su color, y las letras de motivo
      const leyendaAuditores = (state.adminUsers || [])
        .filter(function(us) { return us.rol === 'Auditor' && us.estado === 'Activo'; })
        .sort(function(a, b) { return String(a.email).toLowerCase() < String(b.email).toLowerCase() ? -1 : 1; })
        .map(function(us) {
          return '<div style="display:flex;align-items:center;gap:5px">'
            + '<span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:' + colorAuditor(us.email) + '"></span>'
            + '<span style="font-size:0.72rem;color:#6b7280">' + escHtml(iniciales(us.nombre)) + ' · ' + escHtml(us.nombre) + '</span>'
            + '</div>';
        }).join('');

      const leyendaMotivos = '<div style="font-size:0.7rem;color:#9ca3af;margin-top:6px">'
        + 'A = Auditoría · F = Franco · C = Capacitación</div>';

      const leyenda = leyendaAuditores;

      let resumenSemanalHtml = '';
      let coberturaLocalesHtml = '';

      // ── Resumen semanal por auditor ──
      // Las semanas coinciden con las filas de la grilla (lunes a domingo)
      const semanaDe = function(dia) {
        return Math.floor((primerDia + dia - 1) / 7) + 1;   // 1, 2, 3...
      };
      const totalSemanas = semanaDe(diasEnMes);

      // { emailAuditor: { nombre, semanas: { 1: {vis, fra}, ... }, totVis, totFra } }
      const porAuditor = {};
      visitas.forEach(function(v) {
        if (!v.fecha.startsWith(mesStr)) return;
        const dia = parseInt(v.fecha.slice(8, 10), 10);
        if (isNaN(dia)) return;
        const em = String(v.auditorEmail || '').toLowerCase();
        if (!porAuditor[em]) {
          porAuditor[em] = { nombre: v.auditorNombre || em, semanas: {}, totVis: 0, totFra: 0 };
        }
        const sem = semanaDe(dia);
        if (!porAuditor[em].semanas[sem]) porAuditor[em].semanas[sem] = { vis: 0, fra: 0 };
        if (v.turno === 'Franco') {
          porAuditor[em].semanas[sem].fra++; porAuditor[em].totFra++;
        } else {
          // Auditorías y capacitaciones suman como visita
          porAuditor[em].semanas[sem].vis++; porAuditor[em].totVis++;
        }
      });

      const emailsAud = Object.keys(porAuditor).sort(function(a, b) {
        return porAuditor[a].nombre.localeCompare(porAuditor[b].nombre);
      });

      let cabeceraSem = '<th style="text-align:left;padding:6px 8px;font-size:0.72rem;color:#6b7280;font-weight:700">Auditor</th>';
      for (let s = 1; s <= totalSemanas; s++) {
        cabeceraSem += '<th style="padding:6px 6px;font-size:0.72rem;color:#6b7280;font-weight:700;white-space:nowrap">Sem ' + s + '</th>';
      }
      cabeceraSem += '<th style="padding:6px 8px;font-size:0.72rem;color:#6b7280;font-weight:700">Total</th>';

      const filasSem = emailsAud.map(function(em) {
        const a = porAuditor[em];
        let celdas = '<td style="padding:7px 8px;white-space:nowrap">'
          + '<span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:' + colorAuditor(em) + ';margin-right:6px"></span>'
          + '<span style="font-size:0.82rem;font-weight:600;color:#1a1a1a">' + escHtml(a.nombre) + '</span></td>';

        for (let s = 1; s <= totalSemanas; s++) {
          const d = a.semanas[s] || { vis: 0, fra: 0 };
          celdas += '<td style="padding:7px 6px;text-align:center;font-size:0.78rem;white-space:nowrap">'
            + (d.vis ? '<span style="color:#1a1a1a;font-weight:700">' + d.vis + '</span><span style="color:#9ca3af"> vis</span>' : '<span style="color:#d1d5db">—</span>')
            + (d.fra ? '<span style="color:#9ca3af"> · </span><span style="color:#b45309;font-weight:700">' + d.fra + '</span><span style="color:#9ca3af"> fr</span>' : '')
            + '</td>';
        }

        celdas += '<td style="padding:7px 8px;text-align:center;font-size:0.78rem;white-space:nowrap;background:#f9fafb">'
          + '<span style="color:#1a1a1a;font-weight:700">' + a.totVis + '</span><span style="color:#9ca3af"> vis</span>'
          + (a.totFra ? '<span style="color:#9ca3af"> · </span><span style="color:#b45309;font-weight:700">' + a.totFra + '</span><span style="color:#9ca3af"> fr</span>' : '')
          + '</td>';

        return '<tr style="border-top:1px solid #f1f5f9">' + celdas + '</tr>';
      }).join('');

      resumenSemanalHtml = emailsAud.length === 0 ? '' :
        '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px;margin-bottom:14px">'
        + '<div style="font-size:0.75rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px">Por auditor y semana</div>'
        + '<div style="overflow-x:auto">'
        + '<table style="width:100%;border-collapse:collapse;min-width:340px">'
        + '<thead><tr>' + cabeceraSem + '</tr></thead>'
        + '<tbody>' + filasSem + '</tbody>'
        + '</table></div>'
        + '<div style="font-size:0.7rem;color:#9ca3af;margin-top:8px">vis = auditorías + capacitaciones · fr = francos</div>'
        + '</div>';

      // ── Cobertura de locales del mes ──
      // Blanco = sin visitas · Verde = 1 visita · Azul = 2 o más
      // Los francos no cuentan (no tienen local real)
      const visitasPorLocal = {};
      visitas.forEach(function(v) {
        if (!v.fecha.startsWith(mesStr)) return;
        if (v.turno === 'Franco') return;
        const ln = String(v.local || '').trim();
        if (!ln) return;
        visitasPorLocal[ln] = (visitasPorLocal[ln] || 0) + 1;
      });

      const localesTodos = (state.locales || []).map(function(l) { return l.nombre; }).sort();

      let sinVisita = 0, conUna = 0, conVarias = 0;
      const chipsLocales = localesTodos.map(function(ln) {
        const n = visitasPorLocal[ln] || 0;
        let bg, bd, tx;
        if (n === 0)      { bg = '#fff';     bd = '#e5e7eb'; tx = '#9ca3af'; sinVisita++; }
        else if (n === 1) { bg = '#f0fdf4';  bd = '#86efac'; tx = '#15803d'; conUna++;    }
        else              { bg = '#eff6ff';  bd = '#93c5fd'; tx = '#1d4ed8'; conVarias++; }
        return '<div style="background:' + bg + ';border:1px solid ' + bd + ';border-radius:8px;padding:6px 9px;display:flex;align-items:center;gap:6px">'
          + '<span style="font-size:0.78rem;font-weight:600;color:' + tx + '">' + escHtml(ln) + '</span>'
          + (n > 1 ? '<span style="font-size:0.7rem;font-weight:700;color:' + tx + ';background:#fff;border-radius:20px;padding:0 6px">' + n + '</span>' : '')
          + '</div>';
      }).join('');

      coberturaLocalesHtml = localesTodos.length === 0 ? '' :
        '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px;margin-bottom:14px">'
        + '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:10px">'
        + '<span style="font-size:0.75rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em">Cobertura de locales</span>'
        + '<span style="font-size:0.78rem;color:#6b7280">' + (conUna + conVarias) + ' de ' + localesTodos.length + ' con visita</span>'
        + '</div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:6px">' + chipsLocales + '</div>'
        + '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:10px">'
        +   '<div style="display:flex;align-items:center;gap:5px"><span style="width:10px;height:10px;border-radius:3px;background:#fff;border:1px solid #e5e7eb;display:inline-block"></span><span style="font-size:0.7rem;color:#6b7280">Sin visitas (' + sinVisita + ')</span></div>'
        +   '<div style="display:flex;align-items:center;gap:5px"><span style="width:10px;height:10px;border-radius:3px;background:#f0fdf4;border:1px solid #86efac;display:inline-block"></span><span style="font-size:0.7rem;color:#6b7280">1 visita (' + conUna + ')</span></div>'
        +   '<div style="display:flex;align-items:center;gap:5px"><span style="width:10px;height:10px;border-radius:3px;background:#eff6ff;border:1px solid #93c5fd;display:inline-block"></span><span style="font-size:0.7rem;color:#6b7280">2 o más (' + conVarias + ')</span></div>'
        + '</div></div>';

      bodyHtml = estilosCal + navMesHtml
        + '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:2px">'
        + DIAS_CABECERA.map(function(d) { return '<div style="text-align:center;font-size:0.7rem;font-weight:600;color:#6b7280;padding:4px 0">' + d + '</div>'; }).join('')
        + '</div>'
        + '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:12px">' + celdasHtml + '</div>'
        + '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:4px">' + leyenda + '</div>'
        + leyendaMotivos
        + resumenSemanalHtml    // ← Tarea 6
        + coberturaLocalesHtml; // ← Tarea 7

      // Modal
      if (state.calendarioDiaSeleccionado) {
        const dSel = state.calendarioDiaSeleccionado;
        const vsDia = visitasPorDia[dSel] || [];
        const vEdit = state.calEditandoVisita
          ? visitas.find(function(v) { return v.visitaId === state.calEditandoVisita; })
          : null;

        const visitasDelDiaHtml = vsDia.length === 0
          ? '<p style="color:#6b7280;font-size:0.85rem;margin:0 0 4px">Sin visitas asignadas.</p>'
          : vsDia.map(function(v) {
              return '<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #f1f5f9;flex-wrap:wrap">'
                + motivobadge(v.turno) + '<span style="font-size:0.88rem;font-weight:600;color:#1a1a1a">' + escHtml(v.local) + '</span>'
                + '<span style="font-size:0.82rem;color:#6b7280">' + escHtml(v.auditorNombre) + '</span>'
                + '<span style="margin-left:auto;display:flex;gap:6px;align-items:center">' + estadobadge(v.estado)
                + '<button data-cal-editar="' + escHtml(v.visitaId) + '" style="background:none;border:1px solid #e5e7eb;border-radius:6px;padding:2px 8px;cursor:pointer;font-size:0.72rem;color:#1d4ed8;touch-action:manipulation">✏️ Editar</button>'
                + '</span></div>';
            }).join('');

        const localesOpts = (state.locales||[]).map(function(l) {
          return '<option value="' + escHtml(l.nombre) + '">' + escHtml(l.nombre) + '</option>';
        }).join('');
        const auditoresOpts = (state.adminUsers||[])
          .filter(function(us) { return us.rol === 'Auditor'; })
          .filter(function(us) { return us.estado === 'Activo'; })
          .map(function(us) { return '<option value="' + escHtml(us.email) + '">' + escHtml(us.nombre) + '</option>'; })
          .join('');

        modalDia = '<div id="cal-modal-backdrop" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:400;display:flex;align-items:flex-end">'
          + '<div style="background:#fff;border-radius:20px 20px 0 0;width:100%;max-height:85vh;overflow-y:auto;padding:20px 16px 32px">'
          + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">'
          + '<div style="font-weight:700;font-size:1rem;color:#1a1a1a">📅 ' + formatFechaLarga(dSel) + '</div>'
          + '<button id="btn-cal-modal-close" style="background:none;border:none;font-size:1.4rem;color:#9ca3af;cursor:pointer;line-height:1;padding:0 4px">&times;</button>'
          + '</div>'
          + '<div style="margin-bottom:14px">' + visitasDelDiaHtml + '</div>'
          + '<div style="border-top:1px solid #e5e7eb;padding-top:14px">'
          + '<div style="font-weight:600;font-size:0.85rem;color:#374151;margin-bottom:10px">' + (vEdit ? 'Editar visita' : 'Agregar visita') + '</div>'
          + '<div style="display:flex;flex-direction:column;gap:10px">'
          + '<div><label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Motivo</label>'
          + '<select id="sel-cal-motivo" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:8px 10px;font-size:0.85rem;color:#1a1a1a;background:#fff">'
          + MOTIVOS.map(function(m) { return '<option value="' + m.id + '"' + (vEdit && vEdit.turno === m.id ? ' selected' : '') + '>' + m.label + '</option>'; }).join('')
          + '</select></div>'
          + '<div id="cal-local-wrap"><label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Local</label>'
          + '<select id="sel-cal-local" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:8px 10px;font-size:0.85rem;color:#1a1a1a;background:#fff">'
          + '<option value="">— Seleccioná un local —</option>'
          + (state.locales||[]).map(function(l) { return '<option value="' + escHtml(l.nombre) + '"' + (vEdit && vEdit.local === l.nombre ? ' selected' : '') + '>' + escHtml(l.nombre) + '</option>'; }).join('')
          + '</select></div>'
          + '<div><label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Auditor</label>'
          + '<select id="sel-cal-auditor" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:8px 10px;font-size:0.85rem;color:#1a1a1a;background:#fff">'
          + '<option value="">— Seleccioná un auditor —</option>'
          + (state.adminUsers||[]).filter(function(us) { return us.rol === 'Auditor'; }).filter(function(us) { return us.estado === 'Activo'; })
            .map(function(us) { return '<option value="' + escHtml(us.email) + '"' + (vEdit && vEdit.auditorEmail === us.email ? ' selected' : '') + '>' + escHtml(us.nombre) + '</option>'; }).join('')
          + '</select></div>'
          + (vEdit ? '<div><label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Fecha</label>'
            + '<input id="inp-cal-fecha" type="date" value="' + escHtml(vEdit.fecha) + '" style="width:100%;box-sizing:border-box;border:1px solid #e5e7eb;border-radius:8px;padding:8px 10px;font-size:0.85rem">'
            + '</div>' : '')
          + '<div id="cal-add-error" style="color:#e4001b;font-size:0.82rem;min-height:18px"></div>'
          + (vEdit
              ? '<div style="display:flex;gap:8px">'
                + '<button id="btn-cal-cancelar-edit" style="flex:1;background:#fff;color:#6b7280;border:1px solid #e5e7eb;border-radius:8px;padding:12px;font-size:0.88rem;font-weight:600;cursor:pointer">Cancelar</button>'
                + '<button id="btn-cal-guardar-edit" style="flex:2;background:#1d4ed8;color:#fff;border:none;border-radius:8px;padding:12px;font-size:0.88rem;font-weight:600;cursor:pointer">Guardar cambios</button>'
                + '</div>'
              : '<button id="btn-cal-agregar" style="background:#1a1a1a;color:#fff;border:none;border-radius:8px;padding:12px;font-size:0.88rem;font-weight:600;cursor:pointer">Agregar visita</button>')
          + '</div></div></div></div>';
      }
    }

    // ── TAB VISITAS ──
    if (tab === 'visitas') {
      const filtro = state.calendarioVisitasFiltro || 'proximas';
      const visitasFiltradas = visitas
        .filter(function(v) { return filtro === 'pasadas' ? (v.fecha < hoyStr && v.fecha.startsWith(mesStr)) : v.fecha >= hoyStr; })
        .sort(function(a, b) {
          if (filtro === 'pasadas') return a.fecha > b.fecha ? -1 : a.fecha < b.fecha ? 1 : 0; // más reciente primero
          return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0;
        });

      const pill = function(label, val) {
        const active = filtro === val;
        return '<button data-cal-filtro="' + val + '" style="border:none;border-radius:20px;padding:5px 14px;font-size:0.78rem;font-weight:600;cursor:pointer;'
          + (active ? 'background:#1a1a1a;color:#fff' : 'background:#f1f5f9;color:#6b7280') + '">' + label + '</button>';
      };
      const toggleHtml = '<div style="display:flex;gap:8px;margin-bottom:12px">'
        + pill('Próximas', 'proximas') + pill('Pasadas del mes', 'pasadas') + '</div>';

      const emptyMsg = filtro === 'pasadas'
        ? 'No hay visitas pasadas este mes.'
        : 'No hay visitas próximas.';

      const listaHtml = visitasFiltradas.length === 0
        ? '<p style="color:#6b7280;font-size:0.88rem;text-align:center;padding:32px 0">' + emptyMsg + '</p>'
        : visitasFiltradas.map(function(v) {
            const yaRealizada = v.estado === 'Realizada';
            return '<div style="display:flex;align-items:center;gap:8px;padding:12px 0;border-bottom:1px solid #f1f5f9;flex-wrap:wrap">'
              + '<div style="flex:1;min-width:0">'
              + '<div style="font-size:0.75rem;color:#6b7280">' + formatFechaLarga(v.fecha) + '</div>'
              + (v.turno === 'Franco' ? '' : '<div style="font-size:0.9rem;font-weight:600;color:#1a1a1a;margin-top:1px">' + escHtml(v.local) + '</div>')
              + '<div style="display:flex;gap:6px;align-items:center;margin-top:4px">' + motivobadge(v.turno) + '<span style="font-size:0.78rem;color:#6b7280">' + escHtml(v.auditorNombre) + '</span></div>'
              + '</div>'
              + '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">'
              + estadobadge(v.estado)
              + (!yaRealizada && filtro === 'pasadas'
                  ? '<button data-cal-realizar="' + escHtml(v.visitaId) + '" style="background:#dcfce7;border:none;border-radius:6px;padding:4px 8px;cursor:pointer;font-size:0.75rem;color:#166534;font-weight:600">✓ Realizada</button>'
                  : '')
              + '<button data-cal-borrar="' + escHtml(v.visitaId) + '" style="background:none;border:1px solid #e5e7eb;border-radius:6px;padding:4px 8px;cursor:pointer;font-size:0.75rem;color:#6b7280">Borrar</button>'
              + '</div></div>';
          }).join('');

      bodyHtml = '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px">'
        + toggleHtml + listaHtml + '</div>';
    }

    // ── TAB RESUMEN ──
    if (tab === 'resumen') {
      const visitasMes = visitas.filter(function(v) { return v.fecha.startsWith(mesStr); });

      // Por auditor
      const byAuditor = {};
      visitasMes.forEach(function(v) {
        if (!byAuditor[v.auditorNombre]) byAuditor[v.auditorNombre] = { total: 0, realizadas: 0 };
        byAuditor[v.auditorNombre].total++;
        if (v.estado === 'Realizada') byAuditor[v.auditorNombre].realizadas++;
      });
      // Por local
      const byLocal = {};
      visitasMes.forEach(function(v) {
        if (v.turno === 'Franco') return;   // los francos no tienen local real
        if (!byLocal[v.local]) byLocal[v.local] = { total: 0, realizadas: 0 };
        byLocal[v.local].total++;
        if (v.estado === 'Realizada') byLocal[v.local].realizadas++;
      });

      function statsRow(nombre, stats) {
        const pct = stats.total > 0 ? Math.round(stats.realizadas / stats.total * 100) : 0;
        const barColor = pct >= 80 ? '#16a34a' : pct >= 50 ? '#d97706' : '#e4001b';
        return '<div style="padding:10px 0;border-bottom:1px solid #f1f5f9">'
          + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">'
          + '<span style="font-size:0.85rem;font-weight:600;color:#1a1a1a">' + escHtml(nombre) + '</span>'
          + '<span style="font-size:0.78rem;color:#6b7280">' + stats.realizadas + '/' + stats.total + ' realizadas</span>'
          + '</div>'
          + '<div style="height:6px;background:#e5e7eb;border-radius:3px"><div style="height:6px;width:' + pct + '%;background:' + barColor + ';border-radius:3px"></div></div>'
          + '</div>';
      }

      const auditorRows = Object.keys(byAuditor).sort().map(function(n) { return statsRow(n, byAuditor[n]); }).join('');
      const localRows   = Object.keys(byLocal).sort().map(function(n) { return statsRow(n, byLocal[n]); }).join('');
      const emptyMsg    = '<p style="color:#9ca3af;font-size:0.85rem;text-align:center;padding:16px 0">Sin visitas este mes.</p>';

      // Locales visitados vs total de locales configurados
      const totalLocales   = (state.locales || []).length;
      const localesVisitados = Object.keys(byLocal).length;
      const pctLocales = totalLocales > 0 ? Math.round(localesVisitados / totalLocales * 100) : 0;
      const barLocColor = pctLocales >= 80 ? '#16a34a' : pctLocales >= 50 ? '#d97706' : '#e4001b';
      const resumenHeader = totalLocales > 0
        ? '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px;margin-bottom:14px">'
          + '<div style="font-size:0.75rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:10px">Cobertura del mes</div>'
          + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">'
          + '<span style="font-size:0.9rem;font-weight:600;color:#1a1a1a">Locales visitados</span>'
          + '<span style="font-size:1rem;font-weight:800;color:' + barLocColor + '">' + localesVisitados + ' / ' + totalLocales + '</span>'
          + '</div>'
          + '<div style="height:8px;background:#e5e7eb;border-radius:4px"><div style="height:8px;width:' + pctLocales + '%;background:' + barLocColor + ';border-radius:4px;transition:width .3s"></div></div>'
          + '<div style="font-size:0.72rem;color:#9ca3af;margin-top:4px;text-align:right">' + pctLocales + '% de cobertura</div>'
          + '</div>'
        : '';

      bodyHtml = navMesHtml
        + resumenHeader
        + '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px;margin-bottom:14px">'
        + '<div style="font-size:0.75rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px">Por auditor</div>'
        + (auditorRows || emptyMsg) + '</div>'
        + '<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px">'
        + '<div style="font-size:0.75rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px">Por local</div>'
        + (localRows || emptyMsg) + '</div>';
    }

    return '<div style="padding:16px">'
      + '<h2 style="font-size:1.1rem;font-weight:700;color:#1a1a1a;margin:0 0 14px">Calendario de Visitas</h2>'
      + '<div style="display:flex;gap:6px;margin-bottom:16px">' + tabsHtml + '</div>'
      + bodyHtml
      + '</div>'
      + modalDia;
  }

  // ── AUDITOR: solo lista con acordeón ──
  const misVisitas = visitas
    .filter(v => v.fecha >= hoyStr)
    .sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);

  const listaAuditorHtml = misVisitas.length === 0
    ? `<p style="color:#6b7280;font-size:0.88rem;text-align:center;padding:24px 0">No tenés visitas próximas asignadas.</p>`
    : misVisitas.map(v => {
        const fallas = state.calendarioFallas[v.local];
        const cargando = state.calendarioFallasCargando[v.visitaId];
        let acordeonBody = '';
        if (cargando) {
          acordeonBody = `<div style="padding:10px;text-align:center"><div class="spinner" style="width:20px;height:20px;border-width:2px"></div></div>`;
        } else if (fallas) {
          if (!fallas.length) {
            acordeonBody = `<p style="font-size:0.82rem;color:#6b7280;padding:8px 0">Sin auditorías previas para este local.</p>`;
          } else {
            acordeonBody = fallas.map(aud => {
              const fallasHtml = aud.fallas.length === 0
                ? `<p style="font-size:0.82rem;color:#16a34a;margin:4px 0 0">Sin fallas en esta auditoría.</p>`
                : aud.fallas.map(f => {
                    const isCrit = f.importancia.toLowerCase().includes('critico') || f.importancia.toLowerCase().includes('crítico');
                    const bg   = isCrit ? '#fff1f2' : '#fff7ed';
                    const text = isCrit ? '#b91c1c'  : '#c2410c';
                    return `<div style="padding:6px 8px;border-radius:6px;background:${bg};margin-bottom:4px">
                      <div style="font-size:0.8rem;font-weight:600;color:${text}">${escHtml(f.control)}</div>
                      <div style="font-size:0.75rem;color:#6b7280">${escHtml(f.categoria)} · ${escHtml(f.respuesta)}</div>
                    </div>`;
                  }).join('');
              return `<div style="margin-bottom:10px">
                <div style="font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:6px">Auditoría: ${formatFechaLarga(aud.fecha)}</div>
                ${fallasHtml}
              </div>`;
            }).join('');
          }
        }

        const expanded = !!fallas || !!cargando;

        return `
          <div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px;margin-bottom:10px">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:${expanded?'10':'0'}px">
              <div style="flex:1;min-width:0">
                <div style="font-size:0.78rem;color:#6b7280">${formatFechaLarga(v.fecha)}</div>
                ${v.turno !== 'Franco' ? `<div style="font-size:0.95rem;font-weight:700;color:#1a1a1a;margin-top:2px">${escHtml(v.local)}</div>` : ''}
                <div style="display:flex;gap:6px;align-items:center;margin-top:4px">${motivobadge(v.turno)}${estadobadge(v.estado)}</div>
              </div>
              ${v.turno !== 'Franco' ? `<button data-cal-fallas-local="${escHtml(v.local)}" data-cal-fallas-visita="${escHtml(v.visitaId)}" style="background:none;border:1px solid #e5e7eb;border-radius:8px;padding:6px 10px;cursor:pointer;font-size:0.78rem;color:#6b7280;white-space:nowrap">
                ${expanded ? 'Ocultar' : 'Ver fallas anteriores'}
              </button>` : ''}
            </div>
            ${expanded ? `<div style="margin-top:8px;padding-top:10px;border-top:1px solid #f1f5f9">${acordeonBody}</div>` : ''}
          </div>`;
      }).join('');

  return `
    <div style="padding:16px;max-width:600px;margin:0 auto">
      <h2 style="font-size:1.1rem;font-weight:700;color:#1a1a1a;margin:0 0 16px">Mis Próximas Visitas</h2>
      ${listaAuditorHtml}
    </div>`;
}

// Chip de motivo de visita
function motivobadge(motivo) {
  const BG   = { 'Auditoria': '#eff6ff', 'Franco': '#f1f5f9', 'Capacitacion': '#f0fdf4' };
  const TEXT = { 'Auditoria': '#1d4ed8', 'Franco': '#475569', 'Capacitacion': '#15803d' };
  const LBL  = { 'Auditoria': 'Auditoría', 'Franco': 'Franco', 'Capacitacion': 'Capacitación' };
  const bg    = BG[motivo]   || '#f1f5f9';
  const text  = TEXT[motivo] || '#64748b';
  const label = LBL[motivo]  || motivo;   // visitas viejas: muestra el valor tal cual
  return `<span style="display:inline-block;padding:2px 7px;border-radius:20px;font-size:0.72rem;font-weight:600;background:${bg};color:${text}">${escHtml(label)}</span>`;
}

// ============================================================
// GASTOS / VIÁTICOS
// ============================================================
function fmtPesos(n) {
  return '$' + Math.round(n).toLocaleString('es-AR');
}
function driveImgUrl(url) {
  if (!url) return '';
  var m = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (!m) m = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w600';
  return url;
}
function mesLabel(mes) {
  if (!mes) return '';
  const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const [y, m] = mes.split('-');
  return meses[parseInt(m,10)-1] + ' ' + y;
}
function prevMes(mes) {
  const [y, m] = mes.split('-').map(Number);
  return m === 1 ? (y-1) + '-12' : y + '-' + String(m-1).padStart(2,'0');
}
function nextMes(mes) {
  const [y, m] = mes.split('-').map(Number);
  return m === 12 ? (y+1) + '-01' : y + '-' + String(m+1).padStart(2,'0');
}
const CAT_ICONS = { 'ALIMENTOS/BEBIDAS': '🍽️', 'TRANSPORTE': '🚗', 'OTROS': '📦' };
const CATEGORIAS = ['ALIMENTOS/BEBIDAS', 'TRANSPORTE', 'OTROS'];

function renderGastos() {
  const mes = state.gastosMes || new Date().toISOString().slice(0,7);
  const d = state.gastosData;
  const gastos = d ? d.gastos : null;
  const viaticos = d ? (d.viaticos || 0) : 0;
  const totalGastado = d ? (d.totalGastado || 0) : 0;
  const saldo = viaticos - totalGastado;
  const pct = viaticos > 0 ? Math.min(100, Math.round(totalGastado / viaticos * 100)) : 0;
  const barColor = pct >= 90 ? '#ef4444' : pct >= 70 ? '#f97316' : '#16a34a';
  const pb = 'padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))';
  const loading = d === null;

  const warningBanner = d && totalGastado >= 0.9 * viaticos ? `
    <div style="background:#fff7ed;border:1px solid #f97316;border-radius:10px;padding:12px 14px;margin-bottom:12px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <span style="font-size:0.83rem;color:#9a3412;flex:1">⚠️ Estás por agotar tus viáticos</span>
      <button id="btn-solicitar-viaticos" style="background:#f97316;color:#fff;border:none;border-radius:8px;padding:6px 12px;font-size:0.78rem;cursor:pointer;font-weight:600">Solicitar más</button>
    </div>` : '';

  const listHtml = loading ? `<div style="text-align:center;padding:40px 0;color:#94a3b8">Cargando...</div>` :
    gastos && gastos.length ? gastos.map(g => `
    <div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:12px 14px;display:flex;align-items:center;gap:12px;margin-bottom:8px">
      <span style="font-size:1.4rem">${CAT_ICONS[g.categoria] || '📦'}</span>
      <div style="flex:1;min-width:0">
        <div style="font-size:0.88rem;font-weight:600;color:#1a1a1a">${escHtml(g.categoria)}</div>
        ${g.descripcion ? `<div style="font-size:0.75rem;color:#9ca3af;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(g.descripcion)}</div>` : ''}
        <div style="font-size:0.75rem;color:#6b7280">${escHtml((g.fecha||'').split('-').reverse().join('/'))}</div>
      </div>
      <div style="font-size:0.95rem;font-weight:700;color:#1a1a1a;margin-right:8px">${fmtPesos(g.importe)}</div>
      <button id="btn-gasto-edit-${escHtml(g.gastoId)}" style="background:none;border:none;cursor:pointer;padding:4px;font-size:1.1rem;color:#6b7280">✏️</button>
    </div>`).join('') :
    `<div style="text-align:center;padding:40px 0;color:#94a3b8">No hay gastos registrados este mes.</div>`;

  return `
  <div style="padding:16px 16px 0;${pb}">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;background:#f3f4f6;border-radius:10px;padding:6px 10px">
      <button id="btn-gastos-mes-prev" style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;cursor:pointer;padding:4px 12px;font-size:1.1rem;color:#374151">‹</button>
      <span style="font-size:0.95rem;font-weight:700;color:#1a1a1a">${mesLabel(mes)}</span>
      <button id="btn-gastos-mes-next" style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;cursor:pointer;padding:4px 12px;font-size:1.1rem;color:#374151">›</button>
    </div>
    <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px">
        <div><div style="font-size:0.72rem;color:#6b7280;text-transform:uppercase;letter-spacing:0.05em">Viáticos</div><div style="font-size:1rem;font-weight:700;color:#1a1a1a">${fmtPesos(viaticos)}</div></div>
        <div style="text-align:center"><div style="font-size:0.72rem;color:#6b7280;text-transform:uppercase;letter-spacing:0.05em">Gastado</div><div style="font-size:1rem;font-weight:700;color:#ef4444">${fmtPesos(totalGastado)}</div></div>
        <div style="text-align:right"><div style="font-size:0.72rem;color:#6b7280;text-transform:uppercase;letter-spacing:0.05em">Saldo</div><div style="font-size:1rem;font-weight:700;color:${saldo<0?'#ef4444':'#16a34a'}">${fmtPesos(saldo)}</div></div>
      </div>
      <div style="height:8px;background:#e5e7eb;border-radius:4px;overflow:hidden">
        <div style="height:100%;width:${pct}%;background:${barColor};border-radius:4px;transition:width 0.3s"></div>
      </div>
    </div>
    ${d && d.ingresos && d.ingresos.length ? `
    <div style="margin-bottom:14px">
      <div style="font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:6px">Ingresos de viáticos</div>
      ${d.ingresos.map(ing => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:#f0fdf4;border-radius:8px;margin-bottom:4px">
        <span style="font-size:0.78rem;color:#16a34a;font-weight:600">+ ${fmtPesos(ing.importe)}</span>
        <span style="font-size:0.72rem;color:#6b7280">${escHtml(ing.fecha)}</span>
      </div>`).join('')}
    </div>` : ''}
    ${warningBanner}
    <button id="btn-registrar-gasto" style="width:100%;background:#16a34a;color:#fff;border:none;border-radius:10px;padding:13px;font-size:0.95rem;font-weight:600;cursor:pointer;margin-bottom:14px">+ Registrar gasto</button>
    ${listHtml}
    ${state.gastosSolicitarModal ? `
    <div id="solicitar-modal-backdrop" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:200;display:flex;align-items:flex-end">
      <div style="background:#fff;border-radius:18px 18px 0 0;padding:22px 20px 32px;width:100%;box-sizing:border-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <div style="font-size:0.9rem;font-weight:700;color:#1a1a1a">Solicitar viáticos</div>
          <button id="btn-solicitar-modal-close" style="background:none;border:none;font-size:1.3rem;cursor:pointer;color:#6b7280">✕</button>
        </div>
        <div style="font-size:0.75rem;color:#374151;margin-bottom:4px">Importe solicitado</div>
        <div style="position:relative;margin-bottom:12px">
          <span style="position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:0.95rem;color:#6b7280;font-weight:600">$</span>
          <input id="inp-solicitar-importe" type="text" inputmode="decimal" placeholder="0" style="width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:8px;padding:10px 12px 10px 28px;font-size:1rem">
        </div>
        <div style="font-size:0.75rem;color:#374151;margin-bottom:4px">Comentario</div>
        <textarea id="inp-solicitar-comentario" rows="3" placeholder="Ej: Necesito más para el viaje del viernes..." style="width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:8px;padding:10px 12px;font-size:0.9rem;resize:none;margin-bottom:14px"></textarea>
        <button id="btn-solicitar-enviar" style="width:100%;background:#f97316;color:#fff;border:none;border-radius:10px;padding:13px;font-size:0.95rem;font-weight:600;cursor:pointer">Enviar solicitud</button>
      </div>
    </div>` : ''}
  </div>`;
}

function renderGastosForm() {
  const g = state.gastosEditing;
  const isEdit = !!g;
  const now = new Date();
  const hoyISO = (function() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  })();
  const fechaGasto = (g && g.fecha) ? String(g.fecha).slice(0, 10) : hoyISO;
  const currentMes = now.toISOString().slice(0,7);
  const viewedMes  = state.gastosMes || currentMes;
  const defaultFecha = viewedMes === currentMes
    ? now.toISOString().slice(0,10)
    : (function(){ const [y,m] = viewedMes.split('-').map(Number); return new Date(Date.UTC(y,m,0)).toISOString().slice(0,10); })();
  const fecha = g ? g.fecha : defaultFecha;
  const hora  = g ? g.hora  : now.toTimeString().slice(0,5);
  const cat   = g ? g.categoria : 'ALIMENTOS/BEBIDAS';
  const imp   = g ? g.importe : '';
  const desc  = g ? (g.descripcion || '') : '';
  const foto  = g ? g.fotoUrl : '';
  const pb = 'padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))';
  return `
  <div style="padding:16px;${pb}">
    <h2 style="font-size:1.05rem;font-weight:700;margin-bottom:18px;color:#1a1a1a">${isEdit ? 'Editar gasto' : 'Nuevo gasto'}</h2>
    <div style="margin-bottom:14px">
      <label style="font-size:0.82rem;font-weight:600;color:#374151;display:block;margin-bottom:6px">Categoría</label>
      <select id="sel-gasto-cat" style="width:100%;border:1px solid #d1d5db;border-radius:8px;padding:10px 12px;font-size:0.92rem;background:#fff">
        ${CATEGORIAS.map(c=>`<option value="${c}" ${c===cat?'selected':''}>${CAT_ICONS[c]} ${c}</option>`).join('')}
      </select>
    </div>
    <div style="margin-bottom:14px">
      <label style="font-size:0.82rem;font-weight:600;color:#374151;display:block;margin-bottom:6px">Descripción</label>
      <input id="inp-gasto-desc" type="text" maxlength="80" value="${escHtml(desc)}" placeholder="Ej: taxi al local, almuerzo con cliente..." style="width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:8px;padding:10px 12px;font-size:0.92rem">
    </div>
    <div style="margin-bottom:14px">
      <label style="font-size:0.82rem;font-weight:600;color:#374151;display:block;margin-bottom:6px">Importe</label>
      <div style="position:relative">
        <span style="position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:0.95rem;color:#6b7280;font-weight:600">$</span>
        <input id="inp-gasto-importe" type="text" inputmode="decimal" value="${imp ? String(imp).replace('.', ',') : ''}" placeholder="0,00" style="width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:8px;padding:10px 12px 10px 28px;font-size:0.92rem">
      </div>
    </div>
    <div style="margin-bottom:14px">
      <label style="font-size:0.82rem;font-weight:600;color:#374151;display:block;margin-bottom:6px">Foto del ticket *</label>
      <div id="gasto-foto-current" style="margin-bottom:8px">
        ${(foto && !state.gastosPhotoRemoved) ? `
          <div style="display:inline-flex;align-items:flex-start;gap:6px">
            <img src="${escHtml(driveImgUrl(foto))}" style="max-width:100px;max-height:100px;border-radius:8px;border:1px solid #e5e7eb">
            <button id="btn-gasto-foto-remove" style="background:#ef4444;color:#fff;border:none;border-radius:50%;width:22px;height:22px;cursor:pointer;font-size:0.75rem;line-height:1;display:flex;align-items:center;justify-content:center;flex-shrink:0">✕</button>
          </div>` : ''}
      </div>
      <div id="gasto-foto-preview" style="margin-bottom:8px"></div>
      ${(!foto || state.gastosPhotoRemoved) ? `
        <label style="display:inline-block;background:#f3f4f6;border:1px solid #d1d5db;border-radius:8px;padding:8px 14px;cursor:pointer;font-size:0.83rem;color:#374151">
          📎 Adjuntar foto
          <input id="inp-gasto-foto" type="file" accept="image/*" style="display:none">
        </label>` : `
        <label style="display:inline-block;background:#f3f4f6;border:1px solid #d1d5db;border-radius:8px;padding:8px 14px;cursor:pointer;font-size:0.83rem;color:#374151">
          🔄 Reemplazar foto
          <input id="inp-gasto-foto" type="file" accept="image/*" style="display:none">
        </label>`}
    </div>
    <div style="margin-bottom:14px">
      <label style="font-size:0.82rem;font-weight:600;color:#374151;display:block;margin-bottom:6px">Fecha del gasto</label>
      <input id="inp-gasto-fecha" type="date" value="${escHtml(fechaGasto)}" max="${hoyISO}"
        style="width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:8px;padding:10px 12px;font-size:0.92rem;background:#fff">
      <div style="font-size:0.72rem;color:#9ca3af;margin-top:4px">Si cargás un gasto de otro día, cambiá la fecha.</div>
    </div>
    <div style="display:flex;gap:10px">
      <button id="btn-gastos-form-save" style="flex:1;background:#16a34a;color:#fff;border:none;border-radius:10px;padding:13px;font-size:0.95rem;font-weight:600;cursor:pointer">Guardar</button>
      <button id="btn-gastos-form-cancel" style="flex:1;background:#f3f4f6;color:#374151;border:1px solid #d1d5db;border-radius:10px;padding:13px;font-size:0.95rem;cursor:pointer">Cancelar</button>
    </div>
    ${isEdit ? `<button id="btn-gastos-form-delete" style="width:100%;background:#fff;color:#ef4444;border:1px solid #ef4444;border-radius:10px;padding:11px;font-size:0.9rem;cursor:pointer;margin-top:8px">Eliminar gasto</button>` : ''}
  </div>`;
}

function renderAdminGastos() {
  const mes = state.adminGastosMes || new Date().toISOString().slice(0,7);
  const d = state.adminGastosData;
  const pb = 'padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))';
  const listHtml = !d ? `<div style="text-align:center;padding:40px 0;color:#94a3b8">Cargando...</div>` :
    d.auditores.length === 0 ? `<div style="text-align:center;padding:40px 0;color:#94a3b8">No hay auditores.</div>` :
    d.auditores.map(a => {
      const saldo = a.viaticos - a.totalGastado;
      const saldoColor = saldo < 0 ? '#ef4444' : saldo < a.viaticos * 0.1 ? '#f97316' : '#16a34a';
      return `
      <button id="btn-admin-gastos-aud-${escHtml(a.email)}" style="width:100%;background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:12px 14px;text-align:left;cursor:pointer;margin-bottom:8px;display:flex;align-items:center;gap:10px">
        <div style="flex:1;min-width:0">
          <div style="font-size:0.88rem;font-weight:600;color:#1a1a1a">${escHtml(a.nombre)}</div>
          <div style="font-size:0.75rem;color:#6b7280">${fmtPesos(a.totalGastado)} / ${fmtPesos(a.viaticos)}</div>
        </div>
        <div style="font-size:0.9rem;font-weight:700;color:${saldoColor}">${fmtPesos(saldo)}</div>
        <span style="color:#9ca3af">›</span>
      </button>`;
    }).join('');
  return `
  <div style="padding:16px 16px 0;${pb}">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:16px">
      <button id="btn-admin-gastos-back" style="background:none;border:none;cursor:pointer;padding:4px;font-size:1.1rem;color:#6b7280">‹</button>
      <span style="font-size:1rem;font-weight:700;flex:1">Viáticos</span>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;background:#f3f4f6;border-radius:10px;padding:6px 10px">
      <button id="btn-admin-gastos-mes-prev" style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;cursor:pointer;padding:4px 12px;font-size:1.1rem;color:#374151">‹</button>
      <span style="font-size:0.95rem;font-weight:700;color:#1a1a1a">${mesLabel(mes)}</span>
      <button id="btn-admin-gastos-mes-next" style="background:#fff;border:1px solid #e5e7eb;border-radius:8px;cursor:pointer;padding:4px 12px;font-size:1.1rem;color:#374151">›</button>
    </div>
    ${d ? (function(){
      const totalViat = d.auditores.reduce((s,a)=>s+(a.viaticos||0),0);
      const totalGast = d.auditores.reduce((s,a)=>s+(a.totalGastado||0),0);
      const totalSald = totalViat - totalGast;
      const saldColor = totalSald < 0 ? '#ef4444' : '#16a34a';
      return `<div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;padding:12px 16px;margin-bottom:12px;display:flex;justify-content:space-between">
        <div><div style="font-size:0.68rem;color:#6b7280;text-transform:uppercase">Total viáticos</div><div style="font-size:0.9rem;font-weight:700;color:#1a1a1a">${fmtPesos(totalViat)}</div></div>
        <div style="text-align:center"><div style="font-size:0.68rem;color:#6b7280;text-transform:uppercase">Total gastado</div><div style="font-size:0.9rem;font-weight:700;color:#ef4444">${fmtPesos(totalGast)}</div></div>
        <div style="text-align:right"><div style="font-size:0.68rem;color:#6b7280;text-transform:uppercase">Saldo total</div><div style="font-size:0.9rem;font-weight:700;color:${saldColor}">${fmtPesos(totalSald)}</div></div>
      </div>`;
    })() : ''}
    ${listHtml}
  </div>`;
}

function renderAdminGastosDetalle() {
  const mes = state.adminGastosMes || new Date().toISOString().slice(0,7);
  const email = state.adminGastosAuditor;
  const d = state.adminGastosData;
  const pb = 'padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))';
  if (!d || !email) return `<div style="padding:16px">Sin datos.</div>`;
  const aud = d.auditores.find(a => a.email === email);
  if (!aud) return `<div style="padding:16px">Auditor no encontrado.</div>`;
  const saldo = aud.viaticos - aud.totalGastado;
  const gastosHtml = aud.gastos.length === 0 ? `<div style="text-align:center;padding:20px 0;color:#94a3b8">Sin gastos.</div>` :
    aud.gastos.map(g => `
<button id="btn-admin-gasto-row-${escHtml(g.gastoId)}" style="width:100%;background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:10px 12px;display:flex;align-items:center;gap:10px;margin-bottom:6px;text-align:left;cursor:pointer">
  <span style="font-size:1.2rem">${CAT_ICONS[g.categoria]||'📦'}</span>
  <div style="flex:1;min-width:0">
    <div style="font-size:0.85rem;font-weight:600;color:#1a1a1a">${escHtml(g.categoria)}</div>
    ${g.descripcion ? `<div style="font-size:0.72rem;color:#9ca3af;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(g.descripcion)}</div>` : ''}
    <div style="font-size:0.72rem;color:#6b7280">${escHtml((g.fecha||'').split('-').reverse().join('/'))}</div>
  </div>
  <div style="font-size:0.9rem;font-weight:700;color:#1a1a1a">${fmtPesos(g.importe)}</div>
  <span style="color:#9ca3af;font-size:0.8rem">›</span>
</button>`).join('');
  const modalHtml = state.adminGastoModal ? (function() {
    const mg = state.adminGastoModal;
    return `
  <div id="admin-gasto-modal-backdrop" style="position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:200;display:flex;align-items:flex-end">
    <div style="background:#fff;border-radius:16px 16px 0 0;padding:20px 16px;width:100%;box-sizing:border-box;max-height:80vh;overflow-y:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
        <div style="display:flex;align-items:center;gap:10px">
          <span style="font-size:1.6rem">${CAT_ICONS[mg.categoria]||'📦'}</span>
          <div>
            <div style="font-size:0.95rem;font-weight:700;color:#1a1a1a">${escHtml(mg.categoria)}</div>
            ${mg.descripcion ? `<div style="font-size:0.78rem;color:#6b7280">${escHtml(mg.descripcion)}</div>` : ''}
          </div>
        </div>
        <button id="btn-admin-gasto-modal-close" style="background:none;border:none;cursor:pointer;font-size:1.3rem;color:#6b7280;padding:4px">✕</button>
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:12px">
        <div><div style="font-size:0.7rem;color:#6b7280;text-transform:uppercase">Importe</div><div style="font-size:1.1rem;font-weight:700;color:#1a1a1a">${fmtPesos(mg.importe)}</div></div>
        <div style="text-align:right"><div style="font-size:0.7rem;color:#6b7280;text-transform:uppercase">Fecha</div><div style="font-size:0.85rem;font-weight:600;color:#1a1a1a">${escHtml((mg.fecha||'').split('-').reverse().join('/'))} ${escHtml(mg.hora||'')}</div></div>
      </div>
      ${mg.fotoUrl ? `<div style="text-align:center;margin-top:8px"><img src="${escHtml(driveImgUrl(mg.fotoUrl))}" style="max-width:100%;max-height:300px;border-radius:10px;border:1px solid #e5e7eb"></div>` : `<div style="text-align:center;color:#94a3b8;font-size:0.83rem;padding:20px 0">Sin foto adjunta</div>`}
    </div>
  </div>`;
  })() : '';
  return modalHtml + `
  <div style="padding:16px 16px 0;${pb}">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:16px">
      <button id="btn-admin-gastos-detalle-back" style="background:none;border:none;cursor:pointer;padding:4px;font-size:1.1rem;color:#6b7280">‹</button>
      <div style="flex:1;min-width:0">
        <div style="font-size:1rem;font-weight:700;color:#1a1a1a">${escHtml(aud.nombre)}</div>
        <div style="font-size:0.78rem;color:#6b7280">${mesLabel(mes)}</div>
      </div>
    </div>
    <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <div>
          <div style="font-size:0.72rem;color:#6b7280;text-transform:uppercase">Viáticos acumulados</div>
          <div style="font-size:1rem;font-weight:700;color:#1a1a1a" id="admin-viat-display">${fmtPesos(aud.viaticos)}</div>
        </div>
        <button id="btn-admin-viat-edit" style="width:32px;height:32px;border-radius:50%;background:#16a34a;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;font-size:1.3rem;font-weight:300;line-height:1">+</button>
      </div>
      <div id="admin-viat-form" style="display:none;margin-bottom:8px;border-top:1px solid #e5e7eb;padding-top:10px">
        <div style="display:flex;flex-direction:column;gap:6px">
          <div style="font-size:0.75rem;color:#6b7280">Agregar monto a viáticos</div>
          <div style="display:flex;gap:8px;align-items:center">
            <input id="inp-admin-viat" type="text" inputmode="decimal" placeholder="0" style="flex:1;border:1px solid #d1d5db;border-radius:8px;padding:8px 10px;font-size:0.9rem">
            <button id="btn-admin-viat-save" style="background:#16a34a;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-size:0.83rem;cursor:pointer;font-weight:600">Guardar</button>
            <button id="btn-admin-viat-cancel" style="background:#f3f4f6;border:1px solid #d1d5db;border-radius:8px;padding:8px 12px;font-size:0.83rem;cursor:pointer">✕</button>
          </div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:4px">
        <div><div style="font-size:0.72rem;color:#6b7280;text-transform:uppercase">Gastado</div><div style="font-size:0.95rem;font-weight:700;color:#ef4444">${fmtPesos(aud.totalGastado)}</div></div>
        <div style="text-align:right"><div style="font-size:0.72rem;color:#6b7280;text-transform:uppercase">Saldo</div><div style="font-size:0.95rem;font-weight:700;color:${saldo<0?'#ef4444':'#16a34a'}">${fmtPesos(saldo)}</div></div>
      </div>
    </div>
    ${aud.ingresos && aud.ingresos.length ? `
    <div style="margin-bottom:14px">
      <div style="font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:6px">Ingresos de viáticos</div>
      ${aud.ingresos.map(ing => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:#f0fdf4;border-radius:8px;margin-bottom:4px">
        <span style="font-size:0.78rem;color:#16a34a;font-weight:600">+ ${fmtPesos(ing.importe)}</span>
        <span style="font-size:0.72rem;color:#6b7280">${escHtml(ing.fecha)}</span>
        ${ing.viaticoId ? `<button id="btn-viat-edit-${escHtml(ing.viaticoId)}" style="background:none;border:none;cursor:pointer;padding:2px 4px;font-size:0.85rem;color:#9ca3af">✎</button>` : ''}
      </div>`).join('')}
    </div>` : ''}
    ${state.adminViatModal ? (function(){
      const vm = state.adminViatModal;
      return `<div id="admin-viat-modal-backdrop" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:200;display:flex;align-items:flex-end">
        <div style="background:#fff;border-radius:18px 18px 0 0;padding:22px 20px 32px;width:100%;box-sizing:border-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
            <div style="font-size:0.85rem;font-weight:700;color:#1a1a1a">Editar ingreso</div>
            <button id="btn-viat-modal-close" style="background:none;border:none;font-size:1.3rem;cursor:pointer;color:#6b7280">✕</button>
          </div>
          <div style="font-size:0.75rem;color:#6b7280;margin-bottom:10px">${escHtml(vm.fecha)}</div>
          <div style="font-size:0.75rem;color:#374151;margin-bottom:4px">Importe</div>
          <input id="inp-viat-modal" type="text" inputmode="decimal" value="${escHtml(String(vm.importe))}" style="width:100%;border:1px solid #d1d5db;border-radius:8px;padding:10px 12px;font-size:1rem;box-sizing:border-box;margin-bottom:14px">
          <button id="btn-viat-modal-save" style="width:100%;background:#16a34a;color:#fff;border:none;border-radius:10px;padding:13px;font-size:0.95rem;font-weight:600;cursor:pointer;margin-bottom:8px">Guardar</button>
          <button id="btn-viat-modal-delete" style="width:100%;background:#fff;color:#ef4444;border:1px solid #fca5a5;border-radius:10px;padding:13px;font-size:0.95rem;font-weight:600;cursor:pointer">Eliminar ingreso</button>
        </div>
      </div>`;
    })() : ''}
    <div style="font-size:0.82rem;font-weight:600;color:#374151;margin-bottom:8px">Gastos del mes</div>
    ${gastosHtml}
  </div>`;
}

function renderAdmin() {
  const u = state.user;
  if (!u || u.rol !== 'Admin') return `<div class="screen-center"><p>Acceso denegado.</p></div>`;
  const tab = state.adminTab || 'menu';
  if (tab === 'menu')      return renderAdminMenu();
  if (tab === 'usuarios')  return renderAdminSubscreen('Usuarios', renderAdminUsuarios());
  if (tab === 'locales')   return renderAdminSubscreen('Locales',  renderAdminLocales());
  if (tab === 'preguntas') return renderAdminPreguntas();
  return renderAdminMenu();
}

function renderAdminMenu() {
  let draftBanner = '';
  try {
    const raw = localStorage.getItem('audit_draft');
    if (raw) {
      const d = JSON.parse(raw);
      const isUnconfirmed = !!localStorage.getItem('audit_unconfirmed');
      if (Date.now() - (d.ts||0) < 259200000 && d.local?.nombre) {
        if (isUnconfirmed) {
          draftBanner = `
            <div style="background:#fff1f2;border:2px solid #e4001b;border-radius:12px;padding:16px;margin-bottom:16px;text-align:left">
              <div style="font-size:0.88rem;font-weight:700;color:#b80015;margin-bottom:4px">⚠ Auditoría enviada sin confirmar</div>
              <div style="font-size:0.83rem;color:#1a1a1a;margin-bottom:10px"><strong>${escHtml(d.local.nombre)}</strong> &mdash; ${escHtml(d.fecha||'')}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-danger" id="btn-draft-reenviar" style="flex:1;font-size:0.82rem;min-width:100px">Reenviar</button>
                <button class="btn btn-outline" id="btn-draft-export" style="flex:1;font-size:0.82rem;min-width:100px">Exportar</button>
                <button class="btn" id="btn-confirmar-igualmente" style="flex:1;font-size:0.82rem;min-width:80px;border:1px solid #d1d5db;color:#6b7280">Llegó igual</button>
              </div>
            </div>`;
        } else {
          draftBanner = `
            <div style="background:#fffbeb;border:2px solid #f97316;border-radius:12px;padding:16px;margin-bottom:16px;text-align:left">
              <div style="font-size:0.88rem;font-weight:700;color:#92400e;margin-bottom:4px">Auditoría incompleta guardada</div>
              <div style="font-size:0.83rem;color:#1a1a1a;margin-bottom:10px"><strong>${escHtml(d.local.nombre)}</strong> &mdash; ${escHtml(d.fecha||'')}</div>
              <div style="display:flex;gap:8px">
                <button class="btn btn-primary" id="btn-draft-continue" style="flex:1;font-size:0.83rem">Continuar</button>
                <button class="btn btn-outline" id="btn-draft-export" style="flex:1;font-size:0.83rem">Exportar</button>
                <button class="btn btn-ghost" id="btn-draft-discard" style="flex:1;font-size:0.83rem;border:1px solid #d1d5db">Descartar</button>
              </div>
            </div>`;
        }
      }
    }
  } catch(e) {}
  const u = state.user;
  return `
    <div class="screen-welcome" style="padding-top:40px">
      <img src="logo.png" alt="Sushi POP" class="welcome-logo" onerror="this.style.display='none'">
      <h1 class="welcome-title" style="margin-bottom:4px">Sistema de Auditorías</h1>
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:20px">
        <span style="font-size:0.75rem;background:#7c3aed;color:#fff;padding:2px 8px;border-radius:999px;font-weight:600">Admin</span>
        <span style="font-size:0.88rem;color:#94a3b8">${escHtml(u?.nombre||'')}</span>
        <button id="btn-logout" title="Cerrar sesión" style="background:none;border:none;cursor:pointer;padding:2px 4px;color:#94a3b8;font-size:0.78rem;text-decoration:underline">Salir</button>
      </div>
      ${draftBanner}
      <div style="width:100%;max-width:340px;display:flex;flex-direction:column;gap:10px;margin-bottom:20px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <button id="btn-admin-go-usuarios" style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px 12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">
            <span style="font-size:1.6rem">👥</span>
            <span style="font-size:0.82rem;font-weight:600;color:#1a1a1a">Usuarios</span>
          </button>
          <button id="btn-admin-go-locales" style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px 12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">
            <span style="font-size:1.6rem">📍</span>
            <span style="font-size:0.82rem;font-weight:600;color:#1a1a1a">Locales</span>
          </button>
          <button id="btn-admin-go-calendario" style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px 12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">
            <span style="font-size:1.6rem">📅</span>
            <span style="font-size:0.82rem;font-weight:600;color:#1a1a1a">Calendario</span>
          </button>
          <button id="btn-admin-go-preguntas" style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px 12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">
            <span style="font-size:1.6rem">📋</span>
            <span style="font-size:0.82rem;font-weight:600;color:#1a1a1a">Auditoría</span>
          </button>
          <button id="btn-admin-go-gastos" style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px 12px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">
            <span style="font-size:1.6rem">💰</span>
            <span style="font-size:0.82rem;font-weight:600;color:#1a1a1a">Viáticos</span>
          </button>
        </div>
        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px">
          <div style="font-size:0.75rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:10px">Mantenimiento</div>
          <button id="btn-admin-recalcular" style="width:100%;background:#fff;color:#1a1a1a;border:1px solid #d1d5db;border-radius:8px;padding:12px;font-size:0.88rem;font-weight:600;cursor:pointer;touch-action:manipulation">↻ Recalcular puntajes de todas las auditorías</button>
          <div style="font-size:0.72rem;color:#9ca3af;margin-top:8px;line-height:1.4">Reprocesa Puntaje, Nivel y Reprobado de todas las auditorías del historial. Usalo después de cambiar el umbral de críticos. Puede tardar un rato.</div>
        </div>
      </div>
    </div>`;
}

// ============================================================
// PANTALLA: ABM PREGUNTAS
// ============================================================
function renderAdminPreguntas() {
  const pb = 'padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))';
  const editing  = state.adminEditingPregunta;
  const loading  = state.adminPreguntasLoading;
  const err      = state.adminPreguntasError || '';
  const saving   = state.adminPreguntasSaving;
  const msg      = state.adminPreguntasMsg || '';
  const preguntas = state.adminPreguntas || [];
  const search   = (state.adminPreguntasSearch || '').toLowerCase();
  const filMarca = state.adminPreguntasMarca || '';
  const filCat   = state.adminPreguntasCat   || '';

  const header = '<div style="background:#7c3aed;color:#fff;padding:16px;display:flex;align-items:center;gap:10px">'
    + '<button id="btn-preguntas-back" style="background:none;border:none;color:#fff;font-size:1.3rem;cursor:pointer;padding:0 6px 0 0">‹</button>'
    + '<div style="font-size:1.05rem;font-weight:700;flex:1">Preguntas de Auditoría</div>'
    + '<button id="btn-pregunta-nueva" style="background:rgba(255,255,255,0.2);border:none;color:#fff;border-radius:8px;padding:6px 12px;font-size:0.82rem;font-weight:600;cursor:pointer">+ Nueva</button>'
    + '</div>';

  if (loading) return '<div style="display:flex;flex-direction:column;min-height:100vh;' + pb + '">' + header
    + '<div style="flex:1;display:flex;align-items:center;justify-content:center"><div style="text-align:center;color:#6b7280"><div style="font-size:2rem;margin-bottom:8px">⏳</div><div>Cargando preguntas…</div></div></div></div>';

  // ── FORMULARIO EDICIÓN/CREACIÓN ──
  if (editing !== null) {
    const isNew  = !editing.rowIndex;
    const p      = editing;
    const tipo   = p.tipoRespuesta || 'radio';

    // Opciones custom si tipo empieza con 'radio:'
    const colonIdx = tipo.indexOf(':');
    const tipoBase = colonIdx > -1 ? 'radio_custom' : tipo;
    const opcionesCustom = colonIdx > -1 ? tipo.slice(colonIdx + 1) : '';

    // Rangos para tipo numero
    let cumpleRangos  = p.cumpleRangos  || null;
    let parcialRangos = p.parcialRangos || null;
    let allowNA = false;
    if (!cumpleRangos || !parcialRangos) {
      const regla = p.validacion ? parseValidacion(p.validacion) : null;
      if (regla && regla.tipo === 'numero') {
        allowNA = regla.allowNA || false;
        cumpleRangos  = regla.cumples.length  ? regla.cumples.map(function(c)  { return { min: c.min  !== null ? String(c.min)  : '', max: c.max  !== null ? String(c.max)  : '' }; }) : [{ min:'', max:'' }];
        parcialRangos = regla.parciales.length ? regla.parciales.map(function(c) { return { min: String(c.min), max: String(c.max) }; }) : [{ min:'', max:'' }];
      } else {
        cumpleRangos  = [{ min:'', max:'' }];
        parcialRangos = [{ min:'', max:'' }];
      }
    } else if (p.validacion) {
      const regla = parseValidacion(p.validacion);
      if (regla && regla.tipo === 'numero') allowNA = regla.allowNA || false;
    }

    function inp(id, label, value, placeholder) {
      return '<div style="margin-bottom:12px"><label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">' + label + '</label>'
        + '<input id="' + id + '" value="' + escHtml(value || '') + '" placeholder="' + escHtml(placeholder || '') + '" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:9px 10px;font-size:0.88rem;color:#1a1a1a;background:#fff;box-sizing:border-box"></div>';
    }
    function sel(id, label, value, opts) {
      return '<div style="margin-bottom:12px"><label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">' + label + '</label>'
        + '<select id="' + id + '" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:9px 10px;font-size:0.88rem;color:#1a1a1a;background:#fff">'
        + opts.map(function(o) { return '<option value="' + escHtml(o.v) + '"' + (value === o.v ? ' selected' : '') + '>' + escHtml(o.l) + '</option>'; }).join('')
        + '</select></div>';
    }

    // Categorías únicas de las preguntas existentes
    const cats = Array.from(new Set(preguntas.map(function(p) { return p.categoria; }))).sort();

    const inputStyle = 'width:100%;border:1px solid #e5e7eb;border-radius:6px;padding:7px;font-size:0.85rem;box-sizing:border-box;margin-top:2px';
    const btnDelStyle = 'border:none;background:none;color:#ef4444;font-size:1rem;cursor:pointer;padding:0 4px;line-height:1;flex-shrink:0;margin-top:18px';
    const btnAddStyle = 'border:none;background:none;color:#2563eb;font-size:0.75rem;font-weight:600;cursor:pointer;padding:2px 6px';
    function rangoRow(prefix, idx, r, canDel) {
      return '<div style="display:flex;align-items:flex-start;gap:6px;margin-bottom:6px">'
        + '<div style="flex:1"><label style="font-size:0.7rem;font-weight:600;color:#6b7280">Mín</label>'
        + '<input id="' + prefix + '-min-' + idx + '" type="number" step="0.1" value="' + escHtml(String(r.min)) + '" placeholder="ej: 0" style="' + inputStyle + '"></div>'
        + '<div style="flex:1"><label style="font-size:0.7rem;font-weight:600;color:#6b7280">Máx</label>'
        + '<input id="' + prefix + '-max-' + idx + '" type="number" step="0.1" value="' + escHtml(String(r.max)) + '" placeholder="ej: 10" style="' + inputStyle + '"></div>'
        + (canDel ? '<button type="button" data-del-' + prefix + '="' + idx + '" style="' + btnDelStyle + '">×</button>' : '<div style="width:26px"></div>')
        + '</div>';
    }
    const rangosHtml = (tipoBase === 'numero')
      ? '<div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;padding:12px;margin-bottom:12px">'
        + '<div style="font-size:0.78rem;font-weight:700;color:#374151;margin-bottom:10px">Rangos de cumplimiento</div>'
        + '<div style="margin-bottom:10px">'
        + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">'
        + '<span style="font-size:0.72rem;font-weight:700;color:#16a34a">✓ Cumple</span>'
        + '<button type="button" id="btn-cumple-add" style="' + btnAddStyle + '">+ Agregar rango</button>'
        + '</div>'
        + cumpleRangos.map(function(r, i) { return rangoRow('pf-cumple', i, r, cumpleRangos.length > 1); }).join('')
        + '</div>'
        + '<div style="margin-bottom:10px">'
        + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">'
        + '<span style="font-size:0.72rem;font-weight:700;color:#d97706">~ Cumple parcialmente</span>'
        + '<button type="button" id="btn-parcial-add" style="' + btnAddStyle + '">+ Agregar rango</button>'
        + '</div>'
        + parcialRangos.map(function(r, i) { return rangoRow('pf-parcial', i, r, parcialRangos.length > 1); }).join('')
        + '</div>'
        + '<label style="display:flex;align-items:center;gap:6px;font-size:0.8rem;color:#6b7280"><input type="checkbox" id="pf-allow-na"' + (allowNA ? ' checked' : '') + '> Permite "No aplica"</label>'
        + '</div>'
      : '';

    const opcionesHtml = (tipoBase === 'radio_custom')
      ? '<div style="margin-bottom:12px"><label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Opciones (separadas por /)</label>'
        + '<input id="pf-opciones" value="' + escHtml(opcionesCustom) + '" placeholder="Ej: Cumple/No Cumple" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:9px 10px;font-size:0.88rem;color:#1a1a1a;background:#fff;box-sizing:border-box"></div>'
      : '';

    return '<div style="display:flex;flex-direction:column;min-height:100vh;' + pb + '">' + header
      + '<div style="flex:1;overflow-y:auto;padding:16px">'
      + '<h3 style="font-size:0.95rem;font-weight:700;color:#1a1a1a;margin:0 0 16px">' + (isNew ? 'Nueva pregunta' : 'Editar pregunta') + '</h3>'
      + (err ? '<div style="background:#fff1f2;border:1px solid #fca5a5;border-radius:8px;padding:10px;margin-bottom:12px;font-size:0.85rem;color:#e4001b">' + escHtml(err) + '</div>' : '')
      + (msg ? '<div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:10px;margin-bottom:12px;font-size:0.85rem;color:#16a34a">' + escHtml(msg) + '</div>' : '')
      + sel('pf-marca', 'Marca *', p.marca, [{v:'Multimarca',l:'Multimarca'},{v:'Causa',l:'Causa'}])
      + (function() {
          // Mapa subcategorías por categoría
          const subcatMap = {};
          preguntas.forEach(function(px) {
            if (!subcatMap[px.categoria]) subcatMap[px.categoria] = new Set();
            if (px.subcategoria) subcatMap[px.categoria].add(px.subcategoria);
          });
          window.__subcatMap = Object.fromEntries(Object.entries(subcatMap).map(function(e) { return [e[0], Array.from(e[1]).sort()]; }));
          const allSubcats = Array.from(new Set(Object.values(window.__subcatMap).flat())).sort();
          const subcatsForCat = p.categoria ? (window.__subcatMap[p.categoria] || []) : allSubcats;
          return '<div style="margin-bottom:12px"><label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Categoría *</label>'
            + '<input id="pf-categoria" list="pf-cats-list" value="' + escHtml(p.categoria || '') + '" placeholder="Ej: BPM" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:9px 10px;font-size:0.88rem;color:#1a1a1a;background:#fff;box-sizing:border-box" autocomplete="off">'
            + '<datalist id="pf-cats-list">' + cats.map(function(c) { return '<option value="' + escHtml(c) + '">'; }).join('') + '</datalist>'
            + '<div style="font-size:0.7rem;color:#9ca3af;margin-top:3px">Elegí una existente o escribí una nueva</div></div>'
            + '<div style="margin-bottom:12px"><label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Subcategoría</label>'
            + '<input id="pf-subcategoria" list="pf-subcats-list" value="' + escHtml(p.subcategoria || '') + '" placeholder="Ej: Limpieza" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:9px 10px;font-size:0.88rem;color:#1a1a1a;background:#fff;box-sizing:border-box" autocomplete="off">'
            + '<datalist id="pf-subcats-list">' + subcatsForCat.map(function(s) { return '<option value="' + escHtml(s) + '">'; }).join('') + '</datalist>'
            + '<div style="font-size:0.7rem;color:#9ca3af;margin-top:3px">Elegí una existente o escribí una nueva</div></div>';
        }())
      + inp('pf-control', 'Control *', p.control, 'Nombre del punto de control')
      + sel('pf-importancia', 'Importancia *', p.importancia || 'Media', [{v:'Crítico',l:'Crítico'},{v:'Alta',l:'Alta'},{v:'Media',l:'Media'},{v:'Baja',l:'Baja'}])
      + inp('pf-explicacion', 'Explicación corta', p.explicacion, 'Breve descripción visible durante la auditoría')
      + sel('pf-tipo', 'Tipo de respuesta *', tipoBase, [
          {v:'radio',       l:'Cumple / Parcial / No Cumple / No aplica (estándar)'},
          {v:'radio_custom',l:'Radio con opciones personalizadas'},
          {v:'numero',      l:'Número / Temperatura'},
          {v:'fecha',       l:'Fecha de vencimiento'},
          {v:'texto',       l:'Texto libre'},
        ])
      + opcionesHtml
      + rangosHtml
      + '<div style="margin-bottom:12px"><label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Explicación detallada (botón ?)</label>'
      + '<textarea id="pf-expl-det" rows="3" placeholder="Descripción detallada de lo que se audita (visible al tocar ?)" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:9px 10px;font-size:0.88rem;color:#1a1a1a;background:#fff;box-sizing:border-box;resize:vertical">' + escHtml(p.explicacionDetallada || '') + '</textarea></div>'
      + sel('pf-imagen', 'Foto', p.imagen || '', [{v:'',l:'No requerida'},{v:'si',l:'Recomendada'},{v:'obligatorio',l:'Obligatoria'}])
      + '<div style="display:flex;gap:10px;margin-top:4px">'
      + '<button id="btn-pf-cancelar" style="flex:1;border:1px solid #e5e7eb;border-radius:8px;padding:12px;font-size:0.9rem;font-weight:600;cursor:pointer;background:#fff;color:#6b7280">Cancelar</button>'
      + '<button id="btn-pf-guardar" style="flex:2;border:none;border-radius:8px;padding:12px;font-size:0.9rem;font-weight:700;cursor:pointer;background:#7c3aed;color:#fff">' + (saving ? 'Guardando…' : (isNew ? 'Agregar pregunta' : 'Guardar cambios')) + '</button>'
      + '</div>'
      + (!isNew ? '<button id="btn-pf-borrar" style="width:100%;margin-top:10px;border:1px solid #fca5a5;border-radius:8px;padding:10px;font-size:0.85rem;font-weight:600;cursor:pointer;background:#fff1f2;color:#e4001b">Borrar esta pregunta</button>' : '')
      + '</div></div>';
  }

  // ── LISTA ──
  const cfg = state.adminConfig;
  const umbral = cfg ? cfg.umbral_criticos_pct : '';
  const cfgHtml = `
    <div style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;margin:12px 16px 4px">
      <div style="font-size:0.85rem;font-weight:700;color:#1a1a1a;margin-bottom:10px">Configuración de auditoría</div>
      <div style="font-size:0.82rem;color:#374151;margin-bottom:6px">
        Umbral de críticos reprobados para nota de oro
        <span style="font-size:0.72rem;color:#9ca3af;display:block;margin-top:2px">Si el % de puntos críticos con "No cumple" supera este valor, la auditoría queda reprobada.</span>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <input id="inp-config-umbral" type="text" inputmode="decimal" value="${escHtml(String(umbral))}" placeholder="10" style="width:70px;border:1px solid #d1d5db;border-radius:8px;padding:8px 10px;font-size:0.9rem;text-align:center">
        <span style="font-size:0.9rem;color:#374151">%</span>
        <button id="btn-config-umbral-save" style="background:#1a1a1a;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-size:0.83rem;cursor:pointer;font-weight:600">Guardar</button>
        ${state.adminConfigLoading ? `<span style="font-size:0.78rem;color:#9ca3af">Guardando...</span>` : ''}
      </div>
    </div>`;

  const cats = Array.from(new Set(preguntas.map(function(p) { return p.categoria; }))).sort();
  const filtered = preguntas.filter(function(p) {
    if (filMarca && p.marca !== filMarca) return false;
    if (filCat   && p.categoria !== filCat) return false;
    if (search && !(p.control.toLowerCase().includes(search) || p.categoria.toLowerCase().includes(search) || p.subcategoria.toLowerCase().includes(search))) return false;
    return true;
  });

  const filtersHtml = '<div style="padding:10px 16px;display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid #f3f4f6">'
    + '<select id="pf-fil-marca" style="border:1px solid #e5e7eb;border-radius:20px;padding:5px 10px;font-size:0.75rem;color:#374151;background:#fff">'
    + '<option value="">Todas las marcas</option>'
    + ['Multimarca','Causa'].map(function(m) { return '<option value="' + m + '"' + (filMarca===m?' selected':'') + '>' + m + '</option>'; }).join('')
    + '</select>'
    + '<select id="pf-fil-cat" style="border:1px solid #e5e7eb;border-radius:20px;padding:5px 10px;font-size:0.75rem;color:#374151;background:#fff">'
    + '<option value="">Todas las categorías</option>'
    + cats.map(function(c) { return '<option value="' + escHtml(c) + '"' + (filCat===c?' selected':'') + '>' + escHtml(c) + '</option>'; }).join('')
    + '</select>'
    + '</div>'
    + '<div style="padding:10px 16px;border-bottom:1px solid #f3f4f6">'
    + '<input id="pf-search" value="' + escHtml(state.adminPreguntasSearch || '') + '" placeholder="Buscar por control, categoría…" style="width:100%;border:1px solid #e5e7eb;border-radius:8px;padding:9px 10px;font-size:0.88rem;box-sizing:border-box">'
    + '</div>';

  const listHtml = filtered.length === 0
    ? '<div style="text-align:center;color:#9ca3af;padding:40px 16px">' + (preguntas.length === 0 ? 'No hay preguntas cargadas.' : 'Sin resultados para el filtro.') + '</div>'
    : filtered.map(function(p, idx) {
        const tipoBadgeColor = p.tipoRespuesta === 'numero' ? '#0284c7' : p.tipoRespuesta === 'fecha' ? '#7c3aed' : '#374151';
        const tipoBadgeBg   = p.tipoRespuesta === 'numero' ? '#e0f2fe' : p.tipoRespuesta === 'fecha' ? '#ede9fe' : '#f1f5f9';
        return '<div data-pregunta-row="' + p.rowIndex + '" style="padding:12px 16px;border-bottom:1px solid #f3f4f6;cursor:pointer;display:flex;align-items:flex-start;gap:10px;background:' + (idx % 2 === 0 ? '#fff' : '#f9fafb') + '">'
          + '<div style="flex:1;min-width:0">'
          + '<div style="font-size:0.88rem;font-weight:600;color:#1a1a1a;margin-bottom:3px">' + escHtml(p.control) + '</div>'
          + '<div style="font-size:0.75rem;color:#6b7280">' + escHtml(p.categoria) + (p.subcategoria ? ' › ' + escHtml(p.subcategoria) : '') + '</div>'
          + '</div>'
          + '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0">'
          + '<span style="font-size:0.65rem;font-weight:700;padding:2px 7px;border-radius:10px;background:' + tipoBadgeBg + ';color:' + tipoBadgeColor + '">' + escHtml(p.tipoRespuesta || 'radio') + '</span>'
          + '<span style="font-size:0.65rem;color:#9ca3af">' + escHtml(p.marca) + '</span>'
          + '</div>'
          + '</div>';
      }).join('');

  const countLabel = '<div style="padding:8px 16px;font-size:0.75rem;color:#9ca3af">' + filtered.length + ' de ' + preguntas.length + ' preguntas</div>';

  return '<div style="display:flex;flex-direction:column;min-height:100vh;' + pb + '">' + header
    + (err ? '<div style="background:#fff1f2;border-bottom:1px solid #fca5a5;padding:10px 16px;font-size:0.85rem;color:#e4001b">' + escHtml(err) + '</div>' : '')
    + (msg ? '<div style="background:#f0fdf4;border-bottom:1px solid #86efac;padding:10px 16px;font-size:0.85rem;color:#16a34a">' + escHtml(msg) + '</div>' : '')
    + cfgHtml
    + filtersHtml
    + countLabel
    + '<div style="flex:1;overflow-y:auto">' + listHtml + '</div>'
    + '</div>';
}

function renderAdminSubscreen(title, content) {
  return `
    <div class="main" style="padding-top:16px">
      ${content}
      <div style="height:24px"></div>
    </div>`;
}

// ============================================================
// PANTALLA: DASHBOARD
// ============================================================
function renderDashboard() {
  const loading = state.dashboardLoading;
  const err     = state.dashboardError || '';
  const data    = state.dashboard;
  const pb      = `padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))`;

  const isRanking = state.dashboardView === 'ranking';
  const dbTipo    = state.dashboardTipo || '';

  const header = `<div style="background:#e4001b;color:#fff;padding:16px 16px 14px;display:flex;justify-content:space-between;align-items:center">
    <div style="font-size:1.1rem;font-weight:700">📊 Dashboard</div>
    <button id="btn-dashboard-refresh" style="background:rgba(255,255,255,0.2);border:none;color:#fff;border-radius:6px;padding:4px 10px;font-size:0.75rem;cursor:pointer">↻</button>
  </div>
  <div style="background:#fff;padding:8px 14px;display:flex;gap:6px;border-bottom:1px solid #f3f4f6;flex-wrap:wrap">
    ${['Oficial','Interna'].map(function(t) {
      const active = !isRanking && dbTipo === t;
      return `<button onclick="window.__dbTipo('${t}')" style="border:none;border-radius:20px;padding:5px 13px;font-size:0.72rem;font-weight:700;cursor:pointer;transition:all .15s;${active ? 'background:#e4001b;color:#fff' : 'background:#f3f4f6;color:#6b7280'}">${t}</button>`;
    }).join('')}
  </div>`;

  if (loading) return `<div style="display:flex;flex-direction:column;min-height:100vh;${pb}">${header}
    <div style="flex:1;display:flex;align-items:center;justify-content:center">
      <div style="text-align:center;color:#6b7280"><div style="font-size:2rem;margin-bottom:8px">⏳</div><div>Cargando dashboard…</div></div>
    </div></div>`;

  if (err) return `<div style="display:flex;flex-direction:column;min-height:100vh;${pb}">${header}
    <div style="flex:1;display:flex;align-items:center;justify-content:center;padding:24px">
      <div style="text-align:center;color:#6b7280">
        <div style="font-size:2rem;margin-bottom:8px">⚠️</div>
        <div style="margin-bottom:16px">${escHtml(err)}</div>
        <button id="btn-dashboard-retry" style="background:#e4001b;color:#fff;border:none;border-radius:8px;padding:10px 24px;font-size:0.95rem;cursor:pointer">Reintentar</button>
      </div>
    </div></div>`;

  if (!data) return `<div style="display:flex;flex-direction:column;min-height:100vh;${pb}">${header}
    <div style="flex:1;display:flex;align-items:center;justify-content:center">
      <div style="text-align:center;color:#6b7280"><div style="font-size:2rem;margin-bottom:8px">📊</div><div>Sin datos</div></div>
    </div></div>`;

  const localesList  = data.locales || [];
  const porLocal     = data.porLocal || {};
  const globalData   = data.global   || {};

  let selLocal = state.dashboardLocal || '';

  function validPct(p) { return p !== null && p !== undefined && !isNaN(p); }
  function pctColor(p) {
    if (!validPct(p)) return '#6b7280';
    if (p >= 85) return '#16a34a';
    if (p >= 70) return '#2563eb';
    if (p >= 55) return '#d97706';
    return '#e4001b';
  }
  function pctBg(p) {
    if (!validPct(p)) return '#f3f4f6';
    if (p >= 85) return '#dcfce7';
    if (p >= 70) return '#dbeafe';
    if (p >= 55) return '#fef3c7';
    return '#fee2e2';
  }
  function pctBadge(p, label) {
    if (!validPct(p)) return `<span style="color:#9ca3af">–</span>`;
    return `<span style="font-size:${label?'0.75':'1rem'};font-weight:800;color:${pctColor(p)}">${p}%${label?' '+label:''}</span>`;
  }
  function vsGlobal(localPct, globalPct) {
    if (!validPct(localPct) || !validPct(globalPct)) return '';
    const diff = localPct - globalPct;
    const sign = diff >= 0 ? '+' : '';
    const col  = diff >= 0 ? '#16a34a' : '#e4001b';
    return `<span style="font-size:0.7rem;color:${col};font-weight:700">${sign}${diff}% vs. promedio general</span>`;
  }

  // '' = Todos, cualquier otro valor = local específico
  const isTodos = !selLocal || !porLocal[selLocal];

  // Si hay un solo local, nunca mostramos "Todos" — directo al único local
  const mostrarTodos = localesList.length > 1;
  if (!mostrarTodos && !selLocal) selLocal = localesList[0] || '';

  const selectStyle = `width:100%;padding:10px 12px;border:1px solid #e5e7eb;border-radius:8px;font-size:0.9rem;background:#fff;color:#111827;appearance:none;-webkit-appearance:none;background-image:url('data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22 fill=%22%236b7280%22><path fill-rule=%22evenodd%22 d=%22M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z%22/></svg>');background-repeat:no-repeat;background-position:right 10px center;background-size:16px;padding-right:32px`;

  const selectorHtml = localesList.length > 0 ? `
    <div style="padding:12px 14px 0">
      <select id="db-local-select" style="${selectStyle}" onchange="state.dashboardLocal=this.value;render();">
        ${mostrarTodos ? `<option value=""${isTodos?' selected':''}>Todos los locales</option>` : ''}
        ${localesList.map(l => `<option value="${escHtml(l)}"${l===selLocal&&!isTodos?' selected':''}>${escHtml(l)}</option>`).join('')}
      </select>
    </div>` : '';

  if (!localesList.length) {
    return `<div style="display:flex;flex-direction:column;min-height:100vh;background:#f9fafb;${pb}">${header}
      <div style="flex:1;display:flex;align-items:center;justify-content:center">
        <div style="text-align:center;color:#9ca3af;padding:40px 0"><div style="font-size:2rem;margin-bottom:8px">📊</div><div>Sin auditorías registradas</div></div>
      </div></div>`;
  }

  const gd = globalData;
  const ld = isTodos ? null : porLocal[selLocal];

  // ── helpers visuales ──
  function tendenciaIcon(t, diff) {
    if (t === 'sube') return `<span style="color:#16a34a;font-weight:700">▲ ${diff !== null ? '+'+diff+'%' : ''}</span>`;
    if (t === 'baja') return `<span style="color:#e4001b;font-weight:700">▼ ${diff !== null ? diff+'%' : ''}</span>`;
    if (t === 'estable') return `<span style="color:#6b7280">→ Estable</span>`;
    return `<span style="color:#9ca3af">Sin datos</span>`;
  }
  function diasBadge(dias) {
    if (dias === null || dias === undefined) return '–';
    if (dias > 45) return `<span style="color:#e4001b;font-weight:700">⚠️ ${dias} días</span>`;
    if (dias > 25) return `<span style="color:#d97706;font-weight:700">${dias} días</span>`;
    return `<span style="color:#16a34a;font-weight:700">${dias} días</span>`;
  }
  function reincBadge(r) {
    if (r === null || r === undefined) return '–';
    const col = r > 50 ? '#e4001b' : r > 25 ? '#d97706' : '#16a34a';
    return `<span style="color:${col};font-weight:700">${r}%</span>`;
  }

  // ── Vista RANKING ──
  if (isRanking) {
    const rankingData = data.ranking || {};
    const period      = state.dashboardRankingPeriod || 'mesActual';
    const items       = rankingData[period] || [];
    const periodLabels = { mesActual: 'Mes actual', mesAnterior: 'Mes anterior', ult3Meses: 'Últ. 3 meses' };
    const myLocales   = new Set(localesList);

    const periodBtns = ['mesActual', 'mesAnterior', 'ult3Meses'].map(function(p) {
      const active = period === p;
      return `<button onclick="state.dashboardRankingPeriod='${p}';render();" style="flex:1;border:none;border-radius:8px;padding:8px 4px;font-size:0.72rem;font-weight:700;cursor:pointer;${active ? 'background:#e4001b;color:#fff' : 'background:#f3f4f6;color:#6b7280'}">${periodLabels[p]}</button>`;
    }).join('');

    const rankHtml = items.length === 0
      ? `<div style="text-align:center;color:#9ca3af;padding:40px 0">Sin auditorías en este período</div>`
      : items.map(function(item, idx) {
          const pos   = idx + 1;
          const mine  = myLocales.has(item.local);
          const medal = pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : `<span style="font-size:0.8rem;font-weight:700;color:#9ca3af;min-width:20px;text-align:center">${pos}</span>`;
          const p     = item.promedio;
          const barColor = p >= 85 ? '#16a34a' : p >= 70 ? '#2563eb' : p >= 55 ? '#d97706' : '#e4001b';
          const barW  = p;
          return `<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #f3f4f6;${mine ? 'background:#fffbeb;margin:0 -14px;padding:10px 14px;' : ''}">
            <div style="width:28px;text-align:center;flex-shrink:0">${medal}</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:0.82rem;font-weight:${mine?'800':'600'};color:${mine?'#b45309':'#374151'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(item.local)}${mine?' ★':''}</div>
              <div style="margin-top:3px;height:4px;background:#e5e7eb;border-radius:2px">
                <div style="height:4px;width:${barW}%;background:${barColor};border-radius:2px"></div>
              </div>
            </div>
            <div style="text-align:right;flex-shrink:0">
              <div style="font-size:1.1rem;font-weight:800;color:${barColor}">${p}%</div>
              <div style="font-size:0.6rem;color:#9ca3af">${item.auditCount} audit.</div>
            </div>
          </div>`;
        }).join('');

    return `<div style="display:flex;flex-direction:column;min-height:100vh;background:#f9fafb;${pb}">${header}
      <div style="padding:12px 14px 0">
        <div style="display:flex;gap:6px;margin-bottom:12px">${periodBtns}</div>
        <div style="background:#fff;border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,0.07);padding:14px">
          <div style="font-size:0.7rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px">Ranking de locales</div>
          <div style="font-size:0.65rem;color:#9ca3af;margin-bottom:10px">${items.length} locales · ${escHtml(periodLabels[period])}${dbTipo ? ' · '+escHtml(dbTipo) : ''}</div>
          ${rankHtml}
        </div>
      </div>
    </div>`;
  }

  // ── Vista TODOS ──
  if (isTodos) {
    const totalLocales = gd.totalLocales || localesList.length;

    function renderControlesGlobal(items) {
      if (!items || !items.length) return '<div style="color:#9ca3af;font-size:0.8rem;text-align:center;padding:16px 0">Sin datos</div>';
      const maxLC = items[0].localCount;
      return items.slice(0, 10).map(function(d) {
        const barW = Math.round(d.localCount / maxLC * 100);
        const pctLocales = Math.round(d.localCount / totalLocales * 100);
        return `<div style="margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:3px;gap:6px">
            <div style="font-size:0.72rem;color:#374151;flex:1">
              <span style="color:#9ca3af;font-size:0.62rem">${escHtml(d.categoria)}</span><br>
              <span style="font-weight:600">${escHtml(d.control)}</span>
            </div>
            <div style="text-align:right;flex-shrink:0">
              <div style="font-size:1rem;font-weight:800;color:#e4001b">${d.localCount}/${totalLocales}</div>
              <div style="font-size:0.62rem;color:#9ca3af">locales</div>
            </div>
          </div>
          <div style="height:5px;background:#fecaca;border-radius:3px">
            <div style="height:5px;width:${barW}%;background:#e4001b;border-radius:3px"></div>
          </div>
        </div>`;
      }).join('');
    }

    function renderCategoriasGlobal(items) {
      if (!items || !items.length) return '<div style="color:#9ca3af;font-size:0.8rem;text-align:center;padding:16px 0">Sin datos</div>';
      return items.map(function(c) {
        const p = c.pct !== null ? c.pct : 0;
        const barColor = p >= 85 ? '#16a34a' : p >= 70 ? '#2563eb' : p >= 55 ? '#d97706' : '#e4001b';
        const belowStr = c.localsBelowTarget > 0
          ? `<span style="font-size:0.62rem;color:#e4001b;font-weight:600">${c.localsBelowTarget} local${c.localsBelowTarget!==1?'es':''} con dificultad</span>`
          : `<span style="font-size:0.62rem;color:#16a34a;font-weight:600">Todos OK</span>`;
        return `<div style="margin-bottom:8px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px">
            <span style="font-size:0.72rem;color:#374151;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55%">${escHtml(c.categoria)}</span>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
              ${belowStr}
              <span style="font-size:0.8rem;font-weight:800;color:${barColor}">${p}%</span>
            </div>
          </div>
          <div style="height:5px;background:#e5e7eb;border-radius:3px">
            <div style="height:5px;width:${p}%;background:${barColor};border-radius:3px"></div>
          </div>
        </div>`;
      }).join('');
    }

    const todosHtml = `
      <div style="background:#fff;border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,0.07);margin-bottom:12px;padding:14px">
        <div style="font-size:0.7rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px">Promedio general</div>
        <div style="font-size:2.4rem;font-weight:900;color:${pctColor(gd.promedio)};line-height:1">${validPct(gd.promedio) ? gd.promedio+'%' : '–'}</div>
        <div style="font-size:0.72rem;color:#9ca3af;margin-top:4px">${totalLocales} local${totalLocales!==1?'es':''} evaluados</div>
      </div>
      <div style="background:#fff;border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,0.07);margin-bottom:12px;padding:14px">
        <div style="font-size:0.7rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:10px">Puntos que más fallan — por local</div>
        <div style="font-size:0.68rem;color:#9ca3af;margin-bottom:10px">Cuántos locales incumplieron este punto en su última auditoría</div>
        ${renderControlesGlobal(gd.rankingControles)}
      </div>
      <div style="background:#fff;border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,0.07);margin-bottom:12px;padding:14px">
        <div style="font-size:0.7rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:10px">Categorías con más dificultad</div>
        <div style="font-size:0.68rem;color:#9ca3af;margin-bottom:10px">Promedio de cumplimiento de todos los locales. Locales con dificultad = por debajo del 80%</div>
        ${renderCategoriasGlobal(gd.rankingCategorias)}
      </div>`;

    return `<div style="display:flex;flex-direction:column;min-height:100vh;background:#f9fafb;${pb}">${header}
      ${selectorHtml}
      <div style="padding:12px 14px 0">${todosHtml}</div>
    </div>`;
  }

  // ── Vista local individual ──

  // Indicadores
  const sectionIndicadores = `
    <div style="background:#fff;border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,0.07);margin-bottom:12px;padding:14px">
      <div style="font-size:0.7rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:10px">Indicadores</div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center">
        <div style="background:#f9fafb;border-radius:8px;padding:10px 6px">
          <div style="font-size:0.6rem;color:#9ca3af;text-transform:uppercase;font-weight:600;margin-bottom:4px">Tendencia</div>
          <div style="font-size:0.85rem">${tendenciaIcon(ld.tendencia, ld.tendenciaDiff)}</div>
        </div>
        <div style="background:#f9fafb;border-radius:8px;padding:10px 6px">
          <div style="font-size:0.6rem;color:#9ca3af;text-transform:uppercase;font-weight:600;margin-bottom:4px">Última audit.</div>
          <div style="font-size:0.82rem">${diasBadge(ld.diasSinAuditoria)}</div>
        </div>
        <div style="background:#f9fafb;border-radius:8px;padding:10px 6px">
          <div style="font-size:0.6rem;color:#9ca3af;text-transform:uppercase;font-weight:600;margin-bottom:4px">Reincidencia</div>
          <div style="font-size:0.82rem">${reincBadge(ld.reincidencia)}</div>
        </div>
      </div>
    </div>`;

  // A) Promedio últimas 3
  const sectionA = `
    <div style="background:#fff;border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,0.07);margin-bottom:12px;padding:14px">
      <div style="font-size:0.7rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px">Promedio últimas ${ld.auditsCount || 3} auditorías</div>
      <div style="display:flex;align-items:center;gap:16px">
        <div>
          <div style="font-size:2.4rem;font-weight:900;color:${pctColor(ld.promedio3)};line-height:1">${validPct(ld.promedio3) ? ld.promedio3+'%' : '–'}</div>
          <div style="margin-top:4px">${vsGlobal(ld.promedio3, gd.promedio)}</div>
        </div>
        ${validPct(gd.promedio) ? `<div style="border-left:1px solid #f3f4f6;padding-left:16px">
          <div style="font-size:0.65rem;color:#9ca3af;text-transform:uppercase;letter-spacing:.03em;margin-bottom:2px">Promedio general</div>
          <div style="font-size:1.4rem;font-weight:800;color:${pctColor(gd.promedio)}">${gd.promedio}%</div>
        </div>` : ''}
      </div>
    </div>`;

  // B) Últimas 3 auditorías individuales
  const audits = ld.ultimasAuditorias || [];
  const sectionB = audits.length ? `
    <div style="background:#fff;border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,0.07);margin-bottom:12px;padding:14px">
      <div style="font-size:0.7rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:10px">Últimas auditorías</div>
      ${audits.map(function(a, i) {
        const p = validPct(a.pct) ? Math.round(a.pct) : null;
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;${i < audits.length-1 ? 'border-bottom:1px solid #f3f4f6' : ''}">
          <div>
            <div style="font-size:0.82rem;font-weight:600;color:#374151">${escHtml(a.fecha)}</div>
            <div style="font-size:0.65rem;color:#9ca3af">${escHtml(a.auditor)}</div>
          </div>
          <div style="text-align:right">
            <div style="font-size:1.2rem;font-weight:800;color:${pctColor(p)}">${validPct(p) ? p+'%' : '–'}</div>
            ${a.reprobado ? `<div style="font-size:0.62rem;font-weight:700;color:#e4001b;background:#fee2e2;padding:1px 5px;border-radius:8px">Reprobado</div>` : (a.nivel ? `<div style="font-size:0.62rem;color:${pctColor(p)};background:${pctBg(p)};padding:1px 5px;border-radius:8px;font-weight:600">${escHtml(a.nivel)}</div>` : '')}
          </div>
        </div>`;
      }).join('')}
    </div>` : '';

  // C) Ranking controles — metric: "falló en X de N auditorías" + badge si también falla en otros locales
  function renderRankingControles(items, globalItems, auditsCount) {
    if (!items || !items.length) return '';
    const maxFA = items[0].failedAudits || 1;
    const gMap = {};
    (globalItems || []).forEach(function(g){ gMap[g.control] = g.localCount; });
    return `<div style="background:#fff;border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,0.07);margin-bottom:12px;padding:14px">
      <div style="font-size:0.7rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px">Puntos con más incumplimientos</div>
      <div style="font-size:0.68rem;color:#9ca3af;margin-bottom:10px">En cuántas de las últimas ${auditsCount} auditorías falló este punto</div>
      ${items.slice(0, 10).map(function(d) {
        const fa = d.failedAudits || 0;
        const barW = Math.round(fa / maxFA * 100);
        const gLC = gMap[d.control];
        const globalBadge = gLC > 1 ? `<span style="font-size:0.6rem;color:#9ca3af;font-weight:600;background:#f3f4f6;padding:1px 5px;border-radius:8px">también en ${gLC} locales</span>` : '';
        return `<div style="margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:3px;gap:6px">
            <div style="font-size:0.72rem;color:#374151;flex:1">
              <span style="color:#9ca3af;font-size:0.62rem">${escHtml(d.categoria)}</span><br>
              <span style="font-weight:600">${escHtml(d.control)}</span>
            </div>
            <div style="text-align:right;flex-shrink:0">
              <div style="font-size:0.9rem;font-weight:800;color:#e4001b">${fa} de ${auditsCount}</div>
              <div style="font-size:0.6rem;color:#9ca3af">auditorías</div>
              ${globalBadge}
            </div>
          </div>
          <div style="height:5px;background:#fecaca;border-radius:3px">
            <div style="height:5px;width:${barW}%;background:#e4001b;border-radius:3px"></div>
          </div>
        </div>`;
      }).join('')}
    </div>`;
  }

  // D) Ranking categorías — metric: % cumplimiento + diff vs global
  function renderRankingCategorias(items, globalItems) {
    if (!items || !items.length) return '';
    const gMap = {};
    (globalItems || []).forEach(function(g){ gMap[g.categoria] = g.pct; });
    return `<div style="background:#fff;border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,0.07);margin-bottom:12px;padding:14px">
      <div style="font-size:0.7rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px">Categorías con más dificultad</div>
      <div style="font-size:0.68rem;color:#9ca3af;margin-bottom:10px">% de cumplimiento promedio en las últimas auditorías. Las más bajas primero.</div>
      ${items.map(function(c) {
        const p = c.pct !== null ? c.pct : 0;
        const barColor = p >= 85 ? '#16a34a' : p >= 70 ? '#2563eb' : p >= 55 ? '#d97706' : '#e4001b';
        const gPct = gMap[c.categoria];
        const diff = (gPct !== undefined && c.pct !== null) ? c.pct - gPct : null;
        const diffStr = diff !== null
          ? `<span style="font-size:0.62rem;color:${diff >= 0 ? '#16a34a' : '#e4001b'};font-weight:700">${diff >= 0 ? '+' : ''}${diff}% vs. gral</span>`
          : '';
        return `<div style="margin-bottom:8px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px">
            <span style="font-size:0.72rem;color:#374151;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55%">${escHtml(c.categoria)}</span>
            <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
              ${diffStr}
              <span style="font-size:0.8rem;font-weight:800;color:${barColor}">${p}%</span>
            </div>
          </div>
          <div style="height:5px;background:#e5e7eb;border-radius:3px">
            <div style="height:5px;width:${p}%;background:${barColor};border-radius:3px"></div>
          </div>
        </div>`;
      }).join('')}
    </div>`;
  }

  const sectionC = renderRankingControles(ld.rankingControles, gd.rankingControles, ld.auditsCount || 3);
  const sectionD = renderRankingCategorias(ld.rankingCategorias, gd.rankingCategorias);

  return `<div style="display:flex;flex-direction:column;min-height:100vh;background:#f9fafb;${pb}">${header}
    ${selectorHtml}
    <div style="padding:12px 14px 0">
      ${sectionIndicadores}
      ${sectionA}
      ${sectionB}
      ${sectionC}
      ${sectionD}
    </div>
  </div>`;
}

// ============================================================
// PANTALLA: RANKING DE LOCALES
// ============================================================
function renderRanking() {
  const pb = 'padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))';
  const isRanking = true;
  const data = state.dashboard;
  const loading = state.dashboardLoading;
  const period  = state.dashboardRankingPeriod || 'mesActual';
  const periodLabels = { mesActual: 'Mes actual', mesAnterior: 'Mes anterior', ult3Meses: 'Últ. 3 meses' };

  const header = '<div style="background:#1d4ed8;color:#fff;padding:16px 16px 14px;display:flex;justify-content:space-between;align-items:center">'
    + '<div style="font-size:1.1rem;font-weight:700">🏆 Ranking de Locales</div>'
    + '<button id="btn-ranking-refresh" style="background:rgba(255,255,255,0.2);border:none;color:#fff;border-radius:6px;padding:4px 10px;font-size:0.75rem;cursor:pointer">↻</button>'
    + '</div>';

  if (loading) return '<div style="display:flex;flex-direction:column;min-height:100vh;' + pb + '">' + header
    + '<div style="flex:1;display:flex;align-items:center;justify-content:center"><div style="text-align:center;color:#6b7280"><div style="font-size:2rem;margin-bottom:8px">⏳</div><div>Cargando...</div></div></div></div>';

  if (!data) return '<div style="display:flex;flex-direction:column;min-height:100vh;' + pb + '">' + header
    + '<div style="flex:1;display:flex;align-items:center;justify-content:center"><div style="text-align:center;color:#6b7280"><div style="font-size:2rem;margin-bottom:8px">📊</div><div>Sin datos</div><button id="btn-ranking-refresh" style="margin-top:12px;background:#1d4ed8;color:#fff;border:none;border-radius:8px;padding:8px 16px;cursor:pointer">Cargar</button></div></div></div>';

  const rankingData = data.ranking || {};
  const items = rankingData[period] || [];

  const periodBtns = ['mesActual', 'mesAnterior', 'ult3Meses'].map(function(p) {
    const act = period === p;
    return '<button onclick="state.dashboardRankingPeriod=\'' + p + '\';render();" style="flex:1;border:none;border-radius:8px;padding:8px 4px;font-size:0.72rem;font-weight:700;cursor:pointer;' + (act ? 'background:#1d4ed8;color:#fff' : 'background:#f3f4f6;color:#6b7280') + '">' + periodLabels[p] + '</button>';
  }).join('');

  const rankHtml = items.length === 0
    ? '<div style="text-align:center;color:#9ca3af;padding:40px 0">Sin auditorías en este período</div>'
    : items.map(function(item, idx) {
        const pos = idx + 1;
        const medal = pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : '<span style="font-size:0.8rem;font-weight:700;color:#9ca3af;min-width:20px;text-align:center">' + pos + '</span>';
        const p = item.promedio;
        const barColor = p >= 85 ? '#16a34a' : p >= 70 ? '#2563eb' : p >= 55 ? '#d97706' : '#e4001b';
        return '<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #f3f4f6">'
          + '<div style="width:28px;text-align:center;flex-shrink:0">' + medal + '</div>'
          + '<div style="flex:1;min-width:0">'
          + '<div style="font-size:0.82rem;font-weight:600;color:#374151;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + escHtml(item.local) + '</div>'
          + '<div style="margin-top:3px;height:4px;background:#e5e7eb;border-radius:2px"><div style="height:4px;width:' + p + '%;background:' + barColor + ';border-radius:2px"></div></div>'
          + '</div>'
          + '<div style="text-align:right;flex-shrink:0">'
          + '<div style="font-size:1.1rem;font-weight:800;color:' + barColor + '">' + p + '%</div>'
          + '<div style="font-size:0.6rem;color:#9ca3af">' + item.auditCount + ' audit.</div>'
          + '</div></div>';
      }).join('');

  return '<div style="display:flex;flex-direction:column;min-height:100vh;background:#f9fafb;' + pb + '">' + header
    + '<div style="padding:12px 14px 0">'
    + '<div style="display:flex;gap:6px;margin-bottom:12px">' + periodBtns + '</div>'
    + '<div style="background:#fff;border-radius:12px;box-shadow:0 1px 4px rgba(0,0,0,0.07);padding:14px">'
    + '<div style="font-size:0.7rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px">Ranking de locales</div>'
    + '<div style="font-size:0.65rem;color:#9ca3af;margin-bottom:10px">' + items.length + ' locales · ' + periodLabels[period] + '</div>'
    + rankHtml
    + '</div></div></div>';
}

// ============================================================
// PANTALLA: HISTORIAL
// ============================================================
function renderHistorial() {
  const loading = state.historialLoading;
  const err     = state.historialError || '';
  const lista   = state.historial;
  const search  = (state.historialSearch || '').toLowerCase().trim();

  if (loading || lista === null) return `
    <div class="main" style="padding-top:24px;display:flex;align-items:center;gap:12px">
      <div class="spinner"></div>
      <span style="color:#6b7280;font-size:0.9rem">Cargando auditorías...</span>
    </div>`;

  if (err) return `
    <div class="main" style="padding-top:24px">
      <div class="error-box"><h2>Error</h2><p>${escHtml(err)}</p>
        <button class="btn btn-primary" id="btn-historial-retry" style="margin-top:12px">Reintentar</button>
      </div>
    </div>`;

  const histTipo = state.historialTipo || '';
  const _now = new Date();
  const _cutoff = new Date(_now.getFullYear(), _now.getMonth() - 1, 1); // 1° del mes anterior
  const filtered = lista.filter(a => {
    if (a.fechaISO && a.fechaISO < _cutoff.toISOString().slice(0,7)) return false;
    if (histTipo && (a.tipo || 'Oficial') !== histTipo) return false;
    if (!search) return true;
    return a.local.toLowerCase().includes(search) ||
           a.auditor.toLowerCase().includes(search) ||
           a.fecha.toLowerCase().includes(search);
  });

  function scoreColor(a) {
    if (a.reprobado) return '#e4001b';
    if (a.pct >= 90) return '#16a34a';
    if (a.pct >= 75) return '#ca8a04';
    if (a.pct >= 60) return '#ea580c';
    return '#e4001b';
  }
  function scoreBg(a) {
    if (a.reprobado) return '#fff1f2';
    if (a.pct >= 90) return '#f0fdf4';
    if (a.pct >= 75) return '#fefce8';
    if (a.pct >= 60) return '#fff7ed';
    return '#fff1f2';
  }

  const rol         = state.user?.rol || '';
  const accionando  = state.historialAccionando || '';
  const btnBase     = 'border:none;border-radius:8px;padding:0;width:36px;height:36px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:1rem;flex-shrink:0;touch-action:manipulation';

  const cardsHtml = filtered.length === 0
    ? `<div style="text-align:center;padding:48px 16px;color:#6b7280">
        <div style="font-size:2.5rem;margin-bottom:8px">📋</div>
        <div style="font-weight:600;margin-bottom:4px">${search ? 'Sin resultados' : 'Sin auditorías'}</div>
        <div style="font-size:0.85rem">${search ? 'Probá con otro término' : 'Todavía no hay auditorías registradas'}</div>
       </div>`
    : filtered.map(a => {
        const cargando   = accionando === a.auditId;
        const showEdit   = rol === 'Admin' || rol === 'Auditor';
        const showDelete = rol === 'Admin';
        const accBtns = cargando
          ? `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;flex-shrink:0"><div class="spinner" style="width:18px;height:18px;border-width:2px"></div></div>`
          : `<div style="display:flex;gap:4px;flex-shrink:0">
              <button data-hist-mail="${escHtml(a.auditId)}" data-hist-local="${escHtml(a.local)}" data-hist-fecha="${escHtml(a.fecha)}" title="Reenviar informe por mail" style="${btnBase};background:#fefce8;color:#92400e">✉️</button>
              <button class="hist-btn-ver"    data-audit-id="${escHtml(a.auditId)}" title="Ver" style="${btnBase};background:#eff6ff;color:#1d4ed8">👁</button>
              ${showEdit   ? `<button class="hist-btn-editar" data-audit-id="${escHtml(a.auditId)}" title="Editar" style="${btnBase};background:#f0fdf4;color:#15803d">✏️</button>` : ''}
              ${showDelete ? `<button class="hist-btn-borrar" data-audit-id="${escHtml(a.auditId)}" data-local="${escHtml(a.local)}" data-fecha="${escHtml(a.fecha)}" title="Borrar" style="${btnBase};background:#fff1f2;color:#e4001b">🗑</button>` : ''}
             </div>`;
        return `
        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:12px 14px;margin-bottom:10px;display:flex;align-items:center;gap:10px;box-shadow:0 1px 3px rgba(0,0,0,0.06)">
          <div style="background:${scoreBg(a)};color:${scoreColor(a)};font-weight:800;font-size:0.9rem;min-width:48px;padding:7px 4px;border-radius:8px;text-align:center;flex-shrink:0;line-height:1.1">
            ${a.reprobado ? '⛔' : (a.pct !== null ? a.pct + '%' : '—')}
          </div>
          <div style="flex:1;min-width:0">
            <div style="font-size:0.92rem;font-weight:700;color:#1a1a1a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(a.local)}</div>
            <div style="font-size:0.75rem;color:#6b7280;margin-top:1px">${escHtml(a.fecha)}${a.hora ? ' · ' + escHtml(a.hora) : ''} · ${escHtml(a.auditor)}</div>
            ${a.tipo === 'Interna' ? `<span style="font-size:0.65rem;background:#dbeafe;color:#1d4ed8;padding:1px 6px;border-radius:99px;font-weight:600;margin-top:2px;display:inline-block">Interna</span>` : ''}
          </div>
          ${accBtns}
        </div>`;
      }).join('');

  const borradoMsg = state.historialBorradoMsg || '';
  if (borradoMsg) setTimeout(() => { state.historialBorradoMsg = ''; render(); }, 3500);

  const reenvioModalHtml = !state.reenvioModal ? '' : (function() {
    const m = state.reenvioModal;
    const loc = (state.locales || []).find(function(l) { return l.nombre === m.local; });
    const emailsLocal = loc && loc.emails ? loc.emails : '';
    return '<div id="reenvio-backdrop" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:400;display:flex;align-items:flex-end">'
      + '<div style="background:#fff;border-radius:20px 20px 0 0;width:100%;max-height:85vh;overflow-y:auto;padding:20px 16px 32px">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">'
      +   '<div style="font-weight:700;font-size:1rem">✉️ Reenviar informe</div>'
      +   '<button id="btn-reenvio-close" style="background:none;border:none;font-size:1.4rem;color:#9ca3af;cursor:pointer;padding:0 4px">&times;</button>'
      + '</div>'
      + '<div style="font-size:0.82rem;color:#6b7280;margin-bottom:14px">' + escHtml(m.local) + ' · ' + escHtml(m.fecha) + '</div>'
      + (emailsLocal
          ? '<button id="btn-reenvio-local" style="width:100%;background:#1a1a1a;color:#fff;border:none;border-radius:8px;padding:12px;font-size:0.88rem;font-weight:600;cursor:pointer;margin-bottom:6px">Enviar al local</button>'
            + '<div style="font-size:0.75rem;color:#9ca3af;margin-bottom:14px;word-break:break-all">' + escHtml(emailsLocal) + '</div>'
          : '<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:10px 12px;font-size:0.8rem;color:#92400e;margin-bottom:14px">Este local no tiene emails configurados.</div>')
      + '<div style="border-top:1px solid #e5e7eb;padding-top:14px">'
      +   '<label style="display:block;font-size:0.78rem;font-weight:600;color:#374151;margin-bottom:4px">Enviar a otro mail</label>'
      +   '<input id="inp-reenvio-email" type="email" placeholder="nombre@empresa.com" value="' + escHtml(state.reenvioEmail || '') + '" style="width:100%;box-sizing:border-box;border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px;font-size:0.88rem;margin-bottom:8px">'
      +   '<div style="font-size:0.72rem;color:#9ca3af;margin-bottom:10px">Podés poner varios separados por coma.</div>'
      +   '<button id="btn-reenvio-otro" style="width:100%;background:#fff;color:#1a1a1a;border:1px solid #d1d5db;border-radius:8px;padding:12px;font-size:0.88rem;font-weight:600;cursor:pointer">Enviar a ese mail</button>'
      + '</div>'
      + (state.reenvioMsg ? '<div style="margin-top:12px;font-size:0.82rem;color:' + (state.reenvioMsg.indexOf('✓') === 0 ? '#16a34a' : '#e4001b') + '">' + escHtml(state.reenvioMsg) + '</div>' : '')
      + (state.reenviando ? '<div style="margin-top:12px;font-size:0.82rem;color:#6b7280">Enviando...</div>' : '')
      + '</div></div>';
  })();

  return `
    <div class="main" style="padding-top:16px;padding-bottom:120px">
      ${borradoMsg ? `<div style="background:#f0fdf4;border:1px solid #86efac;color:#15803d;border-radius:10px;padding:12px 16px;margin-bottom:14px;font-weight:600;font-size:0.88rem">${escHtml(borradoMsg)}</div>` : ''}
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
        <h2 style="font-size:1.05rem;font-weight:700;color:#1a1a1a;margin:0">Auditorías (${filtered.length})</h2>
        <button class="btn" id="btn-historial-refresh" style="font-size:0.78rem;color:#6b7280;border:1px solid #e5e7eb;padding:4px 10px;min-height:0">↻ Actualizar</button>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:10px">
        ${['', 'Oficial', 'Interna'].map(t => {
          const active = histTipo === t;
          return `<button onclick="window.__histTipo('${t}')" style="border:none;border-radius:20px;padding:5px 13px;font-size:0.72rem;font-weight:700;cursor:pointer;${active ? 'background:#e4001b;color:#fff' : 'background:#f3f4f6;color:#6b7280'}">${t || 'Todos'}</button>`;
        }).join('')}
      </div>
      <div style="position:relative;margin-bottom:14px">
        <input class="form-control" id="inp-historial-search" type="search"
          placeholder="Buscar local, auditor o fecha..."
          value="${escHtml(state.historialSearch || '')}" autocomplete="off"
          style="padding-left:36px">
        <span style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:#9ca3af;font-size:1rem;pointer-events:none">🔍</span>
      </div>
      ${cardsHtml}
    </div>` + reenvioModalHtml;
}

function renderHistorialDetalle() {
  const loading = state.historialDetalleLoading;
  const err     = state.historialDetalleError || '';
  const d       = state.historialDetalle;

  if (loading || (!d && !err)) return `
    <div class="main" style="padding-top:24px;display:flex;align-items:center;gap:12px">
      <div class="spinner"></div>
      <span style="color:#6b7280;font-size:0.9rem">Cargando auditoría...</span>
    </div>`;

  if (err || !d) return `
    <div class="main" style="padding-top:24px">
      <button id="btn-historial-detalle-back" style="background:none;border:1px solid #e5e7eb;border-radius:8px;padding:6px 10px;cursor:pointer;color:#6b7280;font-size:0.82rem;margin-bottom:16px;touch-action:manipulation">← Volver</button>
      <div class="error-box"><h2>Error</h2><p>${escHtml(err || 'No se pudo cargar la auditoría.')}</p></div>
    </div>`;

  const p = d.puntaje || {};
  const pctColor = p.reprobado ? '#e4001b' : (p.pct||0) >= 90 ? '#16a34a' : (p.pct||0) >= 75 ? '#ca8a04' : (p.pct||0) >= 60 ? '#ea580c' : '#e4001b';
  const pctBg    = p.reprobado ? '#fff1f2' : (p.pct||0) >= 90 ? '#f0fdf4' : (p.pct||0) >= 75 ? '#fefce8' : (p.pct||0) >= 60 ? '#fff7ed' : '#fff1f2';

  const byCat = {}, catOrder = [];
  (d.respuestas || []).forEach(r => {
    if (!byCat[r.categoria]) { byCat[r.categoria] = []; catOrder.push(r.categoria); }
    byCat[r.categoria].push(r);
  });

  // Convert Drive file URL → thumbnail URL (same logic as backend driveImgUrl)
  function toDriveThumb(url) {
    const m = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w400` : url;
  }

  const catHtml = catOrder.map((cat, catIdx) => {
    const rows   = byCat[cat];
    const ncCnt  = rows.filter(r => { const v = (r.respuesta||'').toLowerCase(); return v.includes('no cumple')||v==='nocumple'; }).length;
    const parCnt = rows.filter(r => (r.respuesta||'').toLowerCase().includes('parcial')).length;
    // Categories with incumplimientos start expanded; others start collapsed
    const startOpen = false;
    const catId = `cat-acc-${catIdx}`;

    const rowsHtml = rows.map(r => {
      const v        = (r.respuesta||'').toLowerCase();
      const isNC     = v.includes('no cumple') || v === 'nocumple';
      const isParcial = v.includes('parcial');
      const isCumple  = v === 'cumple' || v === 'n/a';
      const resColor  = isNC ? '#e4001b' : isParcial ? '#d97706' : isCumple ? '#16a34a' : '#6b7280';
      const resBg     = isNC ? '#fff1f2' : isParcial ? '#fffbeb' : isCumple ? '#f0fdf4' : '#f1f5f9';
      const imp_i     = (r.importancia||'').toLowerCase().replace(/í/g,'i');
      const impC      = imp_i==='critico'?'#e4001b':imp_i==='alta'?'#ea580c':imp_i==='media'?'#d97706':'#16a34a';
      const impB      = imp_i==='critico'?'#fff1f2':imp_i==='alta'?'#fff7ed':imp_i==='media'?'#fffbeb':'#f0fdf4';

      const fotos = r.fotoUrls && r.fotoUrls.length
        ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
            ${r.fotoUrls.map(url => {
              const thumb = toDriveThumb(url);
              return `<a href="${escHtml(toDriveThumb(url))}" target="_blank" rel="noopener" style="display:block;width:80px;height:80px;flex-shrink:0">
                <img src="${escHtml(thumb)}" alt="foto"
                  style="width:80px;height:80px;object-fit:cover;border-radius:8px;border:1px solid #e5e7eb;display:block"
                  onerror="this.style.display='none'">
              </a>`;
            }).join('')}
          </div>` : '';

      const rowBg = isNC ? 'background:#fff1f2;border-left:3px solid #e4001b;padding-left:13px;' : '';
      return `
        <div style="${rowBg}padding:11px 0;border-bottom:1px solid #f3f4f6">
          <div style="font-size:0.72rem;color:#9ca3af;margin-bottom:1px">${escHtml(r.subcategoria)}</div>
          <div style="font-size:0.86rem;font-weight:600;color:#1a1a1a;margin-bottom:5px">${escHtml(r.control)}</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">
            <span style="font-size:0.67rem;background:${impB};color:${impC};padding:1px 7px;border-radius:99px;font-weight:700">${escHtml(r.importancia)}</span>
            <span style="font-size:0.67rem;background:${resBg};color:${resColor};padding:1px 7px;border-radius:99px;font-weight:700">${escHtml(r.respuesta||'—')}${r.rawValor ? ` (${escHtml(String(r.rawValor))})` : ''}</span>
          </div>
          ${r.observacion ? `<div style="font-size:0.76rem;color:#6b7280;margin-top:5px;font-style:italic">"${escHtml(r.observacion)}"</div>` : ''}
          ${fotos}
        </div>`;
    }).join('');

    const headerBg = ncCnt > 0 ? '#fff1f2' : '#f8fafc';
    const headerBorder = ncCnt > 0 ? 'border-left:3px solid #e4001b;' : '';
    const badge = ncCnt > 0
      ? `<span style="font-size:0.67rem;font-weight:700;color:#e4001b;background:#fecaca;padding:1px 7px;border-radius:99px">${ncCnt} incumpl.</span>`
      : parCnt > 0
        ? `<span style="font-size:0.67rem;font-weight:700;color:#d97706;background:#fef3c7;padding:1px 7px;border-radius:99px">${parCnt} parcial</span>`
        : `<span style="font-size:0.67rem;font-weight:700;color:#16a34a">✓ OK</span>`;

    return `
      <div style="background:#fff;border-radius:12px;border:1px solid #e5e7eb;margin-bottom:10px;overflow:hidden">
        <button class="cat-acc-btn" data-target="${catId}"
          style="width:100%;padding:11px 16px;background:${headerBg};${headerBorder}display:flex;justify-content:space-between;align-items:center;border:none;cursor:pointer;text-align:left;touch-action:manipulation">
          <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:0">
            <span style="font-size:0.86rem;font-weight:700;color:#1a1a1a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(cat)}</span>
            ${badge}
          </div>
          <span class="cat-acc-arrow" style="font-size:0.75rem;color:#9ca3af;margin-left:8px;transition:transform 0.2s;transform:rotate(${startOpen?'180':'0'}deg)">▼</span>
        </button>
        <div id="${catId}" style="padding:0 16px;${startOpen?'':'display:none'}">${rowsHtml}</div>
      </div>`;
  }).join('');

  const tipoBadge = d.tipo === 'Interna'
    ? `<span style="font-size:0.72rem;background:#dbeafe;color:#1d4ed8;padding:2px 8px;border-radius:99px;font-weight:600">Interna</span>`
    : `<span style="font-size:0.72rem;background:#f0fdf4;color:#16a34a;padding:2px 8px;border-radius:99px;font-weight:600">Oficial</span>`;

  const isAdminDet = state.user?.rol === 'Admin';
  const pb         = isAdminDet ? 'calc(78px + env(safe-area-inset-bottom, 0px))' : 'calc(16px + env(safe-area-inset-bottom, 0px))';

  return `
    <div class="main" style="padding-top:16px;padding-bottom:${pb}">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px">
        <button id="btn-historial-detalle-back" style="background:none;border:1px solid #e5e7eb;border-radius:8px;padding:6px 10px;cursor:pointer;color:#6b7280;font-size:0.82rem;flex-shrink:0;touch-action:manipulation">← Volver</button>
        <div style="flex:1;min-width:0">
          <div style="font-size:0.98rem;font-weight:700;color:#1a1a1a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(d.local)}</div>
          <div style="font-size:0.75rem;color:#6b7280">${escHtml(d.fecha)}${d.hora ? ' · ' + escHtml(d.hora) : ''}</div>
        </div>
        <div style="background:${pctBg};color:${pctColor};font-weight:800;font-size:0.9rem;padding:7px 10px;border-radius:8px;flex-shrink:0;text-align:center;min-width:48px">
          ${p.reprobado ? '⛔' : (p.pct !== null && p.pct !== undefined ? p.pct + '%' : '—')}
        </div>
      </div>

      <div style="background:#fff;border-radius:12px;border:1px solid #e5e7eb;padding:14px 16px;margin-bottom:14px">
        ${[
          ['AUDITOR',                 escHtml(d.auditor || '—')],
          ['ACOMPAÑANTE',             d.acompanante ? escHtml(d.acompanante) : null],
          ['POSICIÓN ACOMPAÑANTE',    d.posicionAcompanante ? escHtml(d.posicionAcompanante) : null],
          ['HEAD COUNT', (() => { const hcResp = (d.respuestas||[]).find(r => r.headcount); return hcResp ? Object.entries(hcResp.headcount).map(([k,v]) => `${k.replace(/_/g,' ')}: ${v}`).join(' | ') : null; })()],
          ['TIPO',                    tipoBadge],
          ['RESULTADO',               `<span style="font-weight:700;color:${pctColor}">${p.reprobado ? 'Reprobado' : (p.nivel || '—')}</span>`],
          ['NOTA',                    p.pct !== null && p.pct !== undefined ? `<span style="font-weight:800;font-size:1.05rem;color:${pctColor}">${p.pct}%</span>` : '—'],
        ].filter(([, val]) => val !== null).map(([label, val]) =>
          `<div style="padding:6px 0;border-bottom:1px solid #f3f4f6;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.82rem">
            <div style="color:#9ca3af;font-size:0.7rem;font-weight:600;text-transform:uppercase;flex-shrink:0">${label}</div>
            <div style="font-weight:600;text-align:right">${val}</div>
          </div>`
        ).join('')}
      </div>

      ${(() => {
        const resp = d.respuestas || [];
        const tot = resp.filter(r => r.respuesta).length;
        const cum = resp.filter(r => (r.respuesta||'').toLowerCase() === 'cumple').length;
        const nc  = resp.filter(r => (r.respuesta||'').toLowerCase().includes('no cumple')).length;
        const par = resp.filter(r => (r.respuesta||'').toLowerCase().includes('parcial')).length;
        if (!tot) return '';
        return `<div style="background:#fff;border-radius:12px;border:1px solid #e5e7eb;padding:14px 16px;margin-bottom:14px">
          <div style="font-size:0.75rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:10px">Distribución</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center">
            <div style="background:#f0fdf4;border-radius:8px;padding:8px 4px">
              <div style="font-size:1.3rem;font-weight:800;color:#16a34a">${cum}</div>
              <div style="font-size:0.65rem;color:#16a34a;font-weight:600;text-transform:uppercase">Cumple</div>
            </div>
            <div style="background:#fff1f2;border-radius:8px;padding:8px 4px">
              <div style="font-size:1.3rem;font-weight:800;color:#e4001b">${nc}</div>
              <div style="font-size:0.65rem;color:#e4001b;font-weight:600;text-transform:uppercase">No Cumple</div>
            </div>
            <div style="background:#fffbeb;border-radius:8px;padding:8px 4px">
              <div style="font-size:1.3rem;font-weight:800;color:#d97706">${par}</div>
              <div style="font-size:0.65rem;color:#d97706;font-weight:600;text-transform:uppercase">Parcial</div>
            </div>
          </div>
        </div>`;
      })()}
      ${catHtml}
    </div>`;
}

// ============================================================
// HISTORIAL — MODO EDICIÓN
// ============================================================
function renderHistorialEditar() {
  const d = state.historialDetalle;
  if (!d) return `<div class="main" style="padding-top:24px"><div class="spinner"></div></div>`;

  const changes  = state.heChanges  || {};
  const allQs    = (state.heEditCats || []).flatMap(c => c.questions);
  const saving   = state.heSaving;

  const impBgFn  = imp => imp==='Critico'||imp==='Crítico'?'#fff1f2':imp==='Alta'?'#fff7ed':imp==='Media'?'#fffbeb':'#f0fdf4';
  const impClFn  = imp => imp==='Critico'||imp==='Crítico'?'#e4001b':imp==='Alta'?'#ea580c':imp==='Media'?'#d97706':'#16a34a';

  const byCat = {}, catOrder = [];
  d.respuestas.forEach(r => {
    if (!byCat[r.categoria]) { byCat[r.categoria] = []; catOrder.push(r.categoria); }
    byCat[r.categoria].push(r);
  });

  const catHtml = catOrder.map(cat => {
    const rowsHtml = byCat[cat].map(r => {
      const ch        = changes[r.control] || {};
      const q         = allQs.find(q => q.control === r.control);
      const regla     = q ? parseValidacion(q.validacion || '') : null;
      const { type, options } = q ? parseAnswerType(q.pregunta, q.tipoRespuesta) : { type: 'text', options: [] };

      const curValor  = ch.valor       !== undefined ? ch.valor       : (r.respuesta  || '');
      const curObs    = ch.observacion !== undefined ? ch.observacion  : (r.observacion|| '');
      const curRaw    = ch.rawValor    !== undefined ? ch.rawValor     : (r.rawValor   || '');
      const ctrl      = r.control;

      let inputHtml = '';
      if (regla && regla.tipo === 'numero') {
        const colorMap = { 'Cumple': '#16a34a', 'Cumple parcialmente': '#d97706', 'No Cumple': '#e4001b' };
        const bgMap    = { 'Cumple': '#f0fdf4', 'Cumple parcialmente': '#fffbeb', 'No Cumple': '#fff1f2' };
        const res      = curRaw ? evaluarNumero(curRaw, regla) : null;
        inputHtml = `
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px">
            <input class="he-num form-control" type="number" step="0.1"
              data-ctrl="${escHtml(ctrl)}" value="${escHtml(curRaw)}"
              style="max-width:140px;font-size:0.9rem">
            ${res ? `<span style="font-size:0.72rem;font-weight:700;padding:2px 10px;border-radius:99px;background:${bgMap[res]};color:${colorMap[res]}" id="he_badge_${escHtml(ctrl)}">${escHtml(res)}</span>` : `<span id="he_badge_${escHtml(ctrl)}"></span>`}
          </div>`;
      } else if (regla && regla.tipo === 'fecha') {
        inputHtml = `
          <div style="margin-top:6px">
            <input class="he-fecha form-control" type="date"
              data-ctrl="${escHtml(ctrl)}" value="${escHtml(curRaw)}"
              style="max-width:180px;font-size:0.9rem">
          </div>`;
      } else if (regla && regla.tipo === 'headcount') {
        inputHtml = `<div style="font-size:0.8rem;color:#6b7280;margin-top:4px;font-style:italic">${escHtml(curValor || curObs || '—')}</div>`;
      } else if (type === 'radio' && options.length) {
        const vL = curValor.toLowerCase();
        inputHtml = `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">` +
          options.map(opt => {
            const oL  = opt.toLowerCase();
            const sel = vL === oL || (oL==='cumple' && vL==='cumple') || curValor===opt;
            const bg  = oL.includes('no cumple')?'#fff1f2':oL.includes('parcial')?'#fffbeb':oL==='cumple'?'#f0fdf4':'#f1f5f9';
            const cl  = oL.includes('no cumple')?'#e4001b':oL.includes('parcial')?'#d97706':oL==='cumple'?'#16a34a':'#6b7280';
            return `<label style="cursor:pointer;display:flex;align-items:center;gap:4px;padding:4px 10px;border-radius:99px;border:2px solid ${sel?cl:'#e5e7eb'};background:${sel?bg:'#fff'};font-size:0.75rem;font-weight:700;color:${sel?cl:'#6b7280'};touch-action:manipulation">
              <input type="radio" class="he-radio" name="he_${escHtml(ctrl)}" data-ctrl="${escHtml(ctrl)}" value="${escHtml(opt)}" ${sel?'checked':''} style="display:none"> ${escHtml(opt)}
            </label>`;
          }).join('') + `</div>`;
      } else {
        inputHtml = `<textarea class="he-text form-control" data-ctrl="${escHtml(ctrl)}"
          style="margin-top:6px;min-height:44px;font-size:0.85rem">${escHtml(curValor)}</textarea>`;
      }

      const changed = !!changes[r.control];
      // Valor original para mostrar cuando hay cambio
      const origValor = r.respuesta || '—';
      const origRaw   = r.rawValor  || '';
      const origLabel = (regla && regla.tipo === 'numero' && origRaw) ? `${origRaw} → ${origValor}`
                      : (regla && regla.tipo === 'fecha'  && origRaw) ? `${origRaw} → ${origValor}`
                      : origValor;
      return `
        <div style="padding:11px 0;border-bottom:1px solid #f3f4f6${changed?';border-left:3px solid #3b82f6;padding-left:10px':''}">
          <div style="font-size:0.7rem;color:#9ca3af">${escHtml(r.subcategoria)}</div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
            <span style="font-size:0.85rem;font-weight:600;color:#1a1a1a">${escHtml(ctrl)}</span>
            <span style="font-size:0.65rem;font-weight:700;padding:1px 7px;border-radius:99px;background:${impBgFn(r.importancia)};color:${impClFn(r.importancia)}">${escHtml(r.importancia)}</span>
          </div>
          ${changed ? `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;padding:4px 8px;background:#eff6ff;border-radius:6px">
            <span style="font-size:0.72rem;color:#6b7280">Anterior: <strong>${escHtml(origLabel)}</strong></span>
            <button class="he-undo" data-ctrl="${escHtml(ctrl)}" style="margin-left:auto;font-size:0.7rem;color:#e4001b;background:none;border:1px solid #fca5a5;border-radius:6px;padding:2px 7px;cursor:pointer;touch-action:manipulation;white-space:nowrap">↩ Deshacer</button>
          </div>` : ''}
          ${inputHtml}
          ${(regla && regla.tipo !== 'headcount') ? `
          <textarea class="he-obs form-control" data-ctrl="${escHtml(ctrl)}"
            placeholder="Observación (opcional)..." style="margin-top:6px;min-height:36px;font-size:0.78rem;color:#6b7280">${escHtml(curObs)}</textarea>` : ''}
        </div>`;
    }).join('');

    return `
      <div style="background:#fff;border-radius:12px;border:1px solid #e5e7eb;margin-bottom:10px;overflow:hidden">
        <div style="padding:10px 16px;background:#f8fafc;font-size:0.86rem;font-weight:700;color:#1a1a1a">${escHtml(cat)}</div>
        <div style="padding:0 16px">${rowsHtml}</div>
      </div>`;
  }).join('');

  return `
    <div class="main" style="padding-top:16px;padding-bottom:calc(140px + env(safe-area-inset-bottom,0px))">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
        <button id="btn-he-back" style="background:none;border:1px solid #e5e7eb;border-radius:8px;padding:6px 10px;cursor:pointer;color:#6b7280;font-size:0.82rem;flex-shrink:0;touch-action:manipulation">← Volver</button>
        <div style="flex:1;min-width:0">
          <div style="font-size:0.95rem;font-weight:700;color:#1a1a1a">${escHtml(d.local)}</div>
          <div style="font-size:0.75rem;color:#6b7280">Modificar auditoría · ${escHtml(d.fecha)}</div>
        </div>
      </div>
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:10px 14px;margin-bottom:14px;font-size:0.8rem;color:#1d4ed8">
        Los campos marcados con <strong>✎ modificado</strong> serán actualizados. El resultado se recalcula al guardar.
      </div>
      ${catHtml}
    </div>
    <div style="position:fixed;bottom:calc(68px + env(safe-area-inset-bottom,0px));left:0;right:0;padding:12px 16px;background:#fff;border-top:1px solid #e5e7eb;z-index:200;display:flex;gap:10px">
      <button id="btn-he-back2" style="flex:1;padding:12px;border:1px solid #e5e7eb;border-radius:10px;background:#fff;color:#6b7280;font-size:0.88rem;font-weight:600;cursor:pointer;touch-action:manipulation">Cancelar</button>
      <button id="btn-he-guardar" style="flex:2;padding:12px;border:none;border-radius:10px;background:#1d4ed8;color:#fff;font-size:0.88rem;font-weight:700;cursor:pointer;touch-action:manipulation${saving?';opacity:0.6':''}" ${saving?'disabled':''}>
        ${saving ? 'Guardando...' : '💾 Guardar cambios'}
      </button>
    </div>`;
}

function renderAdminUsuarios() {
  const u = state.user;
  const users   = state.adminUsers   || [];
  const loading = state.adminLoading;
  const err     = state.adminError   || '';
  const search  = (state.adminSearch || '').toLowerCase();
  const editingEmail = state.adminEditingUserEmail || null;

  const filtered = search
    ? users.filter(usr => usr.nombre.toLowerCase().includes(search) || (usr.locales||'').toLowerCase().includes(search) || usr.email.toLowerCase().includes(search))
    : users;

  const expandedEmail = state.adminExpandedUserEmail;
  const userRows = filtered.map(usr => {
    const isMe = usr.email.toLowerCase() === u.email.toLowerCase();
    const estadoColor = usr.estado === 'Activo' ? '#16a34a' : '#dc2626';
    const isExpanded = expandedEmail === usr.email;
    const isEditing  = editingEmail  === usr.email;

    const editForm = isEditing ? `
      <div style="padding-top:10px">
        <div class="form-group" style="margin-bottom:8px">
          <label class="form-label" style="font-size:0.78rem">Nombre</label>
          <input class="form-control" id="edit-usr-nombre" value="${escHtml(usr.nombre)}" style="font-size:0.85rem;padding:7px 10px">
        </div>
        <div class="form-group" style="margin-bottom:8px">
          <label class="form-label" style="font-size:0.78rem">Rol</label>
          <select class="form-control" id="edit-usr-rol" style="font-size:0.85rem;padding:7px 10px">
            <option value="Auditor" ${usr.rol==='Auditor'?'selected':''}>Auditor</option>
            <option value="Franquiciado" ${usr.rol==='Franquiciado'?'selected':''}>Franquiciado</option>
            <option value="Admin" ${usr.rol==='Admin'?'selected':''}>Admin</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:8px">
          <label class="form-label" style="font-size:0.78rem">Locales asignados</label>
          ${localesCheckboxes(usr.locales)}
        </div>
        <div id="edit-usr-error" style="color:#ef4444;font-size:0.8rem;min-height:16px;margin-bottom:6px"></div>
          <div class="form-group" style="margin-bottom:8px">
            <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
              <input type="checkbox" id="edit-usr-viaticos" ${usr.viaticos ? 'checked' : ''} style="width:18px;height:18px;cursor:pointer">
              <span class="form-label" style="font-size:0.78rem;margin:0">Puede gestionar viáticos</span>
            </label>
          </div>
        <div style="display:flex;gap:8px">
          <button class="btn btn-primary" data-admin-action="edit-save" data-email="${escHtml(usr.email)}" style="flex:1;font-size:0.8rem;padding:7px">Guardar</button>
          <button class="btn btn-outline" data-admin-action="edit-cancel" style="flex:1;font-size:0.8rem;padding:7px">Cancelar</button>
        </div>
      </div>` : '';

    const detail = (isExpanded && !isEditing) ? `
      <div style="padding-top:8px;padding-bottom:4px">
        <div style="font-size:0.78rem;color:#6b7280;margin-bottom:2px">Email</div>
        <div style="font-size:0.85rem;color:#1a1a1a;margin-bottom:8px">${escHtml(usr.email)}</div>
        <div style="display:flex;gap:16px;margin-bottom:8px;flex-wrap:wrap">
          <div><div style="font-size:0.78rem;color:#6b7280">Rol</div><div style="font-size:0.85rem;color:#1a1a1a">${escHtml(usr.rol)}</div></div>
          <div><div style="font-size:0.78rem;color:#6b7280">Estado</div><div style="font-size:0.85rem;font-weight:600;color:${estadoColor}">${escHtml(usr.estado)}</div></div>
          ${usr.fechaAlta ? `<div><div style="font-size:0.78rem;color:#6b7280">Alta</div><div style="font-size:0.85rem;color:#1a1a1a">${escHtml(usr.fechaAlta)}</div></div>` : ''}
          ${usr.ultimoLogin ? `<div><div style="font-size:0.78rem;color:#6b7280">Último login</div><div style="font-size:0.85rem;color:#1a1a1a">${escHtml(usr.ultimoLogin)}</div></div>` : ''}
        </div>
        <div style="font-size:0.78rem;color:#6b7280;margin-bottom:4px">Locales</div>
        <div style="font-size:0.85rem;color:#1a1a1a;margin-bottom:10px">${escHtml(usr.locales||'Todos')}</div>
        <div style="font-size:0.78rem;color:#6b7280;margin-top:4px">Viáticos: <strong>${usr.viaticos ? 'Sí' : 'No'}</strong></div>
        ${isMe ? '' : `<div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-outline" data-admin-action="edit-open" data-email="${escHtml(usr.email)}" style="font-size:0.8rem;padding:5px 12px">Editar</button>
          <button class="btn btn-outline" data-admin-action="reset" data-email="${escHtml(usr.email)}" style="font-size:0.8rem;padding:5px 12px">Reset contraseña</button>
          ${usr.estado === 'Activo'
            ? `<button class="btn" data-admin-action="baja" data-email="${escHtml(usr.email)}" style="font-size:0.8rem;padding:5px 12px;background:#7f1d1d;color:#fff;border:none;border-radius:8px">Dar de baja</button>`
            : `<button class="btn btn-outline" data-admin-action="reactivar" data-email="${escHtml(usr.email)}" style="font-size:0.8rem;padding:5px 12px">Reactivar</button>`}
        </div>`}
      </div>` : '';

    return `
      <div style="border-bottom:1px solid #e5e7eb;padding:10px 0">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer" data-admin-action="expand" data-email="${escHtml(usr.email)}">
          <div style="flex:1;min-width:0">
            <div style="font-weight:700;font-size:1rem;color:#1a1a1a">${escHtml(usr.nombre)}</div>
            <div style="display:flex;gap:6px;align-items:center;margin-top:2px;flex-wrap:wrap">
              <span style="font-size:0.75rem;color:#6b7280">${escHtml(usr.rol)}</span>
              <span style="font-size:0.75rem;font-weight:600;color:${estadoColor}">${escHtml(usr.estado)}</span>
            </div>
          </div>
          <span style="color:#9ca3af;font-size:1rem;flex-shrink:0">${isExpanded || isEditing ? '▲' : '▼'}</span>
        </div>
        ${detail}${editForm}
      </div>`;
  }).join('');

  const showCreate = state.adminShowCreateUser;
  const createForm = showCreate ? `
    <div class="setup-card" style="margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0">Nuevo usuario</h2>
        <button id="btn-admin-cancel-create" style="background:none;border:none;color:#64748b;font-size:1.3rem;cursor:pointer;line-height:1">✕</button>
      </div>
      <div class="form-group"><label class="form-label">Nombre completo</label><input class="form-control" id="inp-admin-nombre" type="text" placeholder="Nombre Apellido"></div>
      <div class="form-group"><label class="form-label">Email</label><input class="form-control" id="inp-admin-email" type="email" placeholder="usuario@email.com"></div>
      <div class="form-group"><label class="form-label">Rol</label>
        <select class="form-control" id="sel-admin-rol">
          <option value="Auditor">Auditor</option><option value="Franquiciado">Franquiciado</option><option value="Admin">Admin</option>
        </select>
      </div>
      <div class="form-group"><label class="form-label">Locales asignados</label>
        ${localesCheckboxes('todos')}
      </div>
      <div id="admin-create-error" style="color:#ef4444;font-size:0.85rem;margin-bottom:8px;min-height:18px"></div>
        <div class="form-group" style="margin-bottom:12px">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="chk-admin-viaticos" style="width:18px;height:18px;cursor:pointer">
            <span class="form-label" style="margin:0">Puede gestionar viáticos</span>
          </label>
        </div>
      <button class="btn btn-primary" id="btn-admin-create" style="width:100%">Crear y enviar email</button>
    </div>` : '';

  return `
    ${createForm}
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
      <h3 style="color:#1a1a1a;margin:0;flex:1">Usuarios (${users.length})</h3>
      ${loading ? '<div class="spinner" style="width:20px;height:20px;border-width:2px"></div>' : ''}
      <button id="btn-admin-new-user" style="background:#f97316;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:1.3rem;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-weight:700">+</button>
    </div>
    <input class="form-control" id="inp-admin-search" placeholder="Buscar por nombre, email o local..." value="${escHtml(state.adminSearch||'')}" style="margin-bottom:12px">
    ${err ? `<p style="color:#ef4444;font-size:0.85rem">${escHtml(err)}</p>` : ''}
    ${userRows || (!loading ? `<p style="color:#64748b;font-size:0.85rem">${search ? 'Sin resultados.' : 'No hay usuarios.'}</p>` : '')}`;
}

function renderAdminLocales() {
  const loading = state.adminLocalesLoading;
  const err     = state.adminLocalesError || '';
  const locales = state.adminLocales || [];
  const editingIdx = state.adminEditingLocalIdx;

  const search = (state.adminLocalesSearch || '').toLowerCase();
  const filtered = search
    ? locales.filter(l => l.nombre.toLowerCase().includes(search) || (l.emails||'').toLowerCase().includes(search))
    : locales;
  const expandedIdx = state.adminExpandedLocalIdx;
  const filteredRows = filtered.map(loc => {
    const isExpanded = expandedIdx === loc.idx;
    const isEditing  = editingIdx  === loc.idx;

    const editForm = isEditing ? `
      <div style="padding-top:10px">
        <div class="form-group" style="margin-bottom:8px">
          <label class="form-label" style="font-size:0.78rem">Nombre del local</label>
          <input class="form-control" id="edit-loc-nombre" value="${escHtml(loc.nombre)}" style="font-size:0.85rem;padding:7px 10px">
        </div>
        <div class="form-group" style="margin-bottom:8px">
          <label class="form-label" style="font-size:0.78rem">Marca CAUSA</label>
          <select class="form-control" id="edit-loc-causa" style="font-size:0.85rem;padding:7px 10px">
            <option value="false" ${!loc.isCausa?'selected':''}>No</option>
            <option value="true"  ${loc.isCausa ?'selected':''}>Sí</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:8px">
          <label class="form-label" style="font-size:0.78rem">Emails de resultados (uno por línea o separados por coma)</label>
          <input class="form-control" id="edit-loc-emails" value="${escHtml(loc.emails||'')}" placeholder="mail1@..., mail2@..." style="font-size:0.85rem;padding:7px 10px">
        </div>
        <div id="edit-loc-error" style="color:#ef4444;font-size:0.8rem;min-height:16px;margin-bottom:6px"></div>
        <div style="display:flex;gap:8px">
          <button class="btn btn-primary" data-loc-action="save" data-idx="${loc.idx}" style="flex:1;font-size:0.8rem;padding:7px">Guardar</button>
          <button class="btn btn-outline" data-loc-action="cancel" style="flex:1;font-size:0.8rem;padding:7px">Cancelar</button>
        </div>
      </div>` : '';

    const isAddingEmail = state.adminAddEmailLocalIdx === loc.idx;
    const addEmailForm = isAddingEmail ? `
      <div style="display:flex;gap:6px;margin-top:6px;margin-bottom:8px">
        <input class="form-control" id="inp-add-email" type="email" placeholder="nuevo@email.com" style="flex:1;font-size:0.85rem;padding:6px 10px">
        <button class="btn btn-primary" data-loc-action="add-email-save" data-idx="${loc.idx}" style="font-size:0.8rem;padding:6px 10px;white-space:nowrap">Agregar</button>
        <button class="btn btn-outline" data-loc-action="add-email-cancel" style="font-size:0.8rem;padding:6px 8px">✕</button>
      </div>` : '';

    const detail = (isExpanded && !isEditing) ? `
      <div style="padding-top:8px;padding-bottom:4px">
        ${loc.isCausa ? '<div style="margin-bottom:8px"><span style="font-size:0.75rem;background:#7c3aed;color:#fff;padding:2px 8px;border-radius:999px">CAUSA</span></div>' : ''}
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
          <span style="font-size:0.78rem;color:#6b7280">Emails de resultados</span>
          ${!isAddingEmail ? `<button data-loc-action="add-email-open" data-idx="${loc.idx}" style="background:#16a34a;color:#fff;border:none;border-radius:50%;width:20px;height:20px;font-size:0.85rem;cursor:pointer;display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0">+</button>` : ''}
        </div>
        ${addEmailForm}
        <div style="margin-bottom:10px">${emailPills(loc.emails)}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-outline" data-loc-action="edit" data-idx="${loc.idx}" style="font-size:0.8rem;padding:5px 12px">Editar</button>
          <button class="btn" data-loc-action="delete" data-idx="${loc.idx}" data-nombre="${escHtml(loc.nombre)}" style="font-size:0.8rem;padding:5px 12px;background:#7f1d1d;color:#fff;border:none;border-radius:8px">Eliminar</button>
        </div>
      </div>` : '';

    return `
      <div style="border-bottom:1px solid #e5e7eb;padding:10px 0">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer" data-loc-action="expand" data-idx="${loc.idx}">
          <div style="flex:1;min-width:0">
            <div style="font-weight:700;font-size:1rem;color:#1a1a1a">${escHtml(loc.nombre)}</div>
            <div style="font-size:0.75rem;color:#6b7280;margin-top:2px">${loc.isCausa ? 'CAUSA · ' : ''}${loc.emails ? loc.emails.split(',').length + ' email' + (loc.emails.split(',').length > 1 ? 's' : '') : 'Sin email'}</div>
          </div>
          <span style="color:#9ca3af;font-size:1rem;flex-shrink:0">${isExpanded || isEditing ? '▲' : '▼'}</span>
        </div>
        ${detail}${editForm}
      </div>`;
  }).join('');

  const showCreate = state.adminShowCreateLocal;
  const createForm = showCreate ? `
    <div class="setup-card" style="margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0">Nuevo local</h2>
        <button id="btn-admin-cancel-create-loc" style="background:none;border:none;color:#64748b;font-size:1.3rem;cursor:pointer;line-height:1">✕</button>
      </div>
      <div class="form-group"><label class="form-label">Nombre</label><input class="form-control" id="inp-loc-nombre" type="text" placeholder="Nombre del local"></div>
      <div class="form-group"><label class="form-label">Marca CAUSA</label>
        <select class="form-control" id="sel-loc-causa"><option value="false">No</option><option value="true">Sí</option></select>
      </div>
      <div class="form-group"><label class="form-label">Emails de resultados</label>
        <input class="form-control" id="inp-loc-emails" type="text" placeholder="mail@local.com, otro@local.com">
      </div>
      <div id="admin-loc-create-error" style="color:#ef4444;font-size:0.85rem;margin-bottom:8px;min-height:18px"></div>
      <button class="btn btn-primary" id="btn-loc-create" style="width:100%">Agregar local</button>
    </div>` : '';

  return `
    ${createForm}
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
      <h3 style="color:#1a1a1a;margin:0;flex:1">Locales (${locales.length})</h3>
      ${loading ? '<div class="spinner" style="width:20px;height:20px;border-width:2px"></div>' : ''}
      <button id="btn-admin-new-local" style="background:#f97316;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:1.3rem;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-weight:700">+</button>
    </div>
    <input class="form-control" id="inp-locales-search" placeholder="Buscar por nombre o email..." value="${escHtml(state.adminLocalesSearch||'')}" style="margin-bottom:12px">
    ${err ? `<p style="color:#ef4444;font-size:0.85rem">${escHtml(err)}</p>` : ''}
    ${filteredRows || (!loading ? `<p style="color:#64748b;font-size:0.85rem">${search ? 'Sin resultados.' : 'No hay locales cargados.'}</p>` : '')}`;
}

function emailPills(emailsStr) {
  if (!emailsStr) return '<span style="color:#6b7280;font-size:0.8rem">Sin email configurado</span>';
  return emailsStr.split(',').map(e => e.trim()).filter(Boolean)
    .map(e => `<span style="display:inline-block;background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;border-radius:999px;padding:2px 8px;font-size:0.72rem;margin:2px 2px 2px 0">${escHtml(e)}</span>`)
    .join('');
}

function localesCheckboxes(selectedStr) {
  const all = state.adminLocales || [];
  if (state.adminLocalesLoading) return `<div style="color:#6b7280;font-size:0.85rem;padding:8px 0">Cargando locales…</div>`;
  if (!all.length) return `<input class="form-control" id="inp-loc-fallback" type="text" placeholder="vacío = todos" value="${escHtml(selectedStr||'')}">`;
  const isTodos = !selectedStr || selectedStr === 'todos';
  const sel = selectedStr ? selectedStr.split(',').map(l => l.trim().toLowerCase()) : [];
  return `<div style="border:1px solid #e5e7eb;border-radius:8px;padding:8px;max-height:180px;overflow-y:auto;background:#fff">
    <label style="display:flex;align-items:center;gap:8px;padding:4px 0;font-size:0.85rem;cursor:pointer;border-bottom:1px solid #e5e7eb;margin-bottom:6px;color:#1a1a1a">
      <input type="checkbox" class="chk-loc-todos" style="accent-color:#f97316;width:16px;height:16px" ${isTodos?'checked':''}> <strong>Todos los locales</strong>
    </label>
    ${all.map(l => `<label style="display:flex;align-items:center;gap:8px;padding:4px 0;font-size:0.85rem;cursor:pointer;color:#1a1a1a">
      <input type="checkbox" class="chk-loc-item" value="${escHtml(l.nombre)}" style="accent-color:#f97316;width:16px;height:16px" ${!isTodos && sel.includes(l.nombre.toLowerCase())?'checked':''}> ${escHtml(l.nombre)}
    </label>`).join('')}
  </div>`;
}

function getSelectedLocalesFromDOM() {
  const todosChk = document.querySelector('.chk-loc-todos');
  if (todosChk && todosChk.checked) return 'todos';
  const items = Array.from(document.querySelectorAll('.chk-loc-item:checked')).map(c => c.value);
  return items.length ? items.join(', ') : 'todos';
}

function getVisibleLocales() {
  const u = state.user;
  if (!u || u.rol !== 'Franquiciado' || !u.locales || u.locales === 'todos') return state.locales;
  const assigned = u.locales.split(',').map(l => l.trim().toLowerCase());
  return state.locales.filter(l => assigned.includes(l.nombre.toLowerCase()));
}

function renderSetup() {
  const visibleLocales = getVisibleLocales();
  const localesOpts = visibleLocales.map(l =>
    `<option value="${escHtml(l.nombre)}" ${state.local?.nombre === l.nombre ? 'selected' : ''}>${escHtml(l.nombre)}</option>`
  ).join('');

  const u = state.user;
  const auditorField = u
    ? `<div class="auditor-badge">
         <span class="auditor-avatar">${(u.nombre[0] || '?').toUpperCase()}</span>
         <div>
           <div class="auditor-name">${escHtml(u.nombre)}</div>
           <div class="auditor-email">${escHtml(u.email)}</div>
         </div>
       </div>`
    : `<input class="form-control" id="inp-auditor" type="text"
         placeholder="Tu nombre completo" value="${escHtml(state.auditor)}">`;

  return `
    <div class="main" style="padding-top:16px">
      <div class="setup-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <h2 style="margin:0">Datos de la visita</h2>
          <button id="btn-back-welcome" style="background:none;border:none;color:#6b7280;font-size:0.82rem;cursor:pointer;padding:0">← Volver</button>
        </div>

        <div class="form-group">
          <label class="form-label">Auditor</label>
          ${auditorField}
        </div>

        <div class="form-group">
          <label class="form-label">Local auditado</label>
          <select class="form-control" id="sel-local">
            <option value="">— Seleccioná un local —</option>
            ${localesOpts}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Acompañante (opcional)</label>
          <input class="form-control" id="inp-acompanante" type="text"
            placeholder="Nombre del acompañante" value="${escHtml(state.acompanante || '')}">
        </div>

        <div class="form-group">
          <label class="form-label">Posición del acompañante</label>
          <select class="form-control" id="sel-posicion-acomp">
            <option value="">— Sin especificar —</option>
            <option value="Franquiciado" ${state.posicionAcompanante === 'Franquiciado' ? 'selected' : ''}>Franquiciado</option>
            <option value="Gerente" ${state.posicionAcompanante === 'Gerente' ? 'selected' : ''}>Gerente</option>
            <option value="Jefe de cocina" ${state.posicionAcompanante === 'Jefe de cocina' ? 'selected' : ''}>Jefe de cocina</option>
            <option value="Supervisor" ${state.posicionAcompanante === 'Supervisor' ? 'selected' : ''}>Supervisor</option>
            <option value="Encargado" ${state.posicionAcompanante === 'Encargado' ? 'selected' : ''}>Encargado</option>
            <option value="Otro" ${state.posicionAcompanante === 'Otro' ? 'selected' : ''}>Otro</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Fecha de visita</label>
          <input class="form-control" id="inp-fecha" type="date" value="${state.fecha}">
        </div>
      </div>

      <button class="btn btn-primary btn-large" id="btn-start-audit">Iniciar Auditoría →</button>
      <div style="height:24px"></div>
    </div>
  `;
}

// ============================================================
// PANTALLA: SELECCIÓN DE CATEGORÍA
// ============================================================
function renderCatSelect() {
  const allQs = state.categories.flatMap(c => c.questions);
  const totalAnswered = allQs.filter(q => state.answers[q.id]?.valor).length;
  const pct = allQs.length ? Math.round(totalAnswered / allQs.length * 100) : 0;
  const incumplCnt = allQs.filter(q => {
    const val = (state.answers[q.id]?.valor || '').toLowerCase();
    return val.includes('no cumple') || val === 'nocumple' || val.includes('parcial');
  }).length;

  const catCards = state.categories.map((cat, ci) => {
    const total      = cat.questions.length;
    const answered   = cat.questions.filter(q => state.answers[q.id]?.valor).length;
    const skippedCnt = cat.questions.filter(q => state.skipped[q.id]).length;
    const complete   = answered === total && skippedCnt === 0;
    const inProgress = answered > 0 || skippedCnt > 0;

    let bg, border, labelTxt, labelColor;
    if (complete)        { bg='#f0fdf4'; border='#16a34a'; labelTxt='✓ Completa';                                  labelColor='#16a34a'; }
    else if (skippedCnt) { bg='#fff7ed'; border='#f97316'; labelTxt=skippedCnt+' pendiente'+(skippedCnt!==1?'s':''); labelColor='#ea580c'; }
    else if (inProgress) { bg='#fffbeb'; border='#d97706'; labelTxt=answered+'/'+total+' respondidas';             labelColor='#d97706'; }
    else                 { bg='#f8fafc'; border='#cbd5e1'; labelTxt=total+' preguntas';                            labelColor='#64748b'; }

    const barHtml = inProgress && !complete
      ? `<div style="margin-top:8px;background:#e2e8f0;border-radius:99px;height:6px;overflow:hidden"><div style="background:${border};width:${Math.round(answered/total*100)}%;height:100%;border-radius:99px"></div></div>`
      : '';

    return `<button class="cat-select-card" data-ci="${ci}"
      style="background:${bg};border:2px solid ${border};border-radius:12px;padding:16px;width:100%;text-align:left;cursor:pointer;margin-bottom:10px;display:block;box-sizing:border-box">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div style="font-size:15px;font-weight:700;color:#1a1a1a">${escHtml(cat.name)}</div>
        <div style="font-size:12px;font-weight:700;color:${labelColor};white-space:nowrap;margin-left:8px">${labelTxt}</div>
      </div>${barHtml}
    </button>`;
  }).join('');

  const allComplete = state.categories.every(cat =>
    cat.questions.every(q => state.answers[q.id]?.valor && !state.skipped[q.id])
  );

  return `
    <div class="progress-bar-wrap">
      <div class="progress-bar-fill" style="width:${pct}%"></div>
    </div>

    <div class="main" style="padding-bottom:120px;padding-top:12px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
        <div>
            <div style="font-size:1rem;font-weight:700;color:#1a1a1a">${escHtml(state.local.nombre)}</div>
          <div style="font-size:0.78rem;color:#6b7280">${totalAnswered} de ${allQs.length} preguntas respondidas</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0">
          <button id="btn-back-to-setup" style="background:none;border:1px solid #93c5fd;color:#2563eb;font-size:0.78rem;font-weight:600;cursor:pointer;padding:4px 10px;border-radius:8px;white-space:nowrap">Editar</button>
          <button id="btn-borrar-auditoria" style="background:none;border:1px solid #fca5a5;color:#ef4444;font-size:0.78rem;font-weight:600;cursor:pointer;padding:4px 10px;border-radius:8px;white-space:nowrap">Borrar</button>
        </div>
      </div>
      ${catCards}
    </div>

    <div class="nav-footer" style="flex-direction:column;gap:8px">
      ${incumplCnt > 0
        ? `<button class="btn btn-outline" id="btn-ver-incumplimientos" style="width:100%;color:#e4001b;border-color:#fca5a5">⚠ Ver incumplimientos (${incumplCnt})</button>`
        : ''}
      ${allComplete
        ? `<button class="btn btn-success" id="btn-go-summary" style="width:100%">Ver Resumen →</button>`
        : `<button class="btn btn-outline" style="width:100%;color:#94a3b8;border-color:#e2e8f0;pointer-events:none">Completá todas las categorías para continuar</button>`}
    </div>`;
}

function borrarAuditoria() {
  if (confirm('¿Borrar la auditoría? Se eliminarán todas las respuestas guardadas.')) {
    borrarBorrador();
    Object.assign(state, {
      screen: 'welcome', local: null, acompanante: '', posicionAcompanante: '',
      categories: [], categoryIndex: 0, questionIndex: 0,
      answers: {}, skipped: {}, auditId: '', error: '', submitting: false,
    });
    render();
  }
}

// ============================================================
// PANTALLA: AUDITORÍA — UNA PREGUNTA A LA VEZ
// ============================================================
function renderAudit() {
  const cat          = state.categories[state.categoryIndex];
  const q            = cat.questions[state.questionIndex];
  const totalQsInCat = cat.questions.length;

  const allQs     = state.categories.flatMap(c => c.questions);
  const globalIdx = state.categories
    .slice(0, state.categoryIndex)
    .reduce((sum, c) => sum + c.questions.length, 0) + state.questionIndex;
  const pct = Math.round(((globalIdx + 1) / allQs.length) * 100);

  const isFirst      = state.questionIndex === 0;
  const isLast       = state.questionIndex === totalQsInCat - 1;
  const skippedInCat = cat.questions.filter(q2 => state.skipped[q2.id]).length;

  return `
    <div class="progress-bar-wrap">
      <div class="progress-bar-fill" style="width:${pct}%"></div>
    </div>

    <div style="padding:10px 16px 0;display:flex;justify-content:space-between;align-items:baseline">
      <div style="font-size:0.78rem;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:0.04em">${escHtml(cat.name)}</div>
      <div style="font-size:0.78rem;color:#9ca3af">${state.questionIndex + 1} / ${totalQsInCat}</div>
    </div>
    <div style="flex:1;overflow-y:auto;padding:10px 16px 8px">
      ${renderQuestionCard(q)}
    </div>
    <div class="audit-q-footer">
      <div style="display:flex;gap:8px">
        ${!isFirst
          ? `<button class="btn btn-outline" id="btn-prev-q-footer" style="flex:1;font-size:0.85rem;padding:9px 8px">← Anterior</button>`
          : `<div style="flex:1"></div>`}
        ${isLast
          ? `<button class="btn btn-success" id="btn-next-q" style="flex:2;font-size:0.85rem;padding:9px 8px">Completar →</button>`
          : `<button class="btn btn-primary" id="btn-next-q" style="flex:2;font-size:0.85rem;padding:9px 8px">Siguiente →</button>`}
      </div>
      <button class="btn btn-outline" id="btn-back-to-cats-footer" style="width:100%;font-size:0.82rem;color:#6b7280;border-color:#e5e7eb;padding:7px">‹ Volver a categorías</button>
    </div>`;
}

function renderQuestionCard(q) {
  const imp = importanciaClass(q.importancia);
  const ans = state.answers[q.id] || {};
  const { type, options } = parseAnswerType(q.pregunta, q.tipoRespuesta);
  const regla = parseValidacion(q.validacion || '');
  const needsPhoto = q.imagen === 'si' || q.imagen === 'obligatorio';

  let inputHtml = '';
  if (regla && regla.tipo === 'headcount') {
    const hc = ans.headcount || {};
    inputHtml = `
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
      ${['SUSHI','COCINA CALIENTE','ENCARGADO/LOGÍSTICA'].map(sector => {
        const key = sector.replace(/\//g,'_').replace(/\s+/g,'_');
        return `<div style="display:flex;align-items:center;gap:10px">
          <span style="font-size:0.78rem;color:#374151;min-width:140px">${sector}</span>
          <input type="number" inputmode="numeric" min="0" class="headcount-input"
            data-qid="${q.id}" data-sector="${key}"
            style="width:70px;padding:6px 10px;border:1px solid #d1d5db;border-radius:8px;font-size:0.9rem;text-align:center"
            value="${escHtml(String(hc[key] || ''))}">
        </div>`;
      }).join('')}
    </div>`;
  } else if (regla && regla.tipo === 'fecha') {
    const eval_ = ans.fechaRaw ? evaluarFecha(ans.fechaRaw) : null;
    const colorMap = { 'Cumple': '#16a34a', 'No Cumple': '#e4001b' };
    const badgeHtml = eval_ ? `
    <div style="margin-top:6px;display:flex;align-items:center;gap:8px">
      <span style="background:${eval_.resultado==='Cumple'?'#f0fdf4':'#fff1f2'};color:${colorMap[eval_.resultado]};font-size:0.72rem;font-weight:700;padding:3px 10px;border-radius:20px">${eval_.resultado}</span>
      ${eval_.advertencia ? `<span style="font-size:0.7rem;color:#d97706;font-weight:600">⚠ ${eval_.advertencia}</span>` : ''}
    </div>` : '';
    const naChecked = ans.valor === 'No aplica';
    inputHtml = `
    <div style="margin-top:8px">
      <input type="date" class="fecha-venc-input form-control"
        data-qid="${q.id}" value="${naChecked ? '' : escHtml(ans.fechaRaw || '')}"
        style="${naChecked ? 'opacity:0.4;pointer-events:none' : ''}">
      ${badgeHtml}
      ${regla.allowNA ? `<label style="display:flex;align-items:center;gap:6px;margin-top:8px;font-size:0.8rem;color:#6b7280">
        <input type="checkbox" class="fecha-na-check" data-qid="${q.id}" ${naChecked?'checked':''}> No aplica
      </label>` : ''}
    </div>`;
  } else if (regla && regla.tipo === 'numero') {
    const numVal = ans.rawValor || '';
    const resultado = numVal && numVal !== 'No aplica' ? evaluarNumero(numVal, regla) : null;
    const colorMap = { 'Cumple': '#16a34a', 'Cumple parcialmente': '#d97706', 'No Cumple': '#e4001b' };
    const bgMap = { 'Cumple': '#f0fdf4', 'Cumple parcialmente': '#fffbeb', 'No Cumple': '#fff1f2' };
    const badgeHtml = resultado ? `
    <div style="margin-top:6px">
      <span style="background:${bgMap[resultado]};color:${colorMap[resultado]};font-size:0.72rem;font-weight:700;padding:3px 10px;border-radius:20px">${resultado}</span>
    </div>` : '';
    const naChecked = ans.valor === 'No aplica';
    inputHtml = `
    <div style="margin-top:8px;display:flex;gap:6px;align-items:stretch;${naChecked?'opacity:0.4;pointer-events:none':''}">
      <button type="button" class="sign-toggle" data-qid="${q.id}"
        aria-label="Cambiar signo"
        style="width:54px;flex-shrink:0;border:2px solid #e5e7eb;background:#fff;color:#6b7280;border-radius:8px;font-size:1.1rem;font-weight:700;cursor:pointer;touch-action:manipulation">±</button>
      <input class="number-input-validated form-control" type="text" inputmode="decimal"
        pattern="[0-9.,-]*" autocomplete="off" spellcheck="false"
        id="num_${q.id}" placeholder="Ej: -2,5" value="${naChecked ? '' : escHtml(numVal)}"
        data-qid="${q.id}" style="flex:1;min-width:0">
    </div>
    <div id="badge_num_${q.id}" style="margin-top:6px;${resultado ? '' : 'display:none'}">
      <span style="background:${resultado ? bgMap[resultado] : ''};color:${resultado ? colorMap[resultado] : ''};font-size:0.72rem;font-weight:700;padding:3px 10px;border-radius:20px">${resultado || ''}</span>
    </div>
    ${regla.allowNA ? `<label style="display:flex;align-items:center;gap:6px;margin-top:8px;font-size:0.8rem;color:#6b7280">
      <input type="checkbox" class="numero-na-check" data-qid="${q.id}" ${naChecked?'checked':''}> No aplica
    </label>` : ''}`;
  } else if (type === 'radio') {
    const radioName = `radio_${q.id}`;
    const radios = options.map(opt => {
      const isSelected = ans.valor === opt;
      const cls = answerClass(opt);
      return `
        <label class="answer-label ${isSelected ? cls : ''}" data-cls="${cls}">
          <input type="radio" name="${radioName}" value="${escHtml(opt)}"
            data-qid="${q.id}" class="answer-radio" ${isSelected ? 'checked' : ''}>
          ${escHtml(opt)}
        </label>`;
    }).join('');
    inputHtml = `<div class="answer-options">${radios}</div>`;
  } else if (type === 'number') {
    const unitMatch = q.pregunta.match(/\(([^)]{1,8})\)/);
    const unit = unitMatch ? unitMatch[1] : '';
    inputHtml = `
      <div style="display:flex;gap:6px;align-items:stretch;margin-top:8px">
        <button type="button" class="sign-toggle" data-qid="${q.id}"
          aria-label="Cambiar signo"
          style="width:54px;flex-shrink:0;border:2px solid #e5e7eb;background:#fff;color:#6b7280;border-radius:8px;font-size:1.1rem;font-weight:700;cursor:pointer;touch-action:manipulation">±</button>
        <div class="number-input-wrap" style="flex:1;min-width:0">
          <input class="number-input" type="text" inputmode="decimal"
            pattern="[0-9.,-]*" autocomplete="off" spellcheck="false"
            id="num_${q.id}" placeholder="Ej: 36,5" value="${escHtml(ans.valor || '')}"
            data-qid="${q.id}">
          ${unit ? `<span class="number-unit">${escHtml(unit)}</span>` : ''}
        </div>
      </div>`;
  } else {
    inputHtml = `
      <textarea class="observacion-textarea" placeholder="Ingresá el valor..."
        data-qid="${q.id}" data-field="valor"
        style="min-height:48px">${ans.valor || ''}</textarea>`;
  }

  const selectedVal = (ans.valor || '').toLowerCase();
  const reglaQ = parseValidacion(q.validacion || '');
  const tieneValidacionNumerica = reglaQ && (reglaQ.tipo === 'numero' || reglaQ.tipo === 'fecha');
  const obsRequired = !tieneValidacionNumerica && (selectedVal === 'no cumple' || selectedVal.includes('parcial'));
  const obsHtml = type === 'radio' ? `
    <div class="observacion-wrap">
      <span class="observacion-label">Observaciones${obsRequired ? ' <span style="color:#e4001b;font-weight:700">* Requerida</span>' : ''}</span>
      <textarea class="observacion-textarea" placeholder="${obsRequired ? '* Observación requerida...' : 'Observaciones opcionales...'}"
        data-qid="${q.id}" data-field="observacion"
        style="${obsRequired ? 'border:2px solid #e4001b;' : ''}">${ans.observacion || ''}</textarea>
    </div>` : '';

  const fotos = ans.fotos || (ans.foto ? [ans.foto] : []);
  const valLower = (ans.valor || '').toLowerCase();
  const fotoByAnswer = valLower === 'no cumple' || valLower.includes('parcial');
  const fotoRequired = needsPhoto || fotoByAnswer;
  const fotoReqLabel = fotoRequired && fotos.length === 0
    ? '<div style="font-size:12px;color:#e4001b;font-weight:700;margin-top:4px">* Foto requerida</div>'
    : '';
  const fotosPreviewHtml = fotos.map((f, idx) => `
    <div class="photo-preview-wrap" style="margin-top:8px">
      <img class="photo-preview" src="${f.dataURL}" alt="foto ${idx + 1}">
      <button class="photo-remove" data-qid="${q.id}" data-fotoidx="${idx}">✕</button>
    </div>`).join('');
  const photoHtml = `
    <div class="photo-section">
      <button class="photo-btn ${fotoRequired ? 'required' : ''} ${fotos.length > 0 ? 'has-photo' : ''}"
        data-qid="${q.id}" id="photobtn_${q.id}">
        📷 ${fotos.length > 0
          ? fotos.length + ' foto' + (fotos.length !== 1 ? 's' : '') + ' ✓ &mdash; Agregar otra'
          : fotoRequired ? 'Foto requerida *' : 'Agregar foto'}
      </button>
      ${fotoReqLabel}
      <input type="file" accept="image/*" capture="environment"
        id="fileinput_${q.id}" data-qid="${q.id}" style="display:none">
      ${fotosPreviewHtml}
    </div>`;

  return `
    <div class="question-card imp-${imp}" data-qid="${q.id}">
      <div class="question-meta">
        <span class="badge badge-${imp}">${q.importancia || 'Media'}</span>
        <span class="question-subcategoria">${escHtml(q.subcategoria)}</span>
      </div>
      <div class="question-control" style="display:flex;align-items:flex-start;gap:8px">
        <span style="flex:1">${escHtml(q.control)}</span>
        ${q.explicacionDetallada ? `<button class="btn-q-help" data-qid="${q.id}" title="Ver detalle" style="flex-shrink:0;width:22px;height:22px;border-radius:50%;border:1.5px solid #94a3b8;background:none;cursor:pointer;font-size:0.75rem;font-weight:900;color:#475569;display:flex;align-items:center;justify-content:center;padding:0;margin-top:1px">?</button>` : ''}
        <button class="btn-q-revisar" data-qid="${q.id}" title="Consultar sobre este control" style="flex-shrink:0;border:none;background:#1d4ed8;color:#fff;border-radius:6px;padding:3px 10px;font-size:0.68rem;font-weight:700;cursor:pointer;touch-action:manipulation">REVISAR</button>
      </div>
      ${q.explicacion ? `<div class="question-explicacion">${escHtml(q.explicacion)}</div>` : ''}
      ${inputHtml}
      ${obsHtml}
      ${photoHtml}
    </div>`;
}

// ============================================================
// HELPERS DE IMPORTANCIA (frontend)
// ============================================================
function impBg(imp) {
  const i = (imp || '').toLowerCase();
  if (i === 'critico' || i === 'crítico') return '#fff1f2';
  if (i === 'alta')  return '#fff7ed';
  if (i === 'media') return '#fffbeb';
  return '#f0fdf4';
}
function impColor(imp) {
  const i = (imp || '').toLowerCase();
  if (i === 'critico' || i === 'crítico') return '#e4001b';
  if (i === 'alta')  return '#ea580c';
  if (i === 'media') return '#d97706';
  return '#16a34a';
}

// ============================================================
// PANTALLA: INCUMPLIMIENTOS
// ============================================================
function renderIncumplimientos() {
  const items = [];
  state.categories.forEach(cat => {
    cat.questions.forEach(q => {
      const ans = state.answers[q.id] || {};
      const val = (ans.valor || '').toLowerCase();
      if (val.includes('no cumple') || val === 'nocumple' || val.includes('parcial')) {
        items.push({ q, ans, catName: cat.name });
      }
    });
  });

  if (!items.length) {
    return `
      <div class="main" style="display:flex;flex-direction:column;align-items:center;padding:48px 24px;text-align:center;padding-bottom:140px">
        <div style="font-size:52px;margin-bottom:12px">✓</div>
        <div style="font-size:18px;font-weight:700;color:#16a34a;margin-bottom:8px">Sin incumplimientos registrados</div>
        <div style="font-size:14px;color:#64748b">Todos los puntos respondidos cumplen.</div>
      </div>
      <div class="nav-footer">
        <button class="btn btn-outline" id="btn-back-incumpl">Volver</button>
      </div>`;
  }

  // Agrupar por categoría
  const byCat = {};
  const catOrder = [];
  items.forEach(item => {
    if (!byCat[item.catName]) { byCat[item.catName] = []; catOrder.push(item.catName); }
    byCat[item.catName].push(item);
  });

  const cardsHtml = catOrder.map(catName => {
    const filasHtml = byCat[catName].map(({ q, ans }) => {
      const val       = (ans.valor || '').toLowerCase();
      const isNC      = val.includes('no cumple') || val === 'nocumple';
      const resColor  = isNC ? '#e4001b' : '#d97706';
      const resBg     = isNC ? '#fff1f2' : '#fffbeb';
      const fotos     = ans.fotos || (ans.foto ? [ans.foto] : []);
      const fotosHtml = fotos.map(f =>
        `<img src="${f.dataURL}" style="width:80px;height:80px;object-fit:cover;border-radius:6px;border:1px solid #e5e7eb;margin:4px 4px 0 0">`
      ).join('');
      return `
        <div style="background:${resBg};border-left:4px solid ${resColor};border-radius:8px;padding:14px;margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
            <div style="flex:1">
              <div style="font-size:11px;color:#888;text-transform:uppercase;font-weight:600;margin-bottom:2px">${escHtml(q.subcategoria)}</div>
              <div style="font-size:14px;font-weight:700;color:#1a1a1a;margin-bottom:6px">${escHtml(q.control)}</div>
              <span style="display:inline-block;padding:2px 8px;border-radius:20px;font-size:11px;font-weight:700;background:${resBg};border:1px solid ${resColor};color:${resColor};margin-bottom:6px">${escHtml(ans.valor)}</span>
              ${ans.observacion ? `<div style="font-size:13px;color:#555;font-style:italic;margin-top:4px">"${escHtml(ans.observacion)}"</div>` : ''}
            </div>
            <span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:20px;background:${impBg(q.importancia)};color:${impColor(q.importancia)};white-space:nowrap;flex-shrink:0">${escHtml(q.importancia)}</span>
          </div>
          ${fotosHtml ? `<div style="display:flex;flex-wrap:wrap;margin-top:4px">${fotosHtml}</div>` : ''}
        </div>`;
    }).join('');
    return `
      <div style="margin-bottom:20px">
        <div style="font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px;padding-bottom:4px;border-bottom:2px solid #e2e8f0">${escHtml(catName)}</div>
        ${filasHtml}
      </div>`;
  }).join('');

  return `
    <div class="main" style="padding-bottom:140px;padding-top:12px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <div>
          <div style="font-size:1rem;font-weight:700;color:#1a1a1a">Incumplimientos (${items.length})</div>
          <div style="font-size:0.78rem;color:#6b7280">Revisá estos puntos con el acompañante.</div>
        </div>
      </div>
      ${cardsHtml}
    </div>

    <div class="nav-footer">
      <button class="btn btn-outline" id="btn-back-incumpl">Volver</button>
    </div>`;
}

// ============================================================
// PANTALLA: RESUMEN
// ============================================================
function renderSummary() {
  const allQs = state.categories.flatMap(c => c.questions);
  const answered = allQs.filter(q => state.answers[q.id]?.valor);
  const unanswered = allQs.length - answered.length;

  let cumple = 0, parcial = 0, noCumple = 0, noAplica = 0;
  answered.forEach(q => {
    const v = (state.answers[q.id]?.valor || '').toLowerCase();
    if (v === 'cumple') cumple++;
    else if (v.includes('parcial')) parcial++;
    else if (v.includes('no cumple') || v === 'nocumple') noCumple++;
    else if (v.includes('aplica')) noAplica++;
  });

  const criticos = allQs.filter(q => {
    const imp = (q.importancia || '').toLowerCase();
    const v   = (state.answers[q.id]?.valor || '').toLowerCase();
    return (imp === 'critico' || imp === 'crítico')
      && (v.includes('no cumple') || v === 'nocumple' || !v);
  });

  const desviosHtml = criticos.length ? `
    <div class="desvios-section">
      <div class="desvios-title">⚠ Desvíos críticos (${criticos.length})</div>
      ${criticos.map(q => `
        <div class="desvio-item">
          <div class="desvio-item-control">${escHtml(q.control)}</div>
          <div class="desvio-item-cat">${escHtml(q.categoria)} › ${escHtml(q.subcategoria)}</div>
        </div>`).join('')}
    </div>` : '';

  const warnHtml = unanswered > 0 ? `
    <div class="incomplete-warning">
      ⚠ ${unanswered} ${unanswered === 1 ? 'punto sin responder' : 'puntos sin responder'}.
      Podés enviar igual.
    </div>` : '';

  const puntaje = calcularPuntaje(allQs, state.answers);

  const emailInfo = state.local?.emails
    ? `<p class="text-muted mt-8">📧 Informe se enviará a: <strong>${escHtml(state.local.emails)}</strong></p>`
    : '';

  const puntajeHtml = `
    <div class="puntaje-card puntaje-${puntaje.nivelClass}">
      <div class="puntaje-emoji">${puntaje.nivelEmoji}</div>
      <div class="puntaje-pct">${puntaje.reprobado ? '⛔' : puntaje.pct + '%'}</div>
      <div class="puntaje-nivel">${puntaje.nivel}</div>
      ${!puntaje.reprobado ? `<div class="puntaje-detalle">${puntaje.obtenido} / ${puntaje.posible} pts</div>` : ''}
      ${puntaje.reprobado ? `<div class="puntaje-detalle">Desvío crítico sin resolver</div>` : ''}
    </div>`;

  return `
    <div class="header">
      <button class="header-back" id="btn-back-to-audit">‹</button>
      <div>
        <div class="header-title">Resumen de Auditoría</div>
        <div class="header-subtitle">${escHtml(state.local.nombre)} · ${state.fecha}</div>
      </div>
    </div>
    <div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:100%"></div></div>

    <div class="main" style="padding-bottom:80px">
      ${puntajeHtml}

      <div class="summary-stats">
        <div class="stat-card stat-green">
          <div class="stat-number">${cumple}</div>
          <div class="stat-label">Cumple</div>
        </div>
        <div class="stat-card stat-red">
          <div class="stat-number">${noCumple}</div>
          <div class="stat-label">No Cumple</div>
        </div>
        <div class="stat-card stat-orange">
          <div class="stat-number">${parcial}</div>
          <div class="stat-label">Parcial</div>
        </div>
        <div class="stat-card stat-blue">
          <div class="stat-number">${noAplica}</div>
          <div class="stat-label">No Aplica</div>
        </div>
      </div>

      ${warnHtml}
      ${desviosHtml}

      <div class="setup-card">
        <h3>Detalle de la visita</h3>
        <p class="text-muted mt-8">🏪 Local: <strong>${escHtml(state.local.nombre)}</strong></p>
        <p class="text-muted mt-8">🏷 Marca: <strong>${state.local.isCausa ? 'Multimarca + Causa' : 'Multimarca'}</strong></p>
        <p class="text-muted mt-8">👤 Auditor: <strong>${escHtml(state.auditor)}</strong></p>
        <p class="text-muted mt-8">📅 Fecha: <strong>${state.fecha}</strong></p>
        <p class="text-muted mt-8">📝 Total de puntos: <strong>${allQs.length}</strong></p>
        ${emailInfo}
      </div>
    </div>

    <div class="nav-footer" style="flex-direction:column;gap:8px">
      ${(() => {
        const cnt = state.categories.flatMap(c => c.questions).filter(q => {
          const v = (state.answers[q.id]?.valor || '').toLowerCase();
          return v.includes('no cumple') || v === 'nocumple' || v.includes('parcial');
        }).length;
        return cnt > 0
          ? `<button class="btn btn-outline" id="btn-ver-incumplimientos-summary" style="width:100%;color:#e4001b;border-color:#fca5a5">⚠ Revisar incumplimientos con acompañante (${cnt})</button>`
          : '';
      })()}
      <div style="display:flex;gap:8px;width:100%">
        <button class="btn btn-outline" id="btn-back-to-audit" style="flex:1">← Revisar</button>
        <button class="btn btn-primary" id="btn-submit" style="flex:2">Enviar ✓</button>
      </div>
    </div>`;
}

// ============================================================
// PANTALLA: SUCCESS
// ============================================================
function renderSuccess() {
  const p = state.lastPuntaje;
  const puntajeHtml = p ? `
    <div class="puntaje-card puntaje-${p.nivelClass}" style="margin:16px 0">
      <div class="puntaje-emoji">${p.nivelEmoji}</div>
      <div class="puntaje-pct">${p.reprobado ? '⛔' : p.pct + '%'}</div>
      <div class="puntaje-nivel">${p.nivel}</div>
      ${!p.reprobado ? `<div class="puntaje-detalle">${p.obtenido} / ${p.posible} pts</div>` : '<div class="puntaje-detalle">Desvío crítico sin resolver</div>'}
    </div>` : '';

  const unconfirmedBanner = state.sendUnconfirmed ? `
    <div style="background:#fff7ed;border:2px solid #f97316;border-radius:12px;padding:16px;margin:12px 0;text-align:left">
      <div style="font-weight:700;color:#c2410c;margin-bottom:6px">⚠ No se pudo confirmar la recepción</div>
      <p style="font-size:0.83rem;color:#92400e;margin:0 0 10px">El servidor no confirmó la llegada. Puede que igual haya llegado, o podés reenviar. El borrador está guardado.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" id="btn-reenviar-audit" style="flex:1;font-size:0.82rem;min-width:100px">Reenviar</button>
        <button class="btn btn-outline" id="btn-export-unconfirmed" style="flex:1;font-size:0.82rem;min-width:100px">Exportar datos</button>
        <button class="btn" id="btn-confirmar-igualmente" style="flex:1;font-size:0.82rem;min-width:100px;border:1px solid #d1d5db;color:#6b7280">Llegó igual</button>
      </div>
    </div>` : `<p class="success-sub">✓ Confirmado en el servidor.</p>`;

  return `
    <div class="screen-success">
      <div class="success-icon">${state.sendUnconfirmed ? '⚠' : '✓'}</div>
      <h1 class="success-title">${state.sendUnconfirmed ? 'Auditoría enviada' : '¡Auditoría enviada!'}</h1>
      ${puntajeHtml}
      ${unconfirmedBanner}
      ${!state.sendUnconfirmed && state.local?.emails ? `<p class="success-sub" style="font-size:0.85rem">📧 Informe enviado a ${escHtml(state.local.emails)}</p>` : ''}
      ${state.desviosRepetidos?.length ? `
        <div style="background:#fff7ed;border:2px solid #fb923c;border-radius:12px;padding:16px;margin:16px 0;text-align:left">
          <div style="font-size:0.95rem;font-weight:700;color:#c2410c;margin-bottom:8px">🔁 Desvíos reiterados (${state.desviosRepetidos.length})</div>
          <p style="font-size:0.8rem;color:#92400e;margin:0 0 10px">Sin resolver en las últimas 3 auditorías:</p>
          ${state.desviosRepetidos.map(d => `<div style="font-size:0.82rem;padding:4px 0;border-bottom:1px solid #fed7aa;color:#1a1a1a;display:flex;justify-content:space-between;align-items:center"><span><strong>${escHtml(d.control)}</strong> <span style="color:#92400e">${escHtml(d.categoria)} › ${escHtml(d.subcategoria)}</span></span><span style="font-size:0.75rem;font-weight:700;color:${d.repeticiones>=2?'#e4001b':'#ea580c'}">${d.repeticiones>=2?'3 auditorías':'2 auditorías'}</span></div>`).join('')}
        </div>` : ''}
      <p class="success-id">ID: ${state.auditId}</p>
      ${!state.sendUnconfirmed ? `<button class="btn btn-primary btn-large" id="btn-new-audit">Nueva Auditoría</button>` : ''}
    </div>`;
}

// ============================================================
// PANTALLA: ERROR
// ============================================================
function renderError() {
  return `
    <div class="error-box">
      <h2>Error</h2>
      <p>${escHtml(state.error)}</p>
      <button class="btn btn-primary mt-16" onclick="init()">Reintentar</button>
    </div>`;
}

// ============================================================
// EVENT LISTENERS
function precargarCalendarioAuditor() {
  if (!state.user || state.calendarioVisitas !== null) return;
  callAPI({ action: 'getCalendario', email: state.user.email, token: state.user.token })
    .then(function(res) {
      if (res.success && res.visitas) {
        state.calendarioVisitas = res.visitas;
        render(); // re-render to show badge
      }
    })
    .catch(function() {});
}

function recargarHistorialSilente() {
  if (!state.user || state.historial !== null) return;
  callAPI({ action: 'getAuditorias', email: state.user.email, token: state.user.token })
    .then(res => {
      // Only store if we got real data; leave null on error so the historial screen loads normally
      if (res.success && res.auditorias && res.auditorias.length > 0) {
        state.historial = res.auditorias;
      }
    })
    .catch(() => {});
}

// ============================================================
function attachListeners() {
  // Login
  on('btn-login-submit', 'click', async () => {
    const email = (document.getElementById('inp-login-email')?.value || '').trim().toLowerCase();
    const pwd   =  document.getElementById('inp-login-pwd')?.value || '';
    const errEl =  document.getElementById('login-error');
    if (!email || !pwd) { if (errEl) errEl.textContent = 'Completá email y contraseña.'; return; }
    const btn = document.getElementById('btn-login-submit');
    if (btn) { btn.disabled = true; btn.textContent = 'Ingresando...'; }
    try {
      const hash = await hashPwd(pwd);
      const res  = await callAPI({ action: 'login', email, hash });
      if (!res.success) {
        if (errEl) errEl.textContent = res.error === 'Contraseña incorrecta' ? 'Contraseña incorrecta.' : res.error === 'Usuario no encontrado' ? 'Usuario no encontrado.' : res.error || 'Error al iniciar sesión.';
        if (btn) { btn.disabled = false; btn.textContent = 'Ingresar'; }
        return;
      }
      const userData = Object.assign({}, res.user, { token: hash });
      if (res.user.primerLogin) {
        state.user = userData;
        setState({ screen: 'change-password' });
      } else {
        saveSession(userData);
        state.user         = userData;
        state.auditor      = userData.nombre;
        state.auditorEmail = userData.email;
        setState({ screen: userData.rol === 'Admin' ? 'admin' : 'welcome', adminTab: 'menu' });
        setTimeout(recargarHistorialSilente, 500);
      }
    } catch(err) {
      if (errEl) errEl.textContent = 'Error de conexión. Intentá de nuevo.';
      if (btn) { btn.disabled = false; btn.textContent = 'Ingresar'; }
    }
  });

  // Enter en campo de contraseña activa login
  const inpLoginPwd = document.getElementById('inp-login-pwd');
  if (inpLoginPwd) inpLoginPwd.addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('btn-login-submit')?.click(); });

  // Olvidé mi contraseña
  on('btn-show-forgot', 'click', () => setState({ loginShowForgot: true }));
  on('btn-forgot-back', 'click', () => setState({ loginShowForgot: false }));
  on('btn-forgot-submit', 'click', async () => {
    const email = (document.getElementById('inp-forgot-email')?.value || '').trim().toLowerCase();
    const msgEl = document.getElementById('forgot-msg');
    if (!email) { if (msgEl) { msgEl.style.color='#ef4444'; msgEl.textContent='Ingresá tu email.'; } return; }
    const btn = document.getElementById('btn-forgot-submit');
    if (btn) { btn.disabled = true; btn.textContent = 'Enviando...'; }
    try {
      const res = await callAPI({ action: 'forgotPassword', email });
      if (res.success) {
        if (msgEl) { msgEl.style.color='#16a34a'; msgEl.textContent='Email enviado. Revisá tu casilla y seguí las instrucciones.'; }
        if (btn) btn.textContent = 'Enviado ✓';
      } else {
        if (msgEl) { msgEl.style.color='#ef4444'; msgEl.textContent = res.error || 'Error al enviar.'; }
        if (btn) { btn.disabled = false; btn.textContent = 'Enviar email'; }
      }
    } catch(e) {
      if (msgEl) { msgEl.style.color='#ef4444'; msgEl.textContent='Error de conexión.'; }
      if (btn) { btn.disabled = false; btn.textContent = 'Enviar email'; }
    }
  });

  // Cambio de contraseña
  on('btn-changepwd-submit', 'click', async () => {
    const pwd1  = document.getElementById('inp-newpwd')?.value  || '';
    const pwd2  = document.getElementById('inp-newpwd2')?.value || '';
    const errEl = document.getElementById('changepwd-error');
    if (pwd1.length < 6) { if (errEl) errEl.textContent = 'La contraseña debe tener al menos 6 caracteres.'; return; }
    if (pwd1 !== pwd2)   { if (errEl) errEl.textContent = 'Las contraseñas no coinciden.'; return; }
    const btn = document.getElementById('btn-changepwd-submit');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
    try {
      const oldHash = state.user.token;
      const newHash = await hashPwd(pwd1);
      const res = await callAPI({ action: 'changePassword', email: state.user.email, oldHash, newHash });
      if (!res.success) {
        if (errEl) errEl.textContent = res.error || 'Error al cambiar la contraseña.';
        if (btn) { btn.disabled = false; btn.textContent = 'Cambiar contraseña'; }
        return;
      }
      const updatedUser = Object.assign({}, state.user, { token: newHash, primerLogin: false });
      saveSession(updatedUser);
      state.user         = updatedUser;
      state.auditor      = updatedUser.nombre;
      state.auditorEmail = updatedUser.email;
      setState({ screen: updatedUser.rol === 'Admin' ? 'admin' : 'welcome', adminTab: 'menu' });
    } catch(err) {
      if (errEl) errEl.textContent = 'Error de conexión. Intentá de nuevo.';
      if (btn) { btn.disabled = false; btn.textContent = 'Cambiar contraseña'; }
    }
  });

  // Logout
  on('btn-logout', 'click', () => {
    if (confirm('¿Cerrar sesión?')) logout();
  });

  // Helpers para recargar datos de admin
  async function recargarDashboard() {
    const tipoSolicitado = state.dashboardTipo || '';
    if (state.dashboardTipoLoaded === tipoSolicitado && state.dashboard) return;
    setState({ dashboardLoading: true, dashboardError: '' });
    try {
      const res = await callAPI({ action: 'getDashboard', email: state.user.email, token: state.user.token, tipo: tipoSolicitado });
      if (res.success) { state.dashboardTipoLoaded = tipoSolicitado; setState({ dashboard: res, dashboardLoading: false }); }
      else setState({ dashboardLoading: false, dashboardError: res.error || 'Error al cargar dashboard' });
    } catch(e) {
      setState({ dashboardLoading: false, dashboardError: 'Error de conexión: ' + e.message });
    }
  }

  async function recargarHistorial() {
    setState({ historialLoading: true, historialError: '' });
    try {
      const res = await callAPI({ action: 'getAuditorias', email: state.user.email, token: state.user.token });
      if (res.success) {
        setState({ historial: res.auditorias || [], historialLoading: false });
      } else {
        setState({ historialLoading: false, historialError: res.error || 'Error al cargar auditorías' });
      }
    } catch(e) {
      setState({ historialLoading: false, historialError: 'Error de conexión: ' + e.message });
    }
  }

  async function recargarUsuarios() {
    state.adminLoading = true; render();
    try {
      const res = await callAPI({ action: 'getUsuarios', adminEmail: state.user.email, adminToken: state.user.token });
      state.adminUsers   = res.usuarios || [];
      state.adminLoading = false;
      state.adminError   = res.success ? '' : (res.error || 'Error al cargar usuarios.');
    } catch(e) { state.adminLoading = false; state.adminError = 'Error de conexión.'; }
    render();
  }
  async function recargarLocales() {
    state.adminLocalesLoading = true; render();
    try {
      const res = await callAPI({ action: 'getLocales', adminEmail: state.user.email, adminToken: state.user.token });
      state.adminLocales        = res.locales || [];
      state.adminLocalesLoading = false;
      state.adminLocalesError   = res.success ? '' : (res.error || 'Error al cargar locales.');
    } catch(e) { state.adminLocalesLoading = false; state.adminLocalesError = 'Error de conexión.'; }
    render();
  }

  // Ir a admin
  on('btn-go-admin',        'click', () => setState({ screen: 'admin', adminTab: 'menu' }));
  on('nav-admin-gestion',   'click', () => setState({ screen: 'admin', adminTab: 'menu' }));

  on('btn-admin-back', 'click', () => {
    if (state.adminTab === 'menu') { setState({ screen: 'welcome' }); return; }
    setState({ adminTab: 'menu', adminShowCreateUser: false, adminShowCreateLocal: false,
               adminSearch: '', adminLocalesSearch: '', adminEditingUserEmail: null, adminEditingLocalIdx: null });
  });

  // Menu cards + bottom nav → usuarios
  async function goToUsuarios() {
    state.screen = 'admin'; state.adminTab = 'usuarios'; state.adminShowCreateUser = false; state.adminEditingUserEmail = null; state.adminSearch = '';
    render();
    const promises = [];
    if (!state.adminUsers.length)  promises.push(recargarUsuarios());
    if (!state.adminLocales.length) promises.push(recargarLocales());
    if (promises.length) await Promise.all(promises);
  }
  async function goToLocales() {
    state.screen = 'admin'; state.adminTab = 'locales'; state.adminShowCreateLocal = false; state.adminEditingLocalIdx = null; state.adminLocalesSearch = '';
    render();
    const promises = [];
    if (!state.adminLocales.length) promises.push(recargarLocales());
    if (!state.adminUsers.length)   promises.push(recargarUsuarios());
    if (promises.length) await Promise.all(promises);
  }

  on('btn-admin-go-usuarios',    'click', goToUsuarios);
  on('btn-admin-go-locales',     'click', goToLocales);
  on('btn-admin-go-calendario',  'click', goToCalendario);
  on('btn-admin-go-preguntas',   'click', goToPreguntas);
  on('btn-admin-recalcular', 'click', async function() {
    if (!confirm('Se van a recalcular los puntajes de TODAS las auditorías del historial.\n\nPuede tardar varios minutos. ¿Continuar?')) return;
    const btn = document.getElementById('btn-admin-recalcular');
    if (btn) { btn.disabled = true; btn.style.opacity = '0.5'; btn.textContent = 'Recalculando... no cierres la app'; }
    const u = state.user;
    try {
      const res = await fetch(CONFIG.appsScriptURL
        + '?action=recalcularBatch&adminEmail=' + encodeURIComponent(u.email)
        + '&adminToken=' + encodeURIComponent(u.token));
      const data = await res.json();
      if (data.success) {
        alert('Listo: ' + data.auditoriasActualizadas + ' auditorías actualizadas.');
        state.historial = null;
        state.historialDetalleCache = {};
        state.dashboard = null;
      } else {
        alert('Error: ' + (data.error || 'desconocido'));
      }
    } catch (err) {
      alert('Error de conexión: ' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.style.opacity = '1'; btn.textContent = '↻ Recalcular puntajes de todas las auditorías'; }
    }
  });
  on('nav-admin-inicio',       'click', () => setState({ screen: 'admin', adminTab: 'menu', adminShowCreateUser: false, adminShowCreateLocal: false }));
  on('nav-admin-dashboard',    'click', async () => {
    setState({ screen: 'dashboard' });
    if (!state.dashboard) await recargarDashboard();
  });
  on('nav-user-dashboard',     'click', async () => {
    setState({ screen: 'dashboard' });
    if (!state.dashboard) await recargarDashboard();
  });
  on('nav-user-ranking', 'click', async () => {
    setState({ screen: 'ranking' });
    if (!state.dashboard) await recargarDashboard();
  });
  on('nav-admin-usuarios',     'click', goToUsuarios);
  on('nav-admin-locales',      'click', goToLocales);
  on('nav-admin-auditoria',    'click', () => setState({ screen: 'setup' }));
  on('nav-user-inicio',        'click', () => setState({ screen: 'welcome' }));
  on('nav-user-auditoria',     'click', () => setState({ screen: 'setup' }));
  on('nav-user-historial',     'click', async () => {
    setState({ screen: 'historial', historialDetalle: null });
    if (!state.historial) await recargarHistorial();
  });

  // ── Calendario nav buttons ──
  async function goToCalendario() {
    setState({ screen: 'calendario', calendarioDiaSeleccionado: null });
    const needsVisitas = !state.calendarioVisitas;
    const needsUsuarios = state.user.rol === 'Admin' && !state.adminUsers.length;
    if (needsVisitas || needsUsuarios) {
      state.calendarioLoading = true; render();
      try {
        const calls = [callAPI({ action: 'getCalendario', email: state.user.email, token: state.user.token })];
        if (needsUsuarios) calls.push(callAPI({ action: 'getUsuarios', adminEmail: state.user.email, adminToken: state.user.token }));
        const [resC, resU] = await Promise.all(calls);
        state.calendarioVisitas = resC.success ? (resC.visitas || []) : [];
        state.calendarioError   = resC.success ? '' : (resC.error || 'Error al cargar calendario');
        if (resU) state.adminUsers = resU.usuarios || [];
      } catch(e) {
        state.calendarioVisitas = [];
        state.calendarioError   = 'Error de conexión: ' + e.message;
      }
      state.calendarioLoading = false;
      render();
    }
  }
  // ── goToPreguntas ──
  async function goToPreguntas() {
    setState({ screen: 'admin', adminTab: 'preguntas', adminEditingPregunta: null, adminPreguntasMsg: '' });
    if (!state.adminConfig) {
      (async () => {
        try {
          const cfgRes = await callAPI({ action: 'getConfig', adminEmail: state.user.email, adminToken: state.user.token });
          if (cfgRes.success) setState({ adminConfig: cfgRes });
        } catch(e) {}
      })();
    }
    if (!state.adminPreguntas) {
      state.adminPreguntasLoading = true; render();
      try {
        const res = await callAPI({ action: 'getPreguntas', email: state.user.email, token: state.user.token });
        state.adminPreguntas        = res.success ? (res.preguntas || []) : [];
        state.adminPreguntasError   = res.success ? '' : (res.error || 'Error al cargar preguntas');
      } catch(e) {
        state.adminPreguntas      = [];
        state.adminPreguntasError = 'Error de conexión: ' + e.message;
      }
      state.adminPreguntasLoading = false;
      render();
    }
  }

  on('btn-preguntas-back', 'click', function() {
    if (state.adminEditingPregunta !== null) {
      state.adminEditingPregunta = null; render();
    } else {
      setState({ screen: 'admin', adminTab: 'menu' });
    }
  });

  on('btn-config-umbral-save', 'click', async () => {
    const val = parseFloat(document.getElementById('inp-config-umbral')?.value || '');
    if (isNaN(val) || val < 0 || val > 100) { alert('Ingresá un valor entre 0 y 100.'); return; }
    const btn = document.getElementById('btn-config-umbral-save');
    if (btn) { btn.disabled = true; btn.textContent = '...'; }
    try {
      const res = await callAPI({ action: 'saveConfig', adminEmail: state.user.email, adminToken: state.user.token,
        clave: 'umbral_criticos_pct', valor: String(val) });
      if (res.success) {
        state.adminConfig = { ...state.adminConfig, umbral_criticos_pct: val };
        setState({ adminConfigLoading: false });
        alert('Configuración guardada.');
      } else {
        alert(res.error || 'Error al guardar.');
      }
    } catch(e) { alert('Error de conexión.'); }
    if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; }
  });

  on('btn-pregunta-nueva', 'click', function() {
    state.adminEditingPregunta = { marca:'Multimarca', categoria:'', subcategoria:'', control:'', importancia:'Media', explicacion:'', pregunta:'', imagen:'', tipoRespuesta:'radio', explicacionDetallada:'', validacion:'', cumpleRangos:[{min:'',max:''}], parcialRangos:[{min:'',max:''}] };
    state.adminPreguntasMsg = ''; state.adminPreguntasError = '';
    render();
  });

  // Click en fila de pregunta → editar
  document.querySelectorAll('[data-pregunta-row]').forEach(function(el) {
    el.addEventListener('click', function() {
      const row = parseInt(el.dataset.preguntaRow, 10);
      const p = (state.adminPreguntas || []).find(function(x) { return x.rowIndex === row; });
      if (p) { state.adminEditingPregunta = Object.assign({}, p); state.adminPreguntasMsg = ''; state.adminPreguntasError = ''; render(); }
    });
  });

  // Helper: leer rangos actuales del DOM (inputs indexados)
  function readRangosFromDOM() {
    var cumpleRangos = [], parcialRangos = [], i = 0;
    while (document.getElementById('pf-cumple-min-' + i)) {
      cumpleRangos.push({ min: document.getElementById('pf-cumple-min-' + i).value, max: document.getElementById('pf-cumple-max-' + i).value });
      i++;
    }
    i = 0;
    while (document.getElementById('pf-parcial-min-' + i)) {
      parcialRangos.push({ min: document.getElementById('pf-parcial-min-' + i).value, max: document.getElementById('pf-parcial-max-' + i).value });
      i++;
    }
    return { cumpleRangos: cumpleRangos.length ? cumpleRangos : [{min:'',max:''}], parcialRangos: parcialRangos.length ? parcialRangos : [{min:'',max:''}] };
  }

  // Botones + / × para rangos de cumple/parcial
  on('btn-cumple-add', 'click', function() {
    var d = readRangosFromDOM();
    state.adminEditingPregunta = Object.assign({}, state.adminEditingPregunta, { cumpleRangos: d.cumpleRangos.concat([{min:'',max:''}]), parcialRangos: d.parcialRangos });
    render();
  });
  on('btn-parcial-add', 'click', function() {
    var d = readRangosFromDOM();
    state.adminEditingPregunta = Object.assign({}, state.adminEditingPregunta, { cumpleRangos: d.cumpleRangos, parcialRangos: d.parcialRangos.concat([{min:'',max:''}]) });
    render();
  });
  document.querySelectorAll('[data-del-pf-cumple]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var idx = parseInt(btn.dataset.delPfCumple, 10);
      var d = readRangosFromDOM();
      state.adminEditingPregunta = Object.assign({}, state.adminEditingPregunta, { cumpleRangos: d.cumpleRangos.filter(function(_,i){return i!==idx;}), parcialRangos: d.parcialRangos });
      render();
    });
  });
  document.querySelectorAll('[data-del-pf-parcial]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var idx = parseInt(btn.dataset.delPfParcial, 10);
      var d = readRangosFromDOM();
      state.adminEditingPregunta = Object.assign({}, state.adminEditingPregunta, { cumpleRangos: d.cumpleRangos, parcialRangos: d.parcialRangos.filter(function(_,i){return i!==idx;}) });
      render();
    });
  });

  // Guardar pregunta (nueva o edición)
  on('btn-pf-guardar', 'click', async function() {
    const p = state.adminEditingPregunta;
    if (!p) return;
    const marca   = (document.getElementById('pf-marca')?.value || '').trim();
    const cat     = (document.getElementById('pf-categoria')?.value || '').trim();
    const control = (document.getElementById('pf-control')?.value || '').trim();
    const impor   = (document.getElementById('pf-importancia')?.value || '').trim();
    const tipoBase = (document.getElementById('pf-tipo')?.value || 'radio').trim();
    const errEl = document.getElementById('cal-add-error');
    if (!marca || !cat || !control) {
      state.adminPreguntasError = 'Completá los campos obligatorios (*)'; render(); return;
    }
    // Construir tipoRespuesta final
    let tipoFinal = tipoBase;
    if (tipoBase === 'radio_custom') {
      const opts = (document.getElementById('pf-opciones')?.value || '').trim();
      tipoFinal = opts ? 'radio:' + opts : 'radio';
    }
    // Construir validacion para numero
    let validacion = p.validacion || '';
    if (tipoBase === 'numero') {
      const { cumpleRangos: cRangos, parcialRangos: pRangos } = readRangosFromDOM();
      const naOk = document.getElementById('pf-allow-na')?.checked;
      let v = 'numero';
      cRangos.forEach(function(r) { if (r.min !== '' || r.max !== '') v += '|C:' + (r.min||'*') + ':' + (r.max||'*'); });
      pRangos.forEach(function(r) { if (r.min !== '' && r.max !== '') v += '|P:' + r.min + ':' + r.max; });
      if (naOk) v += '|NA';
      validacion = v;
    }
    if (tipoBase === 'fecha') validacion = 'fecha' + (document.getElementById('pf-allow-na')?.checked ? '|NA' : '');
    const params = {
      action:   p.rowIndex ? 'editPregunta' : 'addPregunta',
      email:    state.user.email,
      token:    state.user.token,
      rowIndex: p.rowIndex || '',
      marca:    marca,
      categoria:    cat,
      subcategoria: (document.getElementById('pf-subcategoria')?.value || '').trim(),
      control:      control,
      importancia:  impor,
      explicacion:  (document.getElementById('pf-explicacion')?.value || '').trim(),
      pregunta:     p.pregunta || '',
      imagen:       (document.getElementById('pf-imagen')?.value || '').trim(),
      tipoRespuesta: tipoFinal,
      explicacionDetallada: (document.getElementById('pf-expl-det')?.value || '').trim(),
      validacion:   validacion,
    };
    state.adminPreguntasSaving = true; state.adminPreguntasError = ''; render();
    try {
      const res = await callAPI(params);
      if (res.success) {
        state.adminPreguntas = null; // forzar recarga
        state.adminEditingPregunta = null;
        state.adminPreguntasMsg = p.rowIndex ? 'Pregunta actualizada.' : 'Pregunta agregada.';
        await goToPreguntas();
      } else {
        state.adminPreguntasError = res.error || 'Error al guardar';
      }
    } catch(e) { state.adminPreguntasError = 'Error de conexión: ' + e.message; }
    state.adminPreguntasSaving = false; render();
  });

  // Borrar pregunta
  on('btn-pf-borrar', 'click', async function() {
    const p = state.adminEditingPregunta;
    if (!p || !p.rowIndex) return;
    if (!confirm('¿Borrar la pregunta "' + p.control + '"? Esta acción no se puede deshacer.')) return;
    state.adminPreguntasSaving = true; render();
    try {
      const res = await callAPI({ action: 'deletePregunta', email: state.user.email, token: state.user.token, rowIndex: p.rowIndex });
      if (res.success) {
        state.adminPreguntas = null;
        state.adminEditingPregunta = null;
        state.adminPreguntasMsg = 'Pregunta eliminada.';
        await goToPreguntas();
      } else {
        state.adminPreguntasError = res.error || 'Error al borrar';
        state.adminPreguntasSaving = false; render();
      }
    } catch(e) { state.adminPreguntasError = 'Error de conexión: ' + e.message; state.adminPreguntasSaving = false; render(); }
  });

  on('btn-pf-cancelar', 'click', function() { state.adminEditingPregunta = null; render(); });

  // Filtros lista
  const pfFilMarca = document.getElementById('pf-fil-marca');
  if (pfFilMarca) pfFilMarca.addEventListener('change', function() { state.adminPreguntasMarca = this.value; render(); });
  const pfFilCat = document.getElementById('pf-fil-cat');
  if (pfFilCat) pfFilCat.addEventListener('change', function() { state.adminPreguntasCat = this.value; render(); });
  const pfSearch = document.getElementById('pf-search');
  if (pfSearch) pfSearch.addEventListener('input', function() {
    const val = this.value;
    const pos = this.selectionStart;
    state.adminPreguntasSearch = val;
    render();
    const newEl = document.getElementById('pf-search');
    if (newEl) { newEl.focus(); newEl.setSelectionRange(pos, pos); }
  });

  // Categoría → actualizar datalist de subcategoría sin re-render
  const pfCat = document.getElementById('pf-categoria');
  if (pfCat) pfCat.addEventListener('input', function() {
    const dl = document.getElementById('pf-subcats-list');
    if (!dl || !window.__subcatMap) return;
    const subcats = window.__subcatMap[this.value] || [];
    dl.innerHTML = subcats.map(function(s) { return '<option value="' + s.replace(/"/g,'&quot;') + '">'; }).join('');
  });

  // Tipo respuesta → re-render para mostrar/ocultar campos
  const pfTipo = document.getElementById('pf-tipo');
  if (pfTipo) pfTipo.addEventListener('change', function() {
    if (state.adminEditingPregunta) {
      const { cumpleRangos, parcialRangos } = readRangosFromDOM();
      state.adminEditingPregunta = Object.assign({}, state.adminEditingPregunta, {
        tipoRespuesta: this.value === 'radio_custom' ? 'radio:' : this.value,
        categoria: document.getElementById('pf-categoria')?.value || state.adminEditingPregunta.categoria,
        subcategoria: document.getElementById('pf-subcategoria')?.value || state.adminEditingPregunta.subcategoria,
        control: document.getElementById('pf-control')?.value || state.adminEditingPregunta.control,
        importancia: document.getElementById('pf-importancia')?.value || state.adminEditingPregunta.importancia,
        explicacion: document.getElementById('pf-explicacion')?.value || state.adminEditingPregunta.explicacion,
        explicacionDetallada: document.getElementById('pf-expl-det')?.value || state.adminEditingPregunta.explicacionDetallada,
        imagen: document.getElementById('pf-imagen')?.value || state.adminEditingPregunta.imagen,
        marca: document.getElementById('pf-marca')?.value || state.adminEditingPregunta.marca,
        cumpleRangos, parcialRangos,
      });
      render();
    }
  });

  // Botón ? en preguntas de auditoría
  document.querySelectorAll('.btn-q-help').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      state.helpModalQid = btn.dataset.qid;
      render();
    });
  });

  // Botón REVISAR en preguntas de auditoría
  document.querySelectorAll('.btn-q-revisar').forEach(btn => {
    btn.addEventListener('click', async () => {
      const qid = btn.dataset.qid;
      // Cargar la lista ANTES de abrir, así el modal se dibuja una sola vez
      await cargarUsuariosBasico();
      setState({ revisarModalQid: qid, revisarDest: '', revisarComent: '', revisarMsg: '' });
    });
  });

  on('btn-revisar-close', 'click', () => setState({ revisarModalQid: null, revisarMsg: '' }));

  const selDest = document.getElementById('sel-revisar-dest');
  if (selDest) selDest.addEventListener('change', () => { state.revisarDest = selDest.value; });

  const inpComent = document.getElementById('inp-revisar-coment');
  if (inpComent) inpComent.addEventListener('input', () => { state.revisarComent = inpComent.value; });

  on('btn-revisar-enviar', 'click', async () => {
    if (state.revisarEnviando) return;
    const dest = (document.getElementById('sel-revisar-dest')?.value || '').trim();
    const coment = (document.getElementById('inp-revisar-coment')?.value || '').trim();
    if (!dest)   { setState({ revisarMsg: '✕ Elegí a quién enviarle la consulta.' }); return; }
    if (!coment) { setState({ revisarMsg: '✕ Escribí tu comentario.' }); return; }

    const q = state.categories ? state.categories.flatMap(c => c.questions).find(qq => qq.id === state.revisarModalQid) : null;
    state.revisarComent = coment;
    setState({ revisarEnviando: true, revisarMsg: '' });

    // Apps Script responde con un redirect a otro dominio que el navegador no
    // puede leer, así que un fetch normal queda colgado. Con `no-cors` la
    // promesa resuelve cuando la petición se completa. Es el mismo criterio
    // que usa submitAudit para enviar las auditorías.
    const ctrl = new AbortController();
    const timeoutId = setTimeout(function() { ctrl.abort(); }, 25000);

    try {
      await fetch(CONFIG.appsScriptURL, {
        method: 'POST',
        mode:   'no-cors',
        body: JSON.stringify({
          action:       'revisarPregunta',
          email:        state.user.email,
          token:        state.user.token,
          destinatario: dest,
          control:      q ? q.control : '',
          categoria:    q ? q.categoria : '',
          subcategoria: q ? q.subcategoria : '',
          importancia:  q ? q.importancia : '',
          pregunta:     q ? q.pregunta : '',
          explicacion:  q ? q.explicacion : '',
          local:        state.local ? state.local.nombre : '',
          comentario:   coment,
        }),
        signal: ctrl.signal,
      });
      clearTimeout(timeoutId);
      setState({
        revisarEnviando: false,
        revisarComent:   '',
        revisarDest:     '',
        revisarMsg:      '✓ Consulta enviada a ' + dest,
      });
      setTimeout(function() {
        if (state.revisarMsg && state.revisarMsg.indexOf('✓') === 0) {
          setState({ revisarModalQid: null, revisarMsg: '' });
        }
      }, 2000);
    } catch (e) {
      clearTimeout(timeoutId);
      const msg = (e && e.name === 'AbortError')
        ? '✕ La consulta tardó demasiado. Revisá tu conexión y probá de nuevo.'
        : '✕ No se pudo enviar. Revisá tu conexión.';
      setState({ revisarEnviando: false, revisarMsg: msg });
    }
  });

  on('nav-admin-ranking', 'click', async () => {
    setState({ screen: 'ranking' });
    if (!state.dashboard) await recargarDashboard();
  });
  on('btn-ranking-refresh', 'click', async () => { state.dashboardTipoLoaded = null; await recargarDashboard(); });
  // Cerrar modal del día
  on('btn-cal-modal-close', 'click', () => { state.calendarioDiaSeleccionado = null; state.calEditandoVisita = null; render(); });

  // Mostrar/ocultar el local según el motivo
  const selMotivo = document.getElementById('sel-cal-motivo');
  if (selMotivo) {
    const aplicarVisibilidadLocal = function() {
      const wrap = document.getElementById('cal-local-wrap');
      if (wrap) wrap.style.display = selMotivo.value === 'Franco' ? 'none' : '';
    };
    selMotivo.addEventListener('change', aplicarVisibilidadLocal);
    aplicarVisibilidadLocal();   // estado inicial
  }

  const backdrop = document.getElementById('cal-modal-backdrop');
  if (backdrop) backdrop.addEventListener('click', function(e) { if (e.target === backdrop) { state.calendarioDiaSeleccionado = null; state.calEditandoVisita = null; render(); } });
  on('nav-user-calendario',    'click', goToCalendario);

  // Navegación prev/next mes
  on('btn-cal-prev-mes', 'click', () => {
    let m = state.calendarioMes, a = state.calendarioAnio;
    if (m === 0) { m = 11; a--; } else { m--; }
    setState({ calendarioMes: m, calendarioAnio: a, calendarioDiaSeleccionado: null });
  });
  on('btn-cal-next-mes', 'click', () => {
    let m = state.calendarioMes, a = state.calendarioAnio;
    if (m === 11) { m = 0; a++; } else { m++; }
    setState({ calendarioMes: m, calendarioAnio: a, calendarioDiaSeleccionado: null });
  });

  // Click en celda del grid
  // Tab selector en calendario admin
  document.querySelectorAll('[data-cal-tab]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      state.calendarioTab = btn.dataset.calTab;
      state.calendarioDiaSeleccionado = null;
      render();
    });
  });

  document.querySelectorAll('[data-cal-dia]').forEach(el => {
    el.addEventListener('click', () => {
      const dia = el.dataset.calDia;
      const current = state.calendarioDiaSeleccionado;
      state.calendarioDiaSeleccionado = (current === dia) ? null : dia;
      render();
    });
  });

  // Agregar visita
  on('btn-cal-agregar', 'click', async () => {
    const motivo  = document.getElementById('sel-cal-motivo')?.value  || 'Auditoria';
    const esFranco = motivo === 'Franco';
    // En Franco no se pide local; se guarda 'Franco' para que la hoja quede legible
    const local   = esFranco ? 'Franco' : (document.getElementById('sel-cal-local')?.value || '');
    const auditor = document.getElementById('sel-cal-auditor')?.value || '';
    const errEl   = document.getElementById('cal-add-error');

    if (!esFranco && !local) { if (errEl) errEl.textContent = 'Seleccioná un local.';   return; }
    if (!auditor)            { if (errEl) errEl.textContent = 'Seleccioná un auditor.'; return; }
    if (!state.calendarioDiaSeleccionado) { if (errEl) errEl.textContent = 'Seleccioná un día.'; return; }

    // ── Validación de conflictos ──
    const delDia = (state.calendarioVisitas || []).filter(function(v) {
      return v.fecha === state.calendarioDiaSeleccionado
        && String(v.auditorEmail || '').toLowerCase() === auditor.toLowerCase();
    });

    if (esFranco && delDia.length) {
      if (errEl) errEl.textContent = 'Este auditor ya tiene algo asignado ese día.';
      return;
    }
    if (!esFranco && delDia.some(function(v) { return v.turno === 'Franco'; })) {
      if (errEl) errEl.textContent = 'Este auditor tiene franco ese día.';
      return;
    }
    if (delDia.some(function(v) { return v.turno === motivo && v.local === local; })) {
      if (errEl) errEl.textContent = 'Esa visita ya está cargada.';
      return;
    }

    if (errEl) errEl.textContent = '';
    const btn = document.getElementById('btn-cal-agregar');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
    try {
      const res = await callAPI({
        action:       'agregarVisita',
        adminEmail:   state.user.email,
        adminToken:   state.user.token,
        fecha:        state.calendarioDiaSeleccionado,
        turno:        motivo,          // ← el backend sigue llamándolo `turno`
        local,
        auditorEmail: auditor,
      });
      if (res.success) {
        state.calendarioVisitas = null; // forzar recarga
        state.calendarioDiaSeleccionado = null;
        await goToCalendario();
      } else {
        if (errEl) errEl.textContent = res.error || 'Error al agregar.';
        if (btn) { btn.disabled = false; btn.textContent = 'Agregar visita'; }
      }
    } catch(e) {
      if (errEl) errEl.textContent = 'Error de conexión.';
      if (btn) { btn.disabled = false; btn.textContent = 'Agregar visita'; }
    }
  });

  // Editar visita existente del calendario
  document.querySelectorAll('[data-cal-editar]').forEach(btn => {
    btn.addEventListener('click', () => {
      setState({ calEditandoVisita: btn.dataset.calEditar });
    });
  });

  on('btn-cal-cancelar-edit', 'click', () => setState({ calEditandoVisita: null }));

  on('btn-cal-guardar-edit', 'click', async () => {
    const vid = state.calEditandoVisita;
    if (!vid) return;
    const motivo  = document.getElementById('sel-cal-motivo')?.value || 'Auditoria';
    const esFranco = motivo === 'Franco';
    const local   = esFranco ? 'Franco' : (document.getElementById('sel-cal-local')?.value || '');
    const auditor = document.getElementById('sel-cal-auditor')?.value || '';
    const fecha   = document.getElementById('inp-cal-fecha')?.value || '';
    const errEl   = document.getElementById('cal-add-error');

    if (!esFranco && !local) { if (errEl) errEl.textContent = 'Seleccioná un local.';   return; }
    if (!auditor)            { if (errEl) errEl.textContent = 'Seleccioná un auditor.'; return; }
    if (!fecha)              { if (errEl) errEl.textContent = 'Elegí una fecha.';       return; }

    const btnG = document.getElementById('btn-cal-guardar-edit');
    if (btnG) { btnG.disabled = true; btnG.textContent = 'Guardando...'; }
    try {
      const res = await callAPI({
        action:       'editarVisita',
        adminEmail:   state.user.email,
        adminToken:   state.user.token,
        visitaId:     vid,
        fecha:        fecha,
        turno:        motivo,
        local:        local,
        auditorEmail: auditor,
      });
      if (res.success) {
        state.calendarioVisitas = null;
        state.calEditandoVisita = null;
        state.calendarioDiaSeleccionado = null;
        await goToCalendario();
      } else {
        if (errEl) errEl.textContent = res.error || 'Error al guardar.';
        if (btnG) { btnG.disabled = false; btnG.textContent = 'Guardar cambios'; }
      }
    } catch (e) {
      if (errEl) errEl.textContent = 'Error de conexión.';
      if (btnG) { btnG.disabled = false; btnG.textContent = 'Guardar cambios'; }
    }
  });

  // Toggle filtro visitas proximas/pasadas
  document.querySelectorAll('[data-cal-filtro]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      state.calendarioVisitasFiltro = btn.dataset.calFiltro;
      render();
    });
  });

  // Marcar visita como Realizada
  document.querySelectorAll('[data-cal-realizar]').forEach(function(btn) {
    btn.addEventListener('click', async function() {
      const visitaId = btn.dataset.calRealizar;
      btn.disabled = true; btn.textContent = '…';
      try {
        const res = await callAPI({
          action:     'marcarVisitaRealizada',
          adminEmail: state.user.email,
          adminToken: state.user.token,
          visitaId,
        });
        if (res.success) {
          state.calendarioVisitas = null;
          await goToCalendario();
        } else {
          alert(res.error || 'Error al actualizar.');
          btn.disabled = false; btn.textContent = '✓ Realizada';
        }
      } catch(e) {
        alert('Error de conexión.');
        btn.disabled = false; btn.textContent = '✓ Realizada';
      }
    });
  });

  // Borrar visita
  document.querySelectorAll('[data-cal-borrar]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const visitaId = btn.dataset.calBorrar;
      if (!confirm('¿Borrar esta visita?')) return;
      btn.disabled = true;
      try {
        const res = await callAPI({
          action:     'borrarVisita',
          adminEmail: state.user.email,
          adminToken: state.user.token,
          visitaId,
        });
        if (res.success) {
          state.calendarioVisitas = null;
          await goToCalendario();
        } else {
          alert(res.error || 'Error al borrar.');
          btn.disabled = false;
        }
      } catch(e) {
        alert('Error de conexión.');
        btn.disabled = false;
      }
    });
  });

  // Ver fallas anteriores (acordeón auditor)
  document.querySelectorAll('[data-cal-fallas-local]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const local    = btn.dataset.calFallasLocal;
      const visitaId = btn.dataset.calFallasVisita;
      if (state.calendarioFallas[local]) {
        // Ocultar si ya está cargado
        const newFallas = Object.assign({}, state.calendarioFallas);
        delete newFallas[local];
        state.calendarioFallas = newFallas;
        render();
        return;
      }
      state.calendarioFallasCargando = Object.assign({}, state.calendarioFallasCargando, { [visitaId]: true });
      render();
      try {
        const res = await callAPI({ action: 'getLocalFallas', email: state.user.email, token: state.user.token, local });
        state.calendarioFallas = Object.assign({}, state.calendarioFallas, { [local]: res.success ? (res.auditorias || []) : [] });
      } catch(e) {
        state.calendarioFallas = Object.assign({}, state.calendarioFallas, { [local]: [] });
      }
      const newCargando = Object.assign({}, state.calendarioFallasCargando);
      delete newCargando[visitaId];
      state.calendarioFallasCargando = newCargando;
      render();
    });
  });

  // New user / new local toggle
  on('btn-admin-new-user', 'click', async () => {
    setState({ adminShowCreateUser: true });
    if (!state.adminLocales.length) await recargarLocales();
  });
  on('btn-admin-cancel-create', 'click', () => setState({ adminShowCreateUser: false }));
  on('btn-admin-new-local', 'click', () => setState({ adminShowCreateLocal: true }));
  on('btn-admin-cancel-create-loc', 'click', () => setState({ adminShowCreateLocal: false }));

  // Buscadores — restaurar foco después del render para no interrumpir la escritura
  const inpSearch = document.getElementById('inp-admin-search');
  if (inpSearch) inpSearch.addEventListener('input', () => {
    const val = inpSearch.value; const pos = inpSearch.selectionStart;
    state.adminSearch = val; render();
    const el = document.getElementById('inp-admin-search');
    if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch(e){} }
  });
  const inpLocSearch = document.getElementById('inp-locales-search');
  if (inpLocSearch) inpLocSearch.addEventListener('input', () => {
    const val = inpLocSearch.value; const pos = inpLocSearch.selectionStart;
    state.adminLocalesSearch = val; render();
    const el = document.getElementById('inp-locales-search');
    if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch(e){} }
  });

  // Admin: crear usuario
  on('btn-admin-create', 'click', async () => {
    const nombre  = (document.getElementById('inp-admin-nombre')?.value  || '').trim();
    const email   = (document.getElementById('inp-admin-email')?.value   || '').trim().toLowerCase();
    const rol     =  document.getElementById('sel-admin-rol')?.value     || 'Auditor';
    const locales = getSelectedLocalesFromDOM();
    const viaticos = document.getElementById('chk-admin-viaticos')?.checked ? 'true' : 'false';
    const errEl   =  document.getElementById('admin-create-error');
    if (!nombre || !email) { if (errEl) { errEl.style.color='#ef4444'; errEl.textContent = 'Completá nombre y email.'; } return; }
    const btn = document.getElementById('btn-admin-create');
    if (btn) { btn.disabled = true; btn.textContent = 'Creando...'; }
    try {
      const res = await callAPI({ action: 'crearUsuario', adminEmail: state.user.email, adminToken: state.user.token, nombre, email, rol, locales, viaticos });
      if (res.success) {
        if (errEl) { errEl.style.color = '#16a34a'; errEl.textContent = 'Usuario creado. Se envió un email con la contraseña temporal.'; }
        document.getElementById('inp-admin-nombre').value  = '';
        document.getElementById('inp-admin-email').value   = '';
        document.getElementById('inp-admin-locales').value = '';
        const chkViat = document.getElementById('chk-admin-viaticos');
        if (chkViat) chkViat.checked = false;
        await recargarUsuarios();
      } else {
        if (errEl) { errEl.style.color = '#ef4444'; errEl.textContent = res.error || 'Error al crear usuario.'; }
        if (btn) { btn.disabled = false; btn.textContent = 'Crear y enviar email'; }
        render();
      }
    } catch(e) {
      if (errEl) { errEl.style.color = '#ef4444'; errEl.textContent = 'Error de conexión.'; }
      if (btn) { btn.disabled = false; btn.textContent = 'Crear y enviar email'; }
      render();
    }
  });

  // Admin: acciones por usuario
  document.querySelectorAll('[data-admin-action]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const action      = btn.dataset.adminAction;
      const targetEmail = btn.dataset.email;
      if (action === 'expand') {
        const already = state.adminExpandedUserEmail === targetEmail;
        state.adminExpandedUserEmail = already ? null : targetEmail;
        state.adminEditingUserEmail = null; render();
      } else if (action === 'edit-open') {
        state.adminEditingUserEmail = targetEmail; state.adminExpandedUserEmail = null; render();
        if (!state.adminLocales.length) recargarLocales();
      } else if (action === 'edit-cancel') {
        state.adminEditingUserEmail = null; state.adminExpandedUserEmail = targetEmail; render();
      } else if (action === 'edit-save') {
        const nombre  = (document.getElementById('edit-usr-nombre')?.value || '').trim();
        const rol     =  document.getElementById('edit-usr-rol')?.value    || '';
        const locales = getSelectedLocalesFromDOM();
        const viaticos = document.getElementById('edit-usr-viaticos')?.checked ? 'true' : 'false';
        const errEl   =  document.getElementById('edit-usr-error');
        if (!nombre) { if (errEl) errEl.textContent = 'El nombre no puede estar vacío.'; return; }
        btn.disabled = true;
        try {
          const res = await callAPI({ action: 'editarUsuario', adminEmail: state.user.email, adminToken: state.user.token, targetEmail, nombre, rol, locales, viaticos });
          if (res.success) { state.adminEditingUserEmail = null; await recargarUsuarios(); }
          else { if (errEl) errEl.textContent = res.error || 'Error.'; btn.disabled = false; }
        } catch(e) { if (errEl) errEl.textContent = 'Error de conexión.'; btn.disabled = false; }
      } else if (action === 'reset') {
        if (!confirm('¿Resetear la contraseña de ' + targetEmail + '? Se le enviará un email.')) return;
        btn.disabled = true;
        try {
          const res = await callAPI({ action: 'resetPassword', adminEmail: state.user.email, adminToken: state.user.token, targetEmail });
          alert(res.success ? 'Contraseña reseteada y email enviado.' : res.error || 'Error.');
        } catch(e) { alert('Error de conexión.'); }
        btn.disabled = false;
      } else if (action === 'baja') {
        if (!confirm('¿Dar de baja a ' + targetEmail + '?')) return;
        btn.disabled = true;
        try {
          const res = await callAPI({ action: 'darDeBaja', adminEmail: state.user.email, adminToken: state.user.token, targetEmail });
          if (res.success) await recargarUsuarios();
          else { alert(res.error || 'Error.'); btn.disabled = false; }
        } catch(e) { alert('Error de conexión.'); btn.disabled = false; }
      } else if (action === 'reactivar') {
        btn.disabled = true;
        try {
          const res = await callAPI({ action: 'reactivarUsuario', adminEmail: state.user.email, adminToken: state.user.token, targetEmail });
          if (res.success) await recargarUsuarios();
          else { alert(res.error || 'Error.'); btn.disabled = false; }
        } catch(e) { alert('Error de conexión.'); btn.disabled = false; }
      }
    });
  });

  // Admin: crear local
  on('btn-loc-create', 'click', async () => {
    const nombre  = (document.getElementById('inp-loc-nombre')?.value  || '').trim();
    const isCausa =  document.getElementById('sel-loc-causa')?.value   || 'false';
    const emails  = (document.getElementById('inp-loc-emails')?.value  || '').trim();
    const errEl   =  document.getElementById('admin-loc-create-error');
    if (!nombre) { if (errEl) { errEl.style.color='#ef4444'; errEl.textContent = 'Ingresá el nombre del local.'; } return; }
    const btn = document.getElementById('btn-loc-create');
    if (btn) { btn.disabled = true; btn.textContent = 'Agregando...'; }
    try {
      const res = await callAPI({ action: 'crearLocal', adminEmail: state.user.email, adminToken: state.user.token, nombre, isCausa, emails });
      if (res.success) {
        document.getElementById('inp-loc-nombre').value = '';
        document.getElementById('inp-loc-emails').value = '';
        await recargarLocales();
      } else {
        if (errEl) { errEl.style.color='#ef4444'; errEl.textContent = res.error || 'Error.'; }
        if (btn) { btn.disabled = false; btn.textContent = 'Agregar local'; }
        render();
      }
    } catch(e) {
      if (errEl) { errEl.style.color='#ef4444'; errEl.textContent = 'Error de conexión.'; }
      if (btn) { btn.disabled = false; btn.textContent = 'Agregar local'; }
      render();
    }
  });

  // Admin: acciones por local
  document.querySelectorAll('[data-loc-action]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const action = btn.dataset.locAction;
      const idx    = parseInt(btn.dataset.idx);
      if (action === 'add-email-open') {
        state.adminAddEmailLocalIdx = idx; render();
        document.getElementById('inp-add-email')?.focus();
      } else if (action === 'add-email-cancel') {
        state.adminAddEmailLocalIdx = null; render();
      } else if (action === 'add-email-save') {
        const newEmail = (document.getElementById('inp-add-email')?.value || '').trim().toLowerCase();
        if (!newEmail) return;
        const loc = (state.adminLocales||[]).find(l => l.idx === idx);
        if (!loc) return;
        const current = loc.emails ? loc.emails.split(',').map(e => e.trim()).filter(Boolean) : [];
        if (current.includes(newEmail)) { alert('Ese email ya está en la lista.'); return; }
        current.push(newEmail);
        const emails = current.join(', ');
        btn.disabled = true;
        try {
          const res = await callAPI({ action: 'updateLocal', adminEmail: state.user.email, adminToken: state.user.token, idx, nombre: loc.nombre, isCausa: loc.isCausa, emails });
          if (res.success) { state.adminAddEmailLocalIdx = null; await recargarLocales(); }
          else { alert(res.error || 'Error.'); btn.disabled = false; }
        } catch(e) { alert('Error de conexión.'); btn.disabled = false; }
      } else if (action === 'expand') {
        const already = state.adminExpandedLocalIdx === idx;
        state.adminExpandedLocalIdx = already ? null : idx;
        state.adminAddEmailLocalIdx = null;
        state.adminEditingLocalIdx = null; render();
      } else if (action === 'edit') {
        state.adminEditingLocalIdx = idx; state.adminExpandedLocalIdx = null; render();
      } else if (action === 'cancel') {
        state.adminEditingLocalIdx = null; state.adminExpandedLocalIdx = idx; render();
      } else if (action === 'save') {
        const nombre  = (document.getElementById('edit-loc-nombre')?.value  || '').trim();
        const isCausa =  document.getElementById('edit-loc-causa')?.value   || 'false';
        const emails  = (document.getElementById('edit-loc-emails')?.value  || '').trim();
        const errEl   =  document.getElementById('edit-loc-error');
        if (!nombre) { if (errEl) errEl.textContent = 'El nombre no puede estar vacío.'; return; }
        btn.disabled = true;
        try {
          const res = await callAPI({ action: 'updateLocal', adminEmail: state.user.email, adminToken: state.user.token, idx, nombre, isCausa, emails });
          if (res.success) { state.adminEditingLocalIdx = null; await recargarLocales(); }
          else { if (errEl) errEl.textContent = res.error || 'Error.'; btn.disabled = false; }
        } catch(e) { if (errEl) errEl.textContent = 'Error de conexión.'; btn.disabled = false; }
      } else if (action === 'delete') {
        const nombre = btn.dataset.nombre || '';
        if (!confirm('¿Eliminar el local "' + nombre + '"? Esta acción no se puede deshacer.')) return;
        btn.disabled = true;
        try {
          const res = await callAPI({ action: 'eliminarLocal', adminEmail: state.user.email, adminToken: state.user.token, idx });
          if (res.success) await recargarLocales();
          else { alert(res.error || 'Error.'); btn.disabled = false; }
        } catch(e) { alert('Error de conexión.'); btn.disabled = false; }
      }
    });
  });

  on('btn-go-setup',    'click', () => setState({ screen: 'setup' }));
  on('btn-back-welcome','click', () => {
    const backScreen = state.user?.rol === 'Admin' ? 'admin' : 'welcome';
    setState({ screen: backScreen, adminTab: 'menu' });
  });

  // Borrar auditoría (aparece en cat-select y en header de audit)
  on('btn-borrar-auditoria',   'click', borrarAuditoria);
  on('btn-borrar-audit-header','click', borrarAuditoria);

  // Cat-select: tarjetas de categoría
  document.querySelectorAll('.cat-select-card').forEach(btn => {
    btn.addEventListener('click', () => {
      const ci  = parseInt(btn.dataset.ci);
      const cat = state.categories[ci];
      // Empezar en la primera pregunta sin responder (o skipped), sino en la primera
      let startQ = 0;
      const firstPending = cat.questions.findIndex(q => !state.answers[q.id]?.valor || state.skipped[q.id]);
      if (firstPending !== -1) startQ = firstPending;
      setState({ screen: 'audit', categoryIndex: ci, questionIndex: startQ });
    });
  });

  // Incumplimientos
  on('btn-ver-incumplimientos', 'click', () => {
    state.returnScreen = 'cat-select';
    setState({ screen: 'incumplimientos' });
  });
  on('btn-ver-incumplimientos-summary', 'click', () => {
    state.returnScreen = 'summary';
    setState({ screen: 'incumplimientos' });
  });
  on('btn-back-incumpl', 'click', () => setState({ screen: state.returnScreen || 'cat-select' }));

  // Cat-select: volver a setup, ver resumen
  on('btn-back-to-setup', 'click', () => {
    if (confirm('¿Volver a la configuración? El progreso se mantiene guardado.')) {
      setState({ screen: 'setup' });
    }
  });
  on('btn-go-summary', 'click', () => setState({ screen: 'summary' }));

  // Audit: volver a cat-select (header y footer)
  on('btn-back-to-cats',        'click', () => { saveCurrentAnswer(); setState({ screen: 'cat-select' }); });
  on('btn-back-to-cats-footer', 'click', () => { saveCurrentAnswer(); setState({ screen: 'cat-select' }); });

  // Borrador
  on('btn-draft-continue', 'click', () => {
    try {
      const raw = localStorage.getItem('audit_draft');
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (!draft.local) return;
      const cats = buildCategories(draft.local.isCausa);
      Object.assign(state, {
        auditor:             draft.auditor             || state.auditor,
        auditorEmail:        draft.auditorEmail        || state.auditorEmail,
        acompanante:         draft.acompanante         || '',
        posicionAcompanante: draft.posicionAcompanante || '',
        local:               draft.local,
        fecha:               draft.fecha               || state.fecha,
        categories:          cats,
        categoryIndex:       draft.categoryIndex       || 0,
        questionIndex:       draft.questionIndex       || 0,
        answers:             draft.answers             || {},
        skipped:             draft.skipped             || {},
        screen:              'cat-select',
      });
      render();
    } catch(e) {
      alert('No se pudo restaurar el borrador.');
    }
  });
  on('btn-draft-discard', 'click', () => {
    borrarBorrador();
    render();
  });
  on('btn-draft-export', 'click', exportarBorrador);
  on('btn-draft-reenviar', 'click', () => {
    // Restaurar el estado del borrador y reenviar
    try {
      const raw = localStorage.getItem('audit_draft');
      if (!raw) { alert('No hay borrador para reenviar.'); return; }
      const draft = JSON.parse(raw);
      if (!draft.local) return;
      if (draft.fotosDescartadas) {
        if (!confirm('Este borrador ya no conserva las fotos (no entraban en la memoria del teléfono). Si reenviás, la auditoría va a quedar sin fotos.\n\n¿Reenviar igual?')) return;
      }
      const cats = buildCategories(draft.local.isCausa);
      Object.assign(state, {
        auditor:             draft.auditor             || state.auditor,
        auditorEmail:        draft.auditorEmail        || state.auditorEmail,
        acompanante:         draft.acompanante         || '',
        posicionAcompanante: draft.posicionAcompanante || '',
        local:               draft.local,
        fecha:               draft.fecha               || state.fecha,
        categories:          cats,
        categoryIndex:       draft.categoryIndex       || 0,
        questionIndex:       draft.questionIndex       || 0,
        answers:             draft.answers             || {},
        skipped:             draft.skipped             || {},
        auditIdEnCurso:      draft.auditIdEnCurso      || '',
        sendUnconfirmed:     false,
      });
      submitAudit();
    } catch(e) {
      alert('No se pudo reenviar el borrador: ' + e.message);
    }
  });

  // Setup — local
  const selLocal = document.getElementById('sel-local');
  if (selLocal) {
    selLocal.addEventListener('change', () => {
      const nombre = selLocal.value;
      state.local = state.locales.find(l => l.nombre === nombre) || null;
    });
  }

  // Setup — auditor (cuando no hay Google)
  const inpAuditor = document.getElementById('inp-auditor');
  if (inpAuditor) inpAuditor.addEventListener('input', () => { state.auditor = inpAuditor.value; });

  const inpAcompanante = document.getElementById('inp-acompanante');
  if (inpAcompanante) inpAcompanante.addEventListener('input', () => { state.acompanante = inpAcompanante.value; });

  const selPosicion = document.getElementById('sel-posicion-acomp');
  if (selPosicion) selPosicion.addEventListener('change', () => { state.posicionAcompanante = selPosicion.value; });

  const inpFecha = document.getElementById('inp-fecha');
  if (inpFecha) inpFecha.addEventListener('change', () => { state.fecha = inpFecha.value; });

  on('btn-start-audit', 'click', () => {
    // Leer valores actuales
    if (selLocal)       state.local               = state.locales.find(l => l.nombre === selLocal.value) || state.local;
    if (inpAuditor)     state.auditor             = inpAuditor.value     || state.auditor;
    if (inpAcompanante) state.acompanante         = inpAcompanante.value || state.acompanante;
    if (selPosicion)    state.posicionAcompanante = selPosicion.value    || state.posicionAcompanante;
    if (inpFecha)       state.fecha               = inpFecha.value       || state.fecha;

    if (!state.local)   return alert('Seleccioná un local.');
    if (!state.auditor) return alert('Ingresá el nombre del auditor.');

    const cats = buildCategories(state.local.isCausa);
    if (!cats.length) return alert('No se encontraron preguntas para este local.');

    setState({ categories: cats, categoryIndex: 0, questionIndex: 0, answers: {}, skipped: {}, screen: 'cat-select' });
  });

  // Navegación pregunta a pregunta
  on('btn-next-q', 'click', nextQuestion);
  on('btn-prev-q', 'click', prevQuestion);
  on('btn-prev-q-footer', 'click', prevQuestion);
  on('btn-skip-q', 'click', skipQuestion);
  on('btn-go-first-skipped', 'click', goToFirstSkipped);
  on('skipped-badge', 'click', goToFirstSkipped);

  // Volver a cat-select desde summary
  on('btn-back-to-audit', 'click', () => setState({ screen: 'cat-select' }));

  if (state.screen === 'audit') {

  // Respuestas radio
  document.querySelectorAll('.answer-radio').forEach(input => {
    input.addEventListener('change', () => {
      const qid = input.dataset.qid;
      const val = input.value;
      if (!state.answers[qid]) state.answers[qid] = {};
      state.answers[qid].valor = val;

      const group = document.querySelectorAll(`input[name="radio_${qid}"]`);
      group.forEach(r => {
        const lbl = r.closest('.answer-label');
        if (!lbl) return;
        lbl.className = 'answer-label' + (r.checked ? ' ' + lbl.dataset.cls : '');
      });
      guardarBorrador();
    });
  });

  // ── Botón de signo (±) para valores negativos ──
  // El teclado numérico del celular no trae la tecla "-", así que el signo
  // se cambia con este botón.
  function pintarBotonSigno(btn, inp) {
    const neg = String(inp.value || '').trim().startsWith('-');
    btn.textContent       = neg ? '−' : '±';
    btn.style.background  = neg ? '#2563eb' : '#fff';
    btn.style.color       = neg ? '#fff'    : '#6b7280';
    btn.style.borderColor = neg ? '#2563eb' : '#e5e7eb';
  }

  document.querySelectorAll('.sign-toggle').forEach(btn => {
    const qid = btn.dataset.qid;
    const inp = document.getElementById('num_' + qid);
    if (!inp) return;

    pintarBotonSigno(btn, inp);   // estado inicial

    btn.addEventListener('click', () => {
      const v = String(inp.value || '').trim();
      inp.value = v.startsWith('-') ? v.slice(1) : (v ? '-' + v : '-');
      // Reusar el handler de input que ya existe (guarda el valor y actualiza el badge)
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      pintarBotonSigno(btn, inp);
      inp.focus();
    });

    // Si el inspector escribe el "-" a mano, el botón se actualiza igual
    inp.addEventListener('input', () => pintarBotonSigno(btn, inp));
  });

  // Inputs numéricos
  document.querySelectorAll('.number-input').forEach(inp => {
    inp.addEventListener('input', () => {
      const qid = inp.dataset.qid;
      if (!state.answers[qid]) state.answers[qid] = {};
      // Normalizar coma decimal → punto (Argentina usa coma, internamente usamos punto)
      const normalized = inp.value.replace(/,/g, '.');
      state.answers[qid].valor = normalized;
      guardarBorrador();
    });
  });

  // Número con validación automática — sin render() para no perder el foco
  const colorMap = { 'Cumple': '#16a34a', 'Cumple parcialmente': '#d97706', 'No Cumple': '#e4001b' };
  const bgMap    = { 'Cumple': '#f0fdf4', 'Cumple parcialmente': '#fffbeb', 'No Cumple': '#fff1f2' };
  document.querySelectorAll('.number-input-validated').forEach(inp => {
    inp.addEventListener('input', () => {
      const qid = inp.dataset.qid;
      const q = state.categories.flatMap(c => c.questions).find(q => q.id === qid);
      if (!state.answers[qid]) state.answers[qid] = {};
      // El campo es type="text": puede venir con coma decimal → normalizar a punto
      const raw = String(inp.value || '').replace(/,/g, '.');
      state.answers[qid].rawValor = raw;
      const regla = parseValidacion(q?.validacion || '');
      // Un guion solo (recién tocado el ±) todavía no es un número
      const resultado = (raw && raw !== '-') ? evaluarNumero(raw, regla) : null;
      state.answers[qid].valor = resultado || raw;
      guardarBorrador();
      // Actualizar badge sin re-renderizar
      const badge = document.getElementById(`badge_num_${qid}`);
      if (badge) {
        if (resultado) {
          badge.style.display = '';
          const sp = badge.querySelector('span');
          if (sp) { sp.style.background = bgMap[resultado]; sp.style.color = colorMap[resultado]; sp.textContent = resultado; }
        } else {
          badge.style.display = 'none';
        }
      }
    });
  });


  // Fecha vencimiento — usar blur para no interrumpir el tipeo del año
  document.querySelectorAll('.fecha-venc-input').forEach(inp => {
    inp.addEventListener('blur', () => {
      const qid = inp.dataset.qid;
      if (!inp.value) return;
      if (!state.answers[qid]) state.answers[qid] = {};
      state.answers[qid].fechaRaw = inp.value;
      const ev = evaluarFecha(inp.value);
      state.answers[qid].valor = ev ? ev.resultado : inp.value;
      guardarBorrador();
      render();
    });
  });

  // Fecha No aplica
  document.querySelectorAll('.fecha-na-check').forEach(chk => {
    chk.addEventListener('change', () => {
      const qid = chk.dataset.qid;
      if (!state.answers[qid]) state.answers[qid] = {};
      if (chk.checked) {
        state.answers[qid].valor = 'No aplica';
        state.answers[qid].fechaRaw = '';
      } else {
        state.answers[qid].valor = '';
        state.answers[qid].fechaRaw = '';
      }
      guardarBorrador();
      render();
    });
  });

  // Número No aplica
  document.querySelectorAll('.numero-na-check').forEach(chk => {
    chk.addEventListener('change', () => {
      const qid = chk.dataset.qid;
      if (!state.answers[qid]) state.answers[qid] = {};
      if (chk.checked) {
        state.answers[qid].valor = 'No aplica';
        state.answers[qid].rawValor = '';
      } else {
        state.answers[qid].valor = '';
        state.answers[qid].rawValor = '';
      }
      guardarBorrador();
      render();
    });
  });

  // Headcount
  document.querySelectorAll('.headcount-input').forEach(inp => {
    inp.addEventListener('input', () => {
      const qid = inp.dataset.qid;
      const sector = inp.dataset.sector;
      if (!state.answers[qid]) state.answers[qid] = {};
      if (!state.answers[qid].headcount) state.answers[qid].headcount = {};
      state.answers[qid].headcount[sector] = inp.value;
      state.answers[qid].valor = 'N/A';
      guardarBorrador();
    });
  });

  // Observaciones y campos texto
  document.querySelectorAll('.observacion-textarea').forEach(ta => {
    ta.addEventListener('input', () => {
      const qid   = ta.dataset.qid;
      const field = ta.dataset.field || 'observacion';
      if (!state.answers[qid]) state.answers[qid] = {};
      state.answers[qid][field] = ta.value;
    });
  });

  // Fotos
  document.querySelectorAll('[id^="photobtn_"]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(`fileinput_${btn.dataset.qid}`)?.click();
    });
  });

  document.querySelectorAll('[id^="fileinput_"]').forEach(input => {
    input.addEventListener('change', async () => {
      const qid  = input.dataset.qid;
      const file = input.files[0];
      if (!file) return;
      const dataURL = await compressImage(file, 600, 0.55);
      if (!state.answers[qid]) state.answers[qid] = {};
      if (!state.answers[qid].fotos) state.answers[qid].fotos = [];
      state.answers[qid].fotos.push({ dataURL, name: file.name });
      guardarBorrador();
      render();
    });
  });

  document.querySelectorAll('.photo-remove').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const qid = btn.dataset.qid;
      const idx = parseInt(btn.dataset.fotoidx);
      if (state.answers[qid]?.fotos) state.answers[qid].fotos.splice(idx, 1);
      guardarBorrador();
      render();
    });
  });

  } // end audit screen guard

  on('btn-reenviar-audit', 'click', submitAudit);
  on('btn-export-unconfirmed', 'click', exportarBorrador);
  on('btn-confirmar-igualmente', 'click', () => {
    borrarBorrador();
    setState({ screen: 'success', sendUnconfirmed: false });
  });

  on('btn-submit', 'click', () => {
    const btnSubmit = document.getElementById('btn-submit');
    if (btnSubmit) { btnSubmit.disabled = true; btnSubmit.textContent = 'Enviando...'; }
    submitAudit().finally(() => {
      if (btnSubmit && state.enviando === false) {
        btnSubmit.disabled = false;
        btnSubmit.textContent = 'Enviar ✓';
      }
    });
  });
  on('btn-new-audit', 'click', () => {
    Object.assign(state, {
      screen: 'welcome', local: null, acompanante: '', posicionAcompanante: '',
      categories: [], categoryIndex: 0, questionIndex: 0,
      answers: {}, skipped: {}, auditId: '', error: '', submitting: false,
    });
    if (!state.auditorEmail) state.auditor = ''; // limpiar si no es Google
    render();
  });

  // ============================================================
  // HISTORIAL
  // ============================================================
  on('btn-go-historial', 'click', async () => {
    setState({ screen: 'historial', historialDetalle: null });
    if (!state.historial) await recargarHistorial();
  });
  on('nav-admin-historial', 'click', async () => {
    setState({ screen: 'historial', historialDetalle: null });
    if (!state.historial) await recargarHistorial();
  });
  on('btn-dashboard-refresh', 'click', async () => {
    state.dashboardTipoLoaded = null;
    setState({ dashboard: null });
    await recargarDashboard();
  });
  on('btn-dashboard-retry', 'click', async () => { state.dashboardTipoLoaded = null; await recargarDashboard(); });
  window.__dbTipo = async function(tipo) {
    if (state.dashboardTipo === tipo && state.dashboardView !== 'ranking' && state.dashboardTipoLoaded === tipo && state.dashboard) return;
    state.dashboardTipo = tipo;
    state.dashboardView = 'local';
    state.dashboard = null;
    state.dashboardTipoLoaded = null;
    render();
    await recargarDashboard();
  };
  window.__histTipo = function(tipo) {
    state.historialTipo = tipo;
    render();
  };
  const dbSelect = document.getElementById('db-local-select');
  if (dbSelect) {
    dbSelect.addEventListener('change', () => {
      state.dashboardLocal = dbSelect.value;
      render();
    });
  }
  on('btn-historial-refresh', 'click', async () => {
    setState({ historial: null });
    await recargarHistorial();
  });
  on('btn-historial-retry', 'click', recargarHistorial);

  // Search input
  const inpHistSearch = document.getElementById('inp-historial-search');
  if (inpHistSearch) {
    inpHistSearch.addEventListener('input', () => {
      const val = inpHistSearch.value;
      const pos = inpHistSearch.selectionStart;
      state.historialSearch = val;
      render();
      const el = document.getElementById('inp-historial-search');
      if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch(e){} }
    });
  }

  // Helper: cargar detalle completo de una auditoría (con caché)
  async function cargarDetalleAudit(auditId) {
    const cached = state.historialDetalleCache[auditId];
    if (cached) return cached;
    const res = await callAPI({ action: 'getAuditoria', email: state.user.email, token: state.user.token, auditId });
    if (!res.success) throw new Error(res.error || 'Error al cargar');
    state.historialDetalleCache[res.auditId || auditId] = res;
    return res;
  }

  if (state.screen === 'historial' || state.screen === 'historial-detalle' || state.screen === 'historial-editar') {

  // 👁 Ver detalle
  document.querySelectorAll('[data-hist-mail]').forEach(btn => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      setState({
        reenvioModal: {
          auditId: btn.dataset.histMail,
          local:   btn.dataset.histLocal,
          fecha:   btn.dataset.histFecha,
        },
        reenvioEmail: '', reenvioMsg: '', reenviando: false,
      });
    });
  });

  on('btn-reenvio-close', 'click', () => setState({ reenvioModal: null, reenvioMsg: '' }));
  const reenvioBd = document.getElementById('reenvio-backdrop');
  if (reenvioBd) reenvioBd.addEventListener('click', (ev) => {
    if (ev.target.id === 'reenvio-backdrop') setState({ reenvioModal: null, reenvioMsg: '' });
  });

  const inpReenvio = document.getElementById('inp-reenvio-email');
  if (inpReenvio) inpReenvio.addEventListener('input', () => { state.reenvioEmail = inpReenvio.value; });

  async function ejecutarReenvio(destino) {
    if (!state.reenvioModal || state.reenviando) return;
    if (!destino) { setState({ reenvioMsg: '✕ Ingresá un mail.' }); return; }
    setState({ reenviando: true, reenvioMsg: '' });
    try {
      const res = await callAPI({
        action:  'reenviar',
        auditId: state.reenvioModal.auditId,
        email:   destino,
        userEmail: state.user.email,
        token:     state.user.token,
      });
      setState({
        reenviando: false,
        reenvioMsg: res.success ? '✓ ' + (res.message || 'Informe enviado.') : '✕ ' + (res.error || 'No se pudo enviar.'),
      });
    } catch (e) {
      setState({ reenviando: false, reenvioMsg: '✕ Error de conexión.' });
    }
  }

  on('btn-reenvio-local', 'click', () => {
    const m = state.reenvioModal;
    const loc = (state.locales || []).find(l => l.nombre === m.local);
    ejecutarReenvio(loc && loc.emails ? loc.emails : '');
  });

  on('btn-reenvio-otro', 'click', () => {
    const inp = document.getElementById('inp-reenvio-email');
    ejecutarReenvio((inp ? inp.value : state.reenvioEmail || '').trim());
  });

  document.querySelectorAll('.hist-btn-ver').forEach(btn => {
    btn.addEventListener('click', async () => {
      const auditId = btn.dataset.auditId;
      if (!auditId) return;
      const cachedDetalle = state.historialDetalleCache[auditId];
      if (cachedDetalle) {
        setState({ screen: 'historial-detalle', historialDetalle: cachedDetalle, historialDetalleLoading: false, historialDetalleError: '', historialAccionando: '' });
        return;
      }
      setState({ screen: 'historial-detalle', historialDetalleLoading: true, historialDetalle: null, historialDetalleError: '', historialAccionando: auditId });
      try {
        const res = await cargarDetalleAudit(auditId);
        setState({ historialDetalle: res, historialDetalleLoading: false, historialAccionando: '' });
      } catch(e) {
        setState({ historialDetalleLoading: false, historialDetalleError: e.message, historialAccionando: '' });
      }
    });
  });

  // ✏️ Editar (carga detalle y abre cat-select)

  document.querySelectorAll('.hist-btn-editar').forEach(btn => {
    btn.addEventListener('click', async () => {
      const auditId = btn.dataset.auditId;
      if (!auditId) return;
      setState({ historialAccionando: auditId });
      try {
        const d = await cargarDetalleAudit(auditId);
        const localObj = state.locales.find(l => l.nombre === d.local) || { nombre: d.local, isCausa: false, emails: '' };
        const cats = buildCategories(localObj.isCausa);
        setState({ historialAccionando: '', historialDetalle: d, screen: 'historial-editar', heChanges: {}, heEditCats: cats, heSaving: false });
      } catch(e) {
        setState({ historialAccionando: '' });
        alert('Error al cargar auditoría: ' + e.message);
      }
    });
  });

  // 🗑 Borrar desde la lista
  document.querySelectorAll('.hist-btn-borrar').forEach(btn => {
    btn.addEventListener('click', async () => {
      const auditId = btn.dataset.auditId;
      const local   = btn.dataset.local;
      const fecha   = btn.dataset.fecha;
      if (!auditId) return;
      if (!confirm(`¿Borrar la auditoría de "${local}" del ${fecha}?\nEsta acción no se puede deshacer.`)) return;
      setState({ historialAccionando: auditId });
      try {
        await callAPI({ action: 'borrarAuditoria', auditId, adminEmail: state.user.email, adminToken: state.user.token });
        setState({ historialAccionando: '', historial: null, historialBorradoMsg: `✓ Auditoría de ${local} borrada correctamente` });
        await recargarHistorial();
      } catch(e) {
        setState({ historialAccionando: '' });
        alert('Error al borrar: ' + e.message);
      }
    });
  });

  on('btn-historial-detalle-back',        'click', () => setState({ screen: 'historial' }));
  on('btn-historial-detalle-back-footer', 'click', () => setState({ screen: 'historial' }));

  // Acordeón de categorías en historial detalle
  document.querySelectorAll('.cat-acc-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.target);
      const arrow  = btn.querySelector('.cat-acc-arrow');
      if (!target) return;
      const isOpen = target.style.display !== 'none';
      target.style.display = isOpen ? 'none' : 'block';
      if (arrow) arrow.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
    });
  });

  on('btn-historial-borrar', 'click', async () => {
    const d = state.historialDetalle;
    if (!d) return;
    if (!confirm(`¿Borrar la auditoría de "${d.local}" del ${d.fecha}?\nEsta acción no se puede deshacer.`)) return;
    setState({ historialBorrando: true });
    try {
      await callAPI({ action: 'borrarAuditoria', auditId: d.auditId, adminEmail: state.user.email, adminToken: state.user.token });
      setState({ historialBorrando: false, screen: 'historial', historialDetalle: null, historial: null, historialBorradoMsg: `✓ Auditoría de ${d.local} borrada correctamente` });
      await recargarHistorial();
    } catch(e) {
      setState({ historialBorrando: false });
      alert('Error al borrar: ' + e.message);
    }
  });

  // Edit: load answers back into state and open cat-select
  on('btn-historial-editar', 'click', () => {
    const d = state.historialDetalle;
    if (!d) return;
    const localObj = state.locales.find(l => l.nombre === d.local) || { nombre: d.local, isCausa: false, emails: '' };
    const cats = buildCategories(localObj.isCausa);
    setState({ screen: 'historial-editar', heChanges: {}, heEditCats: cats, heSaving: false });
  });

  // ── Historial Editar listeners ────────────────────────────────
  on('btn-he-back',  'click', () => setState({ screen: 'historial-detalle' }));
  on('btn-he-back2', 'click', () => setState({ screen: 'historial-detalle' }));

  document.querySelectorAll('.he-undo').forEach(btn => {
    btn.addEventListener('click', () => {
      const ctrl = btn.dataset.ctrl;
      const ch = { ...state.heChanges };
      delete ch[ctrl];
      setState({ heChanges: ch });
    });
  });

  // Radio
  document.querySelectorAll('.he-radio').forEach(inp => {
    inp.addEventListener('change', () => {
      if (!inp.checked) return;
      const ctrl = inp.dataset.ctrl;
      state.heChanges = { ...state.heChanges, [ctrl]: { ...(state.heChanges[ctrl] || {}), valor: inp.value } };
      render();
    });
  });

  // Número validado — actualiza badge sin re-render
  const colorMapHE = { 'Cumple': '#16a34a', 'Cumple parcialmente': '#d97706', 'No Cumple': '#e4001b' };
  const bgMapHE    = { 'Cumple': '#f0fdf4', 'Cumple parcialmente': '#fffbeb', 'No Cumple': '#fff1f2' };
  document.querySelectorAll('.he-num').forEach(inp => {
    inp.addEventListener('input', () => {
      const ctrl  = inp.dataset.ctrl;
      const raw   = inp.value;
      const allQs = (state.heEditCats || []).flatMap(c => c.questions);
      const q     = allQs.find(q => q.control === ctrl);
      const regla = q ? parseValidacion(q.validacion || '') : null;
      const res   = raw && regla ? evaluarNumero(raw, regla) : null;
      state.heChanges = { ...state.heChanges, [ctrl]: { ...(state.heChanges[ctrl] || {}), rawValor: raw, valor: res || raw } };
      const badge = document.getElementById(`he_badge_${ctrl}`);
      if (badge) {
        badge.textContent = res || '';
        badge.style.background = res ? bgMapHE[res] : '';
        badge.style.color = res ? colorMapHE[res] : '';
        badge.style.padding = res ? '2px 10px' : '';
        badge.style.borderRadius = res ? '99px' : '';
        badge.style.fontWeight = res ? '700' : '';
        badge.style.fontSize = res ? '0.72rem' : '';
      }
    });
  });

  // Fecha
  document.querySelectorAll('.he-fecha').forEach(inp => {
    inp.addEventListener('change', () => {
      const ctrl = inp.dataset.ctrl;
      const raw  = inp.value;
      const ev   = raw ? evaluarFecha(raw) : null;
      state.heChanges = { ...state.heChanges, [ctrl]: { ...(state.heChanges[ctrl] || {}), fechaRaw: raw, rawValor: raw, valor: ev ? ev.resultado : raw } };
      render();
    });
  });

  // Texto
  document.querySelectorAll('.he-text').forEach(inp => {
    inp.addEventListener('input', () => {
      const ctrl = inp.dataset.ctrl;
      state.heChanges = { ...state.heChanges, [ctrl]: { ...(state.heChanges[ctrl] || {}), valor: inp.value } };
    });
  });

  // Observación
  document.querySelectorAll('.he-obs').forEach(inp => {
    inp.addEventListener('input', () => {
      const ctrl = inp.dataset.ctrl;
      state.heChanges = { ...state.heChanges, [ctrl]: { ...(state.heChanges[ctrl] || {}), observacion: inp.value } };
    });
  });

  // Guardar cambios
  on('btn-he-guardar', 'click', async () => {
    const d = state.historialDetalle;
    if (!d || state.heSaving) return;
    setState({ heSaving: true });
    try {
      // Armar respuestas: originales + cambios encima
      const changes = state.heChanges || {};
      const respuestas = d.respuestas.map(r => {
        const ch = changes[r.control] || {};
        return {
          control:      r.control,
          respuesta:    ch.valor       !== undefined ? ch.valor       : (r.respuesta   || ''),
          observacion:  ch.observacion !== undefined ? ch.observacion : (r.observacion || ''),
          rawValor:     ch.rawValor    !== undefined ? ch.rawValor    : (r.rawValor    || ''),
          fechaRaw:     ch.fechaRaw    !== undefined ? ch.fechaRaw    : '',
        };
      });
      const payload = {
        action: 'editarAuditoria', originalAuditId: d.auditId,
        hora: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }),
        auditorEmail: state.user.email, token: state.user.token,
        respuestas,
      };
      const raw  = await fetch(CONFIG.appsScriptURL, { method: 'POST', body: JSON.stringify(payload), redirect: 'follow' });
      if (!raw.ok) throw new Error('HTTP ' + raw.status);
      const res  = await raw.json();
      if (!res.success) throw new Error(res.error || 'Error al guardar');
      // Invalidar caché del detalle editado
      delete state.historialDetalleCache[d.auditId];
      // Recargar el detalle actualizado y volver al detalle
      const updated = await callAPI({ action: 'getAuditoria', email: state.user.email, token: state.user.token, auditId: d.auditId });
      if (updated.success) state.historialDetalleCache[updated.auditId || d.auditId] = updated;
      setState({ heSaving: false, heChanges: {}, historialDetalle: updated.success ? updated : d, historial: null, screen: 'historial-detalle' });
      await recargarHistorialSilente();
    } catch(e) {
      setState({ heSaving: false });
      alert('Error al guardar: ' + e.message);
    }
  });

  } // end historial/historial-detalle/historial-editar screen guard
  // ─────────────────────────────────────────────────────────────

  // ============================================================
  // GASTOS listeners
  // ============================================================
  async function cargarGastos() {
    const mes = state.gastosMes || new Date().toISOString().slice(0,7);
    const cacheKey = mes;
    if (state.gastosMesCache[cacheKey]) {
      setState({ gastosData: state.gastosMesCache[cacheKey], gastosScreen: 'list' });
      return;
    }
    setState({ gastosData: null, gastosScreen: 'list' });
    try {
      const res = await callAPI({ action: 'getGastos', email: state.user.email, token: state.user.token, mes });
      const data = res.success ? res : { gastos: [], viaticos: 0, totalGastado: 0 };
      state.gastosMesCache[cacheKey] = data;
      setState({ gastosData: data });
    } catch(e) { setState({ gastosData: { gastos: [], viaticos: 0, totalGastado: 0 } }); }
  }
  async function cargarAdminGastos() {
    const mes = state.adminGastosMes || new Date().toISOString().slice(0,7);
    setState({ adminGastosData: null });
    try {
      const res = await callAPI({ action: 'getViaticosAdmin', adminEmail: state.user.email, adminToken: state.user.token, mes });
      setState({ adminGastosData: res.success ? res : { mes, auditores: [] } });
    } catch(e) { setState({ adminGastosData: { mes, auditores: [] } }); }
  }

  on('nav-user-gastos', 'click', async () => {
    setState({ screen: 'gastos', gastosScreen: 'list' });
    await cargarGastos();
  });
  on('btn-welcome-gastos', 'click', async () => {
    setState({ screen: 'gastos', gastosScreen: 'list' });
    await cargarGastos();
  });
  if (state.screen === 'gastos') {

  on('btn-registrar-gasto', 'click', () => setState({ gastosScreen: 'form', gastosEditing: null, gastosPhotoRemoved: false }));
  on('btn-gastos-form-cancel', 'click', () => setState({ gastosScreen: 'list' }));
  on('btn-gastos-mes-prev', 'click', async () => {
    const newMes = prevMes(state.gastosMes || new Date().toISOString().slice(0,7));
    state.gastosMes = newMes;
    if (state.gastosMesCache[newMes]) {
      setState({ gastosData: state.gastosMesCache[newMes], gastosScreen: 'list' });
      return;
    }
    setState({ gastosData: null });
    try {
      const res = await callAPI({ action: 'getGastos', email: state.user.email, token: state.user.token, mes: newMes });
      const data = res.success ? res : { gastos: [], viaticos: 0, totalGastado: 0 };
      state.gastosMesCache[newMes] = data;
      setState({ gastosData: data });
    } catch(e) { setState({ gastosData: { gastos: [], viaticos: 0, totalGastado: 0 } }); }
  });
  on('btn-gastos-mes-next', 'click', async () => {
    const newMes = nextMes(state.gastosMes || new Date().toISOString().slice(0,7));
    state.gastosMes = newMes;
    if (state.gastosMesCache[newMes]) {
      setState({ gastosData: state.gastosMesCache[newMes], gastosScreen: 'list' });
      return;
    }
    setState({ gastosData: null });
    try {
      const res = await callAPI({ action: 'getGastos', email: state.user.email, token: state.user.token, mes: newMes });
      const data = res.success ? res : { gastos: [], viaticos: 0, totalGastado: 0 };
      state.gastosMesCache[newMes] = data;
      setState({ gastosData: data });
    } catch(e) { setState({ gastosData: { gastos: [], viaticos: 0, totalGastado: 0 } }); }
  });

  // Edit buttons for gastos (delegated)
  if (state.screen === 'gastos' && state.gastosScreen === 'list' && state.gastosData) {
    (state.gastosData.gastos || []).forEach(g => {
      on('btn-gasto-edit-' + g.gastoId, 'click', () => setState({ gastosScreen: 'form', gastosEditing: g, gastosPhotoRemoved: false }));
    });
  }

  // Photo preview for gasto form
  const inpGastoFoto = document.getElementById('inp-gasto-foto');
  if (inpGastoFoto) {
    inpGastoFoto.addEventListener('change', async function() {
      const file = this.files[0];
      if (!file) return;
      const preview = document.getElementById('gasto-foto-preview');
      const dataURL = await compressImage(file, 600, 0.55);
      if (preview) preview.innerHTML = `<img src="${dataURL}" style="max-width:120px;max-height:120px;border-radius:8px;border:1px solid #e5e7eb">`;
    });
  }

  // Live importe formatter
  const inpImporte = document.getElementById('inp-gasto-importe');
  if (inpImporte) {
    inpImporte.addEventListener('input', function() {
      let raw = this.value.replace(/[^0-9,]/g, '');
      const parts = raw.split(',');
      if (parts.length > 2) raw = parts[0] + ',' + parts.slice(1).join('');
      const rawParts = raw.split(',');
      const intPart = rawParts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      const decPart = rawParts.length > 1 ? ',' + rawParts[1].slice(0,2) : '';
      this.value = intPart + decPart;
    });
  }

  const inpAdminViat = document.getElementById('inp-admin-viat');
  if (inpAdminViat) {
    inpAdminViat.addEventListener('input', function() {
      let raw = this.value.replace(/[^0-9,]/g, '');
      const parts = raw.split(',');
      if (parts.length > 2) raw = parts[0] + ',' + parts.slice(1).join('');
      const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      const decPart = parts.length > 1 ? ',' + parts[1].slice(0,2) : '';
      this.value = intPart + decPart;
    });
  }

  on('btn-gastos-form-save', 'click', async () => {
    const g = state.gastosEditing;
    const catSel = document.getElementById('sel-gasto-cat')?.value || 'ALIMENTOS/BEBIDAS';
    const imp = parseFloat(document.getElementById('inp-gasto-importe')?.value.replace(/\./g,'').replace(',','.') || '0') || 0;
    if (!imp) { alert('Ingresá un importe.'); return; }
    const descripcion = document.getElementById('inp-gasto-desc')?.value || '';
    const mes = state.gastosMes || new Date().toISOString().slice(0,7);
    const now = new Date();
    const hoyISO = now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0');
    const fechaSel = document.getElementById('inp-gasto-fecha')?.value || hoyISO;
    const fecha = fechaSel;
    const hora  = g ? g.hora  : now.toTimeString().slice(0,5);
    const btn = document.getElementById('btn-gastos-form-save');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
    try {
      let fotoBase64 = '', fotoNombre = '';
      let eliminarFoto = false;
      const inpFoto = document.getElementById('inp-gasto-foto');
      if (inpFoto && inpFoto.files[0]) {
        const dataURL = await compressImage(inpFoto.files[0], 600, 0.55);
        fotoBase64 = dataURL.split(',')[1] || '';
        fotoNombre = inpFoto.files[0].name || 'ticket.jpg';
      } else if (state.gastosPhotoRemoved) {
        eliminarFoto = true;
      }
      if (!g && !fotoBase64) { alert('La foto del ticket es obligatoria.'); if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; } return; }
      const params = { action: 'saveGasto', email: state.user.email, token: state.user.token,
        gastoId: g ? g.gastoId : '', fecha, hora, categoria: catSel, importe: imp,
        descripcion, fotoBase64, fotoNombre, eliminarFoto: eliminarFoto ? '1' : '' };
      const res = await fetch(CONFIG.appsScriptURL, {
        method: 'POST',
        body: JSON.stringify(params),
        redirect: 'follow'
      });
      const saveRes = await res.json();
      if (saveRes.success) {
        delete state.gastosMesCache[state.gastosMes || new Date().toISOString().slice(0,7)];
        await cargarGastos();
      } else {
        alert(saveRes.error || 'Error al guardar.');
        if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; }
      }
    } catch(e) {
      alert('Error de conexión: ' + e.message);
      if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; }
    }
  });

  on('btn-gasto-foto-remove', 'click', () => {
    setState({ gastosPhotoRemoved: true });
  });

  on('btn-gastos-form-delete', 'click', async () => {
    if (!confirm('¿Eliminar este gasto?')) return;
    const g = state.gastosEditing;
    const btn = document.getElementById('btn-gastos-form-delete');
    if (btn) { btn.disabled = true; btn.textContent = 'Eliminando...'; }
    try {
      const res = await callAPI({ action: 'deleteGasto', email: state.user.email, token: state.user.token, gastoId: g.gastoId });
      if (res.success) {
        const mes = state.gastosMes || new Date().toISOString().slice(0,7);
        delete state.gastosMesCache[mes];
        setState({ gastosScreen: 'list', gastosEditing: null, gastosData: null });
        try {
          const d = await callAPI({ action: 'getGastos', email: state.user.email, token: state.user.token, mes });
          const data = d.success ? d : { gastos: [], viaticos: 0, totalGastado: 0 };
          state.gastosMesCache[mes] = data;
          setState({ gastosData: data });
        } catch(e) { setState({ gastosData: { gastos: [], viaticos: 0, totalGastado: 0 } }); }
      } else {
        alert(res.error || 'Error al eliminar.');
        if (btn) { btn.disabled = false; btn.textContent = 'Eliminar gasto'; }
      }
    } catch(e) {
      alert('Error de conexión.');
      if (btn) { btn.disabled = false; btn.textContent = 'Eliminar gasto'; }
    }
  });

  on('btn-solicitar-viaticos', 'click', () => setState({ gastosSolicitarModal: true }));
  on('btn-solicitar-modal-close', 'click', () => setState({ gastosSolicitarModal: false }));
  document.getElementById('solicitar-modal-backdrop')?.addEventListener('click', function(e) {
    if (e.target && e.target.id === 'solicitar-modal-backdrop') setState({ gastosSolicitarModal: false });
  });
  const inpSolImporte = document.getElementById('inp-solicitar-importe');
  if (inpSolImporte) {
    inpSolImporte.addEventListener('input', function() {
      let raw = this.value.replace(/[^0-9,]/g, '');
      const parts = raw.split(',');
      if (parts.length > 2) raw = parts[0] + ',' + parts.slice(1).join('');
      const rp = raw.split(',');
      this.value = rp[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (rp.length > 1 ? ',' + rp[1].slice(0,2) : '');
    });
  }
  on('btn-solicitar-enviar', 'click', async () => {
    const d = state.gastosData;
    const mes = state.gastosMes || new Date().toISOString().slice(0,7);
    const rawImp = (document.getElementById('inp-solicitar-importe')?.value || '').replace(/\./g,'').replace(',','.');
    const importe = parseFloat(rawImp) || 0;
    const comentario = document.getElementById('inp-solicitar-comentario')?.value || '';
    if (!importe) { alert('Ingresá un importe.'); return; }
    const btn = document.getElementById('btn-solicitar-enviar');
    if (btn) { btn.disabled = true; btn.textContent = '...'; }
    try {
      const res = await callAPI({ action: 'solicitarViaticos', email: state.user.email, token: state.user.token,
        mes, importe, comentario, totalGastado: d ? d.totalGastado : 0, viaticos: d ? d.viaticos : 0 });
      if (res.success) {
        setState({ gastosSolicitarModal: false });
        alert('Solicitud enviada al administrador.');
      } else {
        alert(res.error || 'Error al enviar.');
        if (btn) { btn.disabled = false; btn.textContent = 'Enviar solicitud'; }
      }
    } catch(e) {
      alert('Error de conexión.');
      if (btn) { btn.disabled = false; btn.textContent = 'Enviar solicitud'; }
    }
  });

  } // end gastos screen guard

  on('btn-admin-go-gastos', 'click', async () => {
    setState({ screen: 'admin-gastos', adminGastosAuditor: null });
    await cargarAdminGastos();
  });
  if (state.screen === 'admin-gastos' || state.screen === 'admin-gastos-detalle') {

  on('btn-admin-gastos-back', 'click', () => setState({ screen: 'admin', adminTab: 'menu' }));
  on('btn-admin-gastos-mes-prev', 'click', async () => {
    const newMes = prevMes(state.adminGastosMes || new Date().toISOString().slice(0,7));
    state.adminGastosMes = newMes;
    setState({ adminGastosData: null });
    try {
      const res = await callAPI({ action: 'getViaticosAdmin', adminEmail: state.user.email, adminToken: state.user.token, mes: newMes });
      setState({ adminGastosData: res.success ? res : { mes: newMes, auditores: [] } });
    } catch(e) { setState({ adminGastosData: { mes: newMes, auditores: [] } }); }
  });
  on('btn-admin-gastos-mes-next', 'click', async () => {
    const newMes = nextMes(state.adminGastosMes || new Date().toISOString().slice(0,7));
    state.adminGastosMes = newMes;
    setState({ adminGastosData: null });
    try {
      const res = await callAPI({ action: 'getViaticosAdmin', adminEmail: state.user.email, adminToken: state.user.token, mes: newMes });
      setState({ adminGastosData: res.success ? res : { mes: newMes, auditores: [] } });
    } catch(e) { setState({ adminGastosData: { mes: newMes, auditores: [] } }); }
  });

  if (state.screen === 'admin-gastos' && state.adminGastosData) {
    (state.adminGastosData.auditores || []).forEach(a => {
      on('btn-admin-gastos-aud-' + a.email, 'click', () => setState({ screen: 'admin-gastos-detalle', adminGastosAuditor: a.email }));
    });
  }

  on('btn-admin-gastos-detalle-back', 'click', () => setState({ screen: 'admin-gastos' }));

  if (state.screen === 'admin-gastos-detalle' && state.adminGastosData) {
    const aud2 = state.adminGastosData.auditores.find(a => a.email === state.adminGastosAuditor);
    if (aud2) {
      (aud2.gastos || []).forEach(g => {
        on('btn-admin-gasto-row-' + g.gastoId, 'click', () => setState({ adminGastoModal: g }));
      });
    }
  }
  on('btn-admin-gasto-modal-close', 'click', () => setState({ adminGastoModal: null }));
  document.getElementById('admin-gasto-modal-backdrop')?.addEventListener('click', function(e) {
    if (e.target && e.target.id === 'admin-gasto-modal-backdrop') setState({ adminGastoModal: null });
  });

  on('btn-admin-viat-edit', 'click', () => {
    const frm = document.getElementById('admin-viat-form');
    if (frm) frm.style.display = 'flex';
  });
  on('btn-admin-viat-cancel', 'click', () => {
    const frm = document.getElementById('admin-viat-form');
    if (frm) frm.style.display = 'none';
  });
  on('btn-admin-viat-save', 'click', async () => {
    const raw = (document.getElementById('inp-admin-viat')?.value || '').replace(/\./g,'').replace(',','.');
    const importe = parseFloat(raw) || 0;
    const btn = document.getElementById('btn-admin-viat-save');
    if (!importe) { alert('Ingresá un importe válido.'); if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; } return; }
    if (btn) { btn.disabled = true; btn.textContent = '...'; }
    const mes = state.adminGastosMes || new Date().toISOString().slice(0,7);
    try {
      const res = await callAPI({ action: 'saveViaticos', adminEmail: state.user.email, adminToken: state.user.token,
        auditorEmail: state.adminGastosAuditor, mes, importe });
      if (res.success) {
        const audEmail = state.adminGastosAuditor;
        const reloadMes = state.adminGastosMes || new Date().toISOString().slice(0,7);
        const reloadRes = await callAPI({ action: 'getViaticosAdmin', adminEmail: state.user.email, adminToken: state.user.token, mes: reloadMes });
        if (reloadRes.success) state.adminGastosData = reloadRes;
        setState({ screen: 'admin-gastos-detalle', adminGastosAuditor: audEmail });
      } else {
        alert(res.error || 'Error al guardar.');
        if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; }
      }
    } catch(e) {
      alert('Error de conexión.');
      if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; }
    }
  });

  // Ingresos edit buttons
  if (state.screen === 'admin-gastos-detalle' && state.adminGastosData) {
    const audViat = state.adminGastosData.auditores.find(a => a.email === state.adminGastosAuditor);
    if (audViat) {
      (audViat.ingresos || []).forEach(ing => {
        if (!ing.viaticoId) return;
        on('btn-viat-edit-' + ing.viaticoId, 'click', () => setState({ adminViatModal: ing }));
      });
    }
  }
  const inpViatModal = document.getElementById('inp-viat-modal');
  if (inpViatModal) {
    // init display with thousands separator
    const initVal = inpViatModal.value.replace(/\./g,'').replace(',','.');
    const initNum = parseFloat(initVal) || 0;
    if (initNum) inpViatModal.value = Math.round(initNum).toLocaleString('es-AR');
    inpViatModal.addEventListener('input', function() {
      let raw = this.value.replace(/[^0-9,]/g, '');
      const parts = raw.split(',');
      if (parts.length > 2) raw = parts[0] + ',' + parts.slice(1).join('');
      const rp = raw.split(',');
      this.value = rp[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (rp.length > 1 ? ',' + rp[1].slice(0,2) : '');
    });
  }
  on('btn-viat-modal-close', 'click', () => setState({ adminViatModal: null }));
  document.getElementById('admin-viat-modal-backdrop')?.addEventListener('click', function(e) {
    if (e.target && e.target.id === 'admin-viat-modal-backdrop') setState({ adminViatModal: null });
  });
  on('btn-viat-modal-save', 'click', async () => {
    const vm = state.adminViatModal;
    if (!vm) return;
    const raw = (document.getElementById('inp-viat-modal')?.value || '').replace(/\./g,'').replace(',','.');
    const importe = parseFloat(raw) || 0;
    const btn = document.getElementById('btn-viat-modal-save');
    if (!importe) { alert('Ingresá un importe válido.'); return; }
    if (btn) { btn.disabled = true; btn.textContent = '...'; }
    try {
      const res = await callAPI({ action: 'editViatico', adminEmail: state.user.email, adminToken: state.user.token,
        viaticoId: vm.viaticoId, importe });
      if (res.success) {
        const audEmail = state.adminGastosAuditor;
        const reloadMes = state.adminGastosMes || new Date().toISOString().slice(0,7);
        const reloadRes = await callAPI({ action: 'getViaticosAdmin', adminEmail: state.user.email, adminToken: state.user.token, mes: reloadMes });
        if (reloadRes.success) state.adminGastosData = reloadRes;
        setState({ adminViatModal: null, screen: 'admin-gastos-detalle', adminGastosAuditor: audEmail });
      } else {
        alert(res.error || 'Error al guardar.');
        if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; }
      }
    } catch(e) { alert('Error de conexión.'); if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; } }
  });
  on('btn-viat-modal-delete', 'click', async () => {
    const vm = state.adminViatModal;
    if (!vm) return;
    if (!confirm('¿Eliminar este ingreso?')) return;
    const btn = document.getElementById('btn-viat-modal-delete');
    if (btn) { btn.disabled = true; btn.textContent = '...'; }
    try {
      const res = await callAPI({ action: 'deleteViatico', adminEmail: state.user.email, adminToken: state.user.token,
        viaticoId: vm.viaticoId });
      if (res.success) {
        const audEmail = state.adminGastosAuditor;
        const reloadMes = state.adminGastosMes || new Date().toISOString().slice(0,7);
        const reloadRes = await callAPI({ action: 'getViaticosAdmin', adminEmail: state.user.email, adminToken: state.user.token, mes: reloadMes });
        if (reloadRes.success) state.adminGastosData = reloadRes;
        setState({ adminViatModal: null, screen: 'admin-gastos-detalle', adminGastosAuditor: audEmail });
      } else {
        alert(res.error || 'Error al eliminar.');
        if (btn) { btn.disabled = false; btn.textContent = 'Eliminar ingreso'; }
      }
    } catch(e) { alert('Error de conexión.'); if (btn) { btn.disabled = false; btn.textContent = 'Eliminar ingreso'; } }
  });

  } // end admin-gastos/admin-gastos-detalle screen guard
}

// ============================================================
// NAVEGACIÓN PREGUNTA A PREGUNTA
// ============================================================
function nextQuestion() {
  saveCurrentAnswer();

  const cat0 = state.categories[state.categoryIndex];
  const q0   = cat0.questions[state.questionIndex];
  const ans0 = state.answers[q0.id] || {};
  const val0 = (ans0.valor || '').toLowerCase();

  // Solo validar reglas condicionales si hay una respuesta
  // En modo edición no se aplican restricciones de obs/foto obligatoria
  if (!state.editingAuditId) {
    const regla0 = parseValidacion(q0.validacion || '');
    const tieneVal0 = regla0 && (regla0.tipo === 'numero' || regla0.tipo === 'fecha');
    if (!tieneVal0 && (val0 === 'no cumple' || val0.includes('parcial'))) {
      if (!(ans0.observacion || '').trim()) {
        alert('La observación es obligatoria cuando la respuesta es "No cumple" o parcial.');
        return;
      }
    }
    const fotos0 = ans0.fotos || (ans0.foto ? [ans0.foto] : []);
    if ((val0 === 'no cumple' || val0.includes('parcial')) && !fotos0.length) {
      alert('La foto es obligatoria cuando la respuesta es "No cumple" o parcial.');
      return;
    }
  }


  // Remover de skipped si estaba salteada
  if (state.skipped[q0.id]) delete state.skipped[q0.id];

  const cat = state.categories[state.categoryIndex];
  if (state.questionIndex < cat.questions.length - 1) {
    setState({ questionIndex: state.questionIndex + 1 });
  } else {
    setState({ screen: 'cat-select' });
  }
  guardarBorrador();
}

function prevQuestion() {
  saveCurrentAnswer();
  if (state.questionIndex > 0) {
    setState({ questionIndex: state.questionIndex - 1 });
  } else {
    setState({ screen: 'cat-select' });
  }
}

function skipQuestion() {
  saveCurrentAnswer();
  const cat = state.categories[state.categoryIndex];
  const q   = cat.questions[state.questionIndex];
  state.skipped[q.id] = true;

  const totalQsInCat = cat.questions.length;
  if (state.questionIndex < totalQsInCat - 1) {
    setState({ questionIndex: state.questionIndex + 1 });
  } else {
    setState({ screen: 'cat-select' });
  }
  guardarBorrador();
}

function goToFirstSkipped() {
  const skippedIds = Object.keys(state.skipped);
  if (!skippedIds.length) return;
  for (let ci = 0; ci < state.categories.length; ci++) {
    const cat = state.categories[ci];
    for (let qi = 0; qi < cat.questions.length; qi++) {
      if (state.skipped[cat.questions[qi].id]) {
        setState({ categoryIndex: ci, questionIndex: qi });
        return;
      }
    }
  }
}

function saveCurrentAnswer() {
  document.querySelectorAll('.answer-radio:checked').forEach(inp => {
    const qid = inp.dataset.qid;
    if (!state.answers[qid]) state.answers[qid] = {};
    state.answers[qid].valor = inp.value;
  });
  document.querySelectorAll('.number-input').forEach(inp => {
    if (!inp.value) return;
    if (!state.answers[inp.dataset.qid]) state.answers[inp.dataset.qid] = {};
    state.answers[inp.dataset.qid].valor = String(inp.value).replace(/,/g, '.');
  });
  document.querySelectorAll('.observacion-textarea').forEach(ta => {
    if (!ta.value) return;
    const qid = ta.dataset.qid;
    const field = ta.dataset.field || 'observacion';
    if (!state.answers[qid]) state.answers[qid] = {};
    state.answers[qid][field] = ta.value;
  });
}

// ============================================================
// HELPERS
// ============================================================
function on(id, event, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(event, fn);
}

function escHtml(str) {
  return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function compressImage(file, maxWidth, quality) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        if (w > maxWidth) { h = Math.round(h * maxWidth / w); w = maxWidth; }
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ============================================================
// BORRADOR (auto-guardado)
// ============================================================
function guardarBorrador() {
  if (!state.local) return;
  // No guardar en success a menos que haya quedado sin confirmar (necesitamos el borrador para reenviar)
  if (state.screen === 'success' && !state.sendUnconfirmed) return;
  try {
    const draft = {
      ts:                  Date.now(),
      auditor:             state.auditor,
      auditorEmail:        state.auditorEmail,
      acompanante:         state.acompanante,
      posicionAcompanante: state.posicionAcompanante,
      local:               state.local,
      fecha:               state.fecha,
      categoryIndex:       state.categoryIndex,
      questionIndex:       state.questionIndex,
      answers:             state.answers,
      skipped:             state.skipped,
      auditIdEnCurso:      state.auditIdEnCurso || '',
      fotosDescartadas:    false,
    };
    const json = JSON.stringify(draft);
    if (json.length <= 4 * 1024 * 1024) {
      localStorage.setItem('audit_draft', json);
    } else {
      // Draft too large: strip photos only from the localStorage copy.
      // state.answers in memory is NEVER touched — photos stay live during the session.
      const slim = Object.assign({}, draft);
      const answersSinFotos = {};
      Object.keys(draft.answers).forEach(qid => {
        const a = Object.assign({}, draft.answers[qid]);
        delete a.foto;
        delete a.fotos;
        answersSinFotos[qid] = a;
      });
      slim.answers = answersSinFotos;
      slim.fotosDescartadas = true;
      try { localStorage.setItem('audit_draft', JSON.stringify(slim)); } catch(e2) {}
    }
  } catch(e) {}
}

function borrarBorrador() {
  try { localStorage.removeItem('audit_draft'); } catch(e) {}
  try { localStorage.removeItem('audit_unconfirmed'); } catch(e) {}
  state.editingAuditId = '';
  state.auditIdEnCurso = '';
}

function exportarBorrador() {
  try {
    const raw = localStorage.getItem('audit_draft');
    if (!raw) { alert('No hay borrador guardado.'); return; }
    const draft = JSON.parse(raw);
    let txt = '=== AUDITORÍA EXPORTADA ===\n';
    txt += `Local: ${draft.local?.nombre || ''}\n`;
    txt += `Fecha: ${draft.fecha || ''}\n`;
    txt += `Auditor: ${draft.auditor || ''}\n`;
    if (draft.ts) txt += `Guardada: ${new Date(draft.ts).toLocaleString('es-AR')}\n`;
    txt += '\n--- RESPUESTAS ---\n\n';
    const answers = draft.answers || {};
    const allQs = state.categories?.length
      ? state.categories.flatMap(c => c.questions)
      : [];
    if (allQs.length) {
      allQs.forEach(q => {
        const a = answers[q.id] || {};
        txt += `[${q.categoria}] ${q.control}\n`;
        txt += `  Respuesta: ${a.valor || '(sin responder)'}\n`;
        if (a.observacion) txt += `  Obs: ${a.observacion}\n`;
        txt += '\n';
      });
    } else {
      txt += JSON.stringify(answers, null, 2);
    }
    if (navigator.share) {
      navigator.share({ title: 'Auditoría exportada', text: txt }).catch(() => copiarAlPortapapeles(txt));
    } else {
      copiarAlPortapapeles(txt);
    }
  } catch(e) {
    alert('No se pudieron exportar las respuestas.');
  }
}

function copiarAlPortapapeles(txt) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(txt)
      .then(() => alert('✓ Texto copiado al portapapeles.\nPodés pegarlo en un email o WhatsApp.'))
      .catch(() => mostrarTextoExportado(txt));
  } else {
    mostrarTextoExportado(txt);
  }
}

function mostrarTextoExportado(txt) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:9999;display:flex;flex-direction:column;padding:16px;gap:12px';
  overlay.innerHTML = `
    <div style="background:#fff;border-radius:12px;padding:16px;flex:1;display:flex;flex-direction:column;gap:8px;overflow:hidden">
      <div style="font-weight:700;font-size:0.95rem">Seleccioná y copiá el texto</div>
      <textarea readonly style="flex:1;font-size:0.75rem;border:1px solid #e5e7eb;border-radius:8px;padding:8px;resize:none;font-family:monospace;-webkit-user-select:all;user-select:all">${txt.replace(/</g,'&lt;')}</textarea>
      <button style="background:#e4001b;color:#fff;border:none;border-radius:8px;padding:12px;font-weight:600;font-size:0.9rem;cursor:pointer" id="btn-close-export">Cerrar</button>
    </div>`;
  document.body.appendChild(overlay);
  const ta = overlay.querySelector('textarea');
  ta.focus(); ta.select();
  overlay.querySelector('#btn-close-export').addEventListener('click', () => overlay.remove());
}

// ============================================================
// ENVIAR AUDITORÍA
// ============================================================
async function submitAudit() {
  if (state.enviando) return;
  state.enviando = true;

  // El auditId se genera UNA vez por auditoría y se reutiliza en todos los reintentos.
  // Así el backend reconoce el duplicado y no vuelve a escribir las filas.
  let auditId = state.auditIdEnCurso;
  if (!auditId) {
    auditId = `AUD_${state.local.nombre.replace(/\s+/g,'_')}_${Date.now()}`;
    state.auditIdEnCurso = auditId;
    guardarBorrador();
  }

  const allQs = state.categories.flatMap(c => c.questions);
  const respuestas = allQs.map(q => {
    const ans   = state.answers[q.id] || {};
    const fotos = ans.fotos || (ans.foto ? [ans.foto] : []);
    return {
      marca:        q.marca,
      categoria:    q.categoria,
      subcategoria: q.subcategoria,
      control:      q.control,
      importancia:  q.importancia,
      explicacion:  q.explicacion,
      respuesta:    ans.valor       || '',
      observacion:  ans.observacion || '',
      headcount:    ans.headcount   || null,
      rawValor:     ans.rawValor    || null,
      fechaRaw:     ans.fechaRaw    || null,
      fotosBase64:  fotos
        .filter(f => f.dataURL)
        .map(f => ({ base64: f.dataURL.split(',')[1], nombre: f.name || 'foto.jpg' })),
    };
  });

  const allQsForScore = state.categories.flatMap(c => c.questions);
  const puntaje = calcularPuntaje(allQsForScore, state.answers);

  const payload = {
    auditId,
    fecha:        state.fecha,
    hora:         new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }),
    auditor:      state.auditor,
    auditorEmail: state.auditorEmail,
    token:        state.user.token,
    acompanante:         state.acompanante         || '',
    posicionAcompanante: state.posicionAcompanante || '',
    local:               state.local.nombre,
    marca:        state.local.isCausa ? 'Multimarca + Causa' : 'Multimarca',
    emailsLocal:  state.local.emails,
    tipoAuditoria: state.user?.rol === 'Franquiciado' ? 'Interna' : 'Oficial',
    puntaje:      { pct: puntaje.pct, nivel: puntaje.nivel, obtenido: puntaje.obtenido, posible: puntaje.posible, reprobado: puntaje.reprobado },
    respuestas,
  };

  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `<div class="spinner"></div><div class="overlay-text">Enviando auditoría...</div>`;
  document.body.appendChild(overlay);

  try {
    const originalAuditId = state.editingAuditId;

    if (originalAuditId) {
      // ── EDICIÓN EN EL LUGAR ──────────────────────────────────
      overlay.querySelector('.overlay-text').textContent = 'Guardando cambios...';
      const editPayload = {
        action:          'editarAuditoria',
        originalAuditId,
        hora:            new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }),
        auditorEmail:    state.auditorEmail,
        token:           state.user?.token || '',
        respuestas,
      };
      const editRaw = await fetch(CONFIG.appsScriptURL, { method: 'POST', body: JSON.stringify(editPayload), redirect: 'follow' });
      if (!editRaw.ok) throw new Error('HTTP ' + editRaw.status);
      const editRes = await editRaw.json();
      if (!editRes.success) throw new Error(editRes.error || 'Error al guardar cambios');
      const editPuntaje = { pct: editRes.pct, nivel: editRes.nivel, reprobado: editRes.reprobado };
      setState({ screen: 'success', auditId: originalAuditId, emailStatus: '', lastPuntaje: editPuntaje, desviosRepetidos: [], editingAuditId: '' });
      borrarBorrador();
      // ─────────────────────────────────────────────────────────
    } else {
      // ── NUEVA AUDITORÍA ──────────────────────────────────────
      const controller = new AbortController();
      const timeoutId  = setTimeout(() => controller.abort(), 90000);
      const sendStart  = Date.now();
      try {
        await fetch(CONFIG.appsScriptURL, {
          method: 'POST',
          body:   JSON.stringify(payload),
          mode:   'no-cors',
          signal: controller.signal,
        });
      } catch (fetchErr) {
        if (fetchErr.name !== 'AbortError') throw fetchErr;
        if (Date.now() - sendStart < 3000) {
          throw new Error('La auditoría no pudo enviarse. Verificá tu conexión e intentá de nuevo.');
        }
      } finally {
        clearTimeout(timeoutId);
      }

      overlay.querySelector('.overlay-text').textContent = 'Verificando que llegó al servidor...';
      let confirmed = false;
      // Con el backend arreglado la fila aparece en 3-5 s. Chequeamos antes y durante más tiempo.
      for (let i = 0; i < 20; i++) {
        await new Promise(r => setTimeout(r, i === 0 ? 3000 : 4000));
        try {
          const vRes = await callAPI({ action: 'verificarAudit', auditId });
          if (vRes.found) {
            confirmed = true;
            if (vRes.conError > 0) {
              setTimeout(() => alert(
                'La auditoría se guardó correctamente, pero ' + vRes.conError +
                ' foto(s) no se pudieron subir. Avisale al administrador.'
              ), 400);
            }
            break;
          }
        } catch(e) { /* red inestable, reintentar */ }
        overlay.querySelector('.overlay-text').textContent =
          'Verificando que llegó al servidor... (' + (i + 1) + ')';
      }

      if (confirmed) {
        setState({ screen: 'success', auditId, emailStatus: '', lastPuntaje: puntaje, desviosRepetidos: [], editingAuditId: '' });
        borrarBorrador();
      } else {
        setState({ screen: 'success', auditId, emailStatus: '', lastPuntaje: puntaje, desviosRepetidos: [], sendUnconfirmed: true });
        try { localStorage.setItem('audit_unconfirmed', auditId); } catch(e) {}
      }
      // ─────────────────────────────────────────────────────────
    }
  } catch (err) {
    console.error(err);
    alert('Error al enviar: ' + err.message);
  } finally {
    overlay.remove();
    state.enviando = false;
  }
}

// ============================================================
// ARRANCAR
// ============================================================
init();
