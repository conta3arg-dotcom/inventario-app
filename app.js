// ============================================================
//  INVENTARIO — app.js
// ============================================================

// ── Estado global ─────────────────────────────────────────
const S = {
  apiUrl:      localStorage.getItem("inv_api_url") || "",
  isEditor:    localStorage.getItem("inv_editor")  === "1",
  pin:         "",
  currentItem: null,
  searchTimer: null,
  filtro:      "",
  scanner:     null,
  history:     [],   // stack de pantallas para "volver"
};

// ── Íconos SVG por categoría ──────────────────────────────
const ICONOS = {
  "Computadora/Notebook": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 20h8M12 18v2"/></svg>`,
  "Monitor":              `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>`,
  "Periférico":           `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="7"/><circle cx="12" cy="8" r="1.5" fill="currentColor"/></svg>`,
  "Celular/Tablet":       `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12" y2="18.01" stroke-width="3"/></svg>`,
  "Impresora/Escáner":    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V2h12v7"/><rect x="3" y="9" width="18" height="9" rx="1"/><path d="M6 18v3h12v-3"/><circle cx="17" cy="13" r="1" fill="currentColor"/></svg>`,
  "Mobiliario":           `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 10V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4"/><path d="M3 10h18v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2z"/><path d="M7 14v6M17 14v6"/></svg>`,
  "Útiles de oficina":    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
  "Otro":                 `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01" stroke-width="2.5"/></svg>`,
};
const ICONO_DEFAULT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6M9 12h6M9 15h4"/></svg>`;

const ESTADO_BADGE = {
  "Activo":        "badge-activo",
  "Dañado":        "badge-danado",
  "Sin asignar":   "badge-sinasignar",
  "En reparación": "badge-reparacion",
  "Baja":          "badge-baja",
};

const LOG_COLORS = {
  "Alta":          "#2563eb",
  "Asignación":    "#16a34a",
  "Reasignación":  "#2563eb",
  "Desasignación": "#d97706",
  "Cambio de estado": "#d97706",
  "Edición":       "#64748b",
  "Baja":          "#dc2626",
};

// ─────────────────────────────────────────────────────────────
//  NAVEGACIÓN
// ─────────────────────────────────────────────────────────────
function showScreen(name, pushHistory = true) {
  if (pushHistory && name !== S.currentScreen) {
    S.history.push(S.currentScreen);
  }
  S.currentScreen = name;
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById("screen-" + name).classList.add("active");
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  const ni = document.getElementById("nav-" + name);
  if (ni) ni.classList.add("active");

  const titles = { scan:"Escáner", buscar:"Buscar", dashboard:"Resumen", config:"Configuración", ficha:"Ficha de ítem" };
  document.getElementById("topbar-title").textContent = titles[name] || "Inventario";
  const backBtn = document.getElementById("back-btn");
  backBtn.classList.toggle("hidden", name !== "ficha");

  if (name === "scan")      initScanner();
  else                      stopScanner();
  if (name === "dashboard") loadDashboard();
  if (name === "buscar")    document.getElementById("search-input").value = "";
}

function goBack() {
  const prev = S.history.pop() || "scan";
  showScreen(prev, false);
}

// ─────────────────────────────────────────────────────────────
//  AUTENTICACIÓN PIN
// ─────────────────────────────────────────────────────────────
function updateAuthUI() {
  const badge = document.getElementById("auth-badge");
  const logoutBtn = document.getElementById("pin-logout-btn");
  const loginBtn  = document.getElementById("pin-toggle-btn");
  if (S.isEditor) {
    badge.textContent = "Editor";
    badge.className   = "auth-badge editor";
    logoutBtn.style.display = "";
    loginBtn.style.display  = "none";
  } else {
    badge.textContent = "Solo lectura";
    badge.className   = "auth-badge viewer";
    logoutBtn.style.display = "none";
    loginBtn.style.display  = "";
  }
}

function togglePinMode() {
  document.getElementById("pin-modal").classList.remove("hidden");
  S.pin = "";
  updateDots();
  document.getElementById("pin-error").textContent = "";
}

function closePinModal() {
  document.getElementById("pin-modal").classList.add("hidden");
  S.pin = "";
  updateDots();
}

function pinKey(k) {
  if (k === "C") { S.pin = S.pin.slice(0, -1); updateDots(); return; }
  if (S.pin.length >= 6) return;
  S.pin += k;
  updateDots();
  if (S.pin.length === 6) verifyPin();
}

function updateDots() {
  for (let i = 0; i < 6; i++) {
    document.getElementById("d" + i).classList.toggle("filled", i < S.pin.length);
  }
}

async function verifyPin() {
  if (!S.apiUrl) { alert("Primero configurá la URL del Apps Script en Configuración."); closePinModal(); return; }
  try {
    const res = await apiPost({ action: "updateEstado", id: "__test__", nuevoEstado: "Activo", pin: S.pin });
    // Si el error es "Ítem no encontrado" el PIN es correcto
    if (res.ok || res.error === "Ítem no encontrado") {
      S.isEditor = true;
      localStorage.setItem("inv_editor", "1");
      localStorage.setItem("inv_pin", S.pin);
      closePinModal();
      updateAuthUI();
      showToast("✓ Modo editor activado");
    } else if (res.unauthorized) {
      document.getElementById("pin-error").textContent = "PIN incorrecto";
      S.pin = "";
      setTimeout(updateDots, 100);
    } else {
      // Otro error de servidor — pero el PIN pasó (no unauthorized)
      S.isEditor = true;
      localStorage.setItem("inv_editor", "1");
      localStorage.setItem("inv_pin", S.pin);
      closePinModal();
      updateAuthUI();
      showToast("✓ Modo editor activado");
    }
  } catch(e) {
    document.getElementById("pin-error").textContent = "Error de conexión";
    S.pin = "";
    updateDots();
  }
}

function logout() {
  S.isEditor = false;
  localStorage.removeItem("inv_editor");
  localStorage.removeItem("inv_pin");
  updateAuthUI();
  showToast("Sesión de editor cerrada");
}

// ─────────────────────────────────────────────────────────────
//  ESCÁNER QR
// ─────────────────────────────────────────────────────────────
function initScanner() {
  if (S.scanner) return;
  S.scanner = new Html5Qrcode("qr-reader");
  S.scanner.start(
    { facingMode: "environment" },
    { fps: 10, qrbox: { width: 240, height: 240 } },
    (decoded) => {
      // Extraer ID si es URL completa
      let id = decoded;
      const match = decoded.match(/[?&]id=([^&]+)/);
      if (match) id = match[1];
      stopScanner();
      abrirFicha(id.trim());
    },
    () => {}
  ).catch(err => {
    console.warn("Cámara no disponible:", err);
  });
}

function stopScanner() {
  if (S.scanner) {
    S.scanner.stop().catch(() => {});
    S.scanner = null;
  }
}

function buscarManual() {
  const id = document.getElementById("manual-id").value.trim().toUpperCase();
  if (!id) return;
  abrirFicha(id);
}

// ─────────────────────────────────────────────────────────────
//  FICHA DE ÍTEM
// ─────────────────────────────────────────────────────────────
async function abrirFicha(id) {
  showScreen("ficha");
  document.getElementById("ficha-loading").style.display = "";
  document.getElementById("ficha-content").style.display = "none";
  S.currentItem = null;

  if (!S.apiUrl) {
    document.getElementById("ficha-loading").innerHTML = `<p style="color:var(--red)">Configurá la URL del Apps Script primero.</p>`;
    return;
  }

  try {
    const data = await apiGet({ action: "getItem", id });
    document.getElementById("ficha-loading").style.display = "none";

    if (data.error) {
      document.getElementById("ficha-content").style.display = "";
      document.getElementById("ficha-content").innerHTML = `
        <div class="state-box">
          ${ICONO_DEFAULT}
          <p>Ítem <strong>${id}</strong> no encontrado.</p>
          <p style="font-size:12px; margin-top:6px; color:var(--text3)">Verificá el ID o el código escaneado.</p>
        </div>`;
      return;
    }

    S.currentItem = data.item;
    renderFicha(data.item);
    document.getElementById("ficha-content").style.display = "";
    // Cargar historial
    cargarHistorial(id);
  } catch(e) {
    document.getElementById("ficha-loading").innerHTML = `<p style="color:var(--red)">Error de conexión. Verificá la URL.</p>`;
  }
}

function renderFicha(item) {
  const estado = item["Estado"] || "Sin estado";
  const badgeClass = ESTADO_BADGE[estado] || "badge-sinasignar";
  const icono = ICONOS[item["Categoría"]] || ICONO_DEFAULT;
  const asignado = item["Asignado a (Nombre)"] || "—";
  const area = item["Área"] || "—";
  const empresa = item["Empresa"] || "—";

  const editorBtns = S.isEditor ? `
    <div style="margin-top:16px;">
      <button class="btn btn-outline" onclick="abrirAcciones()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        Editar / acciones
      </button>
    </div>` : `
    <div style="margin-top:12px; padding:10px 12px; background:var(--gray-light); border-radius:var(--radius-sm); border:1px solid var(--border);">
      <p style="font-size:12px; color:var(--text2);">Para editar este ítem ingresá el PIN de editor en Configuración.</p>
    </div>`;

  document.getElementById("ficha-content").innerHTML = `
    <div class="card-header">
      <div>
        <p style="font-size:11px; color:var(--text3); margin-bottom:3px;">${item["ID Ítem"]}</p>
        <p style="font-size:17px; font-weight:600; margin-bottom:7px;">${item["Descripción"] || "Sin descripción"}</p>
        <span class="badge ${badgeClass}">${estado}</span>
      </div>
      <div class="card-icon">${icono}</div>
    </div>

    <div class="field-list">
      ${fila("Categoría",    item["Categoría"])}
      ${fila("Marca / Modelo", [item["Marca"], item["Modelo"]].filter(Boolean).join(" · ") || "—")}
      ${fila("Nº de serie",  item["Nº de Serie"] || "—")}
      ${fila("Asignado a",   asignado)}
      ${fila("Área",         area)}
      ${fila("Empresa",      empresa)}
      ${fila("Fecha alta",   item["Fecha Alta"] || "—")}
      ${fila("Último mov.",  item["Último Movimiento"] || "—")}
      ${item["Notas"] ? fila("Notas", item["Notas"]) : ""}
    </div>

    ${editorBtns}

    <div style="margin-top:20px;">
      <p style="font-size:13px; font-weight:600; margin-bottom:10px;">Historial de movimientos</p>
      <div id="historial-list"><div class="state-box"><div class="spinner" style="width:20px;height:20px;border-width:2px;"></div></div></div>
    </div>
  `;
}

function fila(key, val) {
  return `<div class="field-row"><span class="field-key">${key}</span><span class="field-val">${val}</span></div>`;
}

async function cargarHistorial(id) {
  try {
    const data = await apiGet({ action: "getMovimientos", id });
    const movs = data.movimientos || [];
    const el = document.getElementById("historial-list");
    if (!el) return;
    if (!movs.length) { el.innerHTML = `<p style="font-size:13px; color:var(--text2);">Sin movimientos registrados.</p>`; return; }
    el.innerHTML = movs.map(m => {
      const color = LOG_COLORS[m["Tipo de movimiento"]] || "#64748b";
      return `<div class="log-item">
        <div class="log-dot" style="background:${color}"></div>
        <div class="log-body">
          <p class="log-tipo">${m["Tipo de movimiento"]}</p>
          <p class="log-detail">${m["Valor nuevo"] || ""}</p>
          <p class="log-date">${m["Fecha y hora"]} · ${m["Responsable (operador)"] || ""}</p>
        </div>
      </div>`;
    }).join("");
  } catch(e) {}
}

// ─────────────────────────────────────────────────────────────
//  ACCIONES (modal)
// ─────────────────────────────────────────────────────────────
function abrirAcciones() {
  const item = S.currentItem;
  if (!item) return;
  document.getElementById("action-modal-title").textContent = item["Descripción"] || item["ID Ítem"];
  document.getElementById("action-modal-body").innerHTML = `
    <div class="tab-row">
      <button class="tab-btn active" onclick="setActionTab(this,'tab-acciones','tab-editar')">Acciones rápidas</button>
      <button class="tab-btn" onclick="setActionTab(this,'tab-editar','tab-acciones')">Editar datos</button>
    </div>
    <div id="tab-acciones">
      <button class="btn btn-outline" onclick="abrirReasignar()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        Reasignar a otra persona
      </button>
      <button class="btn btn-outline" onclick="cambiarEstado('Activo')">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
        Marcar como Activo
      </button>
      <button class="btn btn-outline" onclick="cambiarEstado('Sin asignar')">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
        Dejar sin asignar
      </button>
      <button class="btn btn-warning" onclick="cambiarEstado('En reparación')">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
        Marcar en reparación
      </button>
      <button class="btn btn-danger" onclick="cambiarEstado('Dañado')">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        Marcar como Dañado
      </button>
      <button class="btn btn-danger" onclick="cambiarEstado('Baja')" style="opacity:.7">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
        Dar de baja
      </button>
    </div>
    <div id="tab-editar" style="display:none">
      ${buildEditForm(item)}
      <button class="btn btn-primary" onclick="guardarEdicion()">Guardar cambios</button>
    </div>
  `;
  document.getElementById("action-modal").classList.remove("hidden");
}

function buildEditForm(item) {
  const categorias = ["Computadora/Notebook","Monitor","Periférico","Celular/Tablet","Impresora/Escáner","Mobiliario","Útiles de oficina","Otro"];
  const catOpts = categorias.map(c => `<option value="${c}" ${item["Categoría"] === c ? "selected" : ""}>${c}</option>`).join("");
  return `
    <div class="form-group">
      <label class="form-label">Descripción</label>
      <input id="edit-desc" type="text" value="${item["Descripción"] || ""}">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Marca</label>
        <input id="edit-marca" type="text" value="${item["Marca"] || ""}">
      </div>
      <div class="form-group">
        <label class="form-label">Modelo</label>
        <input id="edit-modelo" type="text" value="${item["Modelo"] || ""}">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Nº de serie</label>
      <input id="edit-serie" type="text" value="${item["Nº de Serie"] || ""}">
    </div>
    <div class="form-group">
      <label class="form-label">Categoría</label>
      <select id="edit-cat">${catOpts}</select>
    </div>
    <div class="form-group">
      <label class="form-label">Notas</label>
      <textarea id="edit-notas" rows="2">${item["Notas"] || ""}</textarea>
    </div>`;
}

function setActionTab(btn, show, hide) {
  document.getElementById(show).style.display = "";
  document.getElementById(hide).style.display = "none";
  btn.parentElement.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
}

function closeActionModal() {
  document.getElementById("action-modal").classList.add("hidden");
}

async function cambiarEstado(nuevoEstado) {
  closeActionModal();
  if (!confirm(`¿Cambiar estado a "${nuevoEstado}"?`)) return;
  const pin = localStorage.getItem("inv_pin") || "";
  try {
    const res = await apiPost({ action: "updateEstado", id: S.currentItem["ID Ítem"], nuevoEstado, pin, operador: "App Web" });
    if (res.ok) {
      showToast(`Estado actualizado: ${nuevoEstado}`);
      abrirFicha(S.currentItem["ID Ítem"]);
    } else {
      alert("Error: " + (res.error || "No se pudo actualizar."));
    }
  } catch(e) { alert("Error de conexión."); }
}

async function guardarEdicion() {
  const campos = {
    "Descripción": document.getElementById("edit-desc").value,
    "Marca":        document.getElementById("edit-marca").value,
    "Modelo":       document.getElementById("edit-modelo").value,
    "Nº de Serie":  document.getElementById("edit-serie").value,
    "Categoría":    document.getElementById("edit-cat").value,
    "Notas":        document.getElementById("edit-notas").value,
  };
  const pin = localStorage.getItem("inv_pin") || "";
  try {
    const res = await apiPost({ action: "updateItem", id: S.currentItem["ID Ítem"], campos, pin, operador: "App Web" });
    if (res.ok) {
      closeActionModal();
      showToast("Cambios guardados");
      abrirFicha(S.currentItem["ID Ítem"]);
    } else {
      alert("Error: " + (res.error || "No se pudo guardar."));
    }
  } catch(e) { alert("Error de conexión."); }
}

// ─────────────────────────────────────────────────────────────
//  REASIGNACIÓN
// ─────────────────────────────────────────────────────────────
async function abrirReasignar() {
  closeActionModal();
  let empleados = [];
  try {
    const data = await apiGet({ action: "getEmpleados" });
    empleados = data.empleados || [];
  } catch(e) {}

  const opts = empleados.map(e =>
    `<option value="${e["Legajo"]}" data-nombre="${e["Nombre completo"] || e["Nombre"] + " " + e["Apellido"]}" data-area="${e["Área"]}" data-empresa="${e["Empresa"]}">${e["Nombre completo"] || e["Nombre"] + " " + e["Apellido"]} — ${e["Área"]} (${e["Empresa"]})</option>`
  ).join("");

  document.getElementById("action-modal-title").textContent = "Reasignar ítem";
  document.getElementById("action-modal-body").innerHTML = `
    <div class="form-group">
      <label class="form-label">Empleado</label>
      <select id="reas-emp" onchange="onEmpSelect()">${opts ? `<option value="">— Seleccioná —</option>${opts}` : `<option value="">No hay empleados cargados</option>`}</select>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Área</label>
        <input id="reas-area" type="text" placeholder="Área">
      </div>
      <div class="form-group">
        <label class="form-label">Empresa</label>
        <input id="reas-empresa" type="text" placeholder="Empresa">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Notas (opcional)</label>
      <input id="reas-notas" type="text" placeholder="Motivo del cambio">
    </div>
    <button class="btn btn-primary" onclick="confirmarReasignar()">Confirmar asignación</button>
    <button class="btn btn-outline" onclick="closeActionModal()">Cancelar</button>
  `;
  document.getElementById("action-modal").classList.remove("hidden");
}

function onEmpSelect() {
  const sel = document.getElementById("reas-emp");
  const opt = sel.options[sel.selectedIndex];
  document.getElementById("reas-area").value    = opt.dataset.area    || "";
  document.getElementById("reas-empresa").value = opt.dataset.empresa || "";
}

async function confirmarReasignar() {
  const sel     = document.getElementById("reas-emp");
  const opt     = sel.options[sel.selectedIndex];
  const legajo  = sel.value;
  const nombre  = opt ? opt.dataset.nombre : "";
  const area    = document.getElementById("reas-area").value;
  const empresa = document.getElementById("reas-empresa").value;
  const notas   = document.getElementById("reas-notas").value;
  const pin     = localStorage.getItem("inv_pin") || "";

  if (!legajo && !nombre) { alert("Seleccioná un empleado."); return; }
  try {
    const res = await apiPost({ action: "updateAsignado", id: S.currentItem["ID Ítem"], nombreAsignado: nombre, legajo, area, empresa, notas, pin, operador: "App Web" });
    if (res.ok) {
      closeActionModal();
      showToast("Reasignación guardada");
      abrirFicha(S.currentItem["ID Ítem"]);
    } else {
      alert("Error: " + (res.error || "No se pudo guardar."));
    }
  } catch(e) { alert("Error de conexión."); }
}

// ─────────────────────────────────────────────────────────────
//  BÚSQUEDA
// ─────────────────────────────────────────────────────────────
function onSearch() {
  clearTimeout(S.searchTimer);
  S.searchTimer = setTimeout(ejecutarBusqueda, 400);
}

function setFiltro(chip) {
  document.querySelectorAll(".filter-chip").forEach(c => c.classList.remove("active"));
  chip.classList.add("active");
  S.filtro = chip.dataset.filtro;
  ejecutarBusqueda();
}

async function ejecutarBusqueda() {
  const q = document.getElementById("search-input").value.trim();
  const el = document.getElementById("search-results");
  if (!S.apiUrl) { el.innerHTML = `<p style="color:var(--text2); font-size:13px;">Configurá la URL del Apps Script primero.</p>`; return; }

  el.innerHTML = `<div class="state-box"><div class="spinner"></div></div>`;
  try {
    const data = await apiGet({ action: "searchItems", q, filtro: S.filtro });
    const items = data.items || [];
    if (!items.length) {
      el.innerHTML = `<div class="state-box"><p>Sin resultados</p></div>`;
      return;
    }
    el.innerHTML = items.map(item => {
      const badgeClass = ESTADO_BADGE[item["Estado"]] || "badge-sinasignar";
      const icono = ICONOS[item["Categoría"]] || ICONO_DEFAULT;
      const sub = [item["Asignado a (Nombre)"], item["Área"]].filter(Boolean).join(" · ") || "Sin asignar";
      return `<div class="list-item" onclick="abrirFicha('${item["ID Ítem"]}')">
        <div class="list-icon">${icono}</div>
        <div class="list-body">
          <p class="list-name">${item["Descripción"] || item["ID Ítem"]}</p>
          <p class="list-sub">${sub}</p>
        </div>
        <span class="badge ${badgeClass}" style="font-size:11px;">${item["Estado"]}</span>
      </div>`;
    }).join("");
  } catch(e) {
    el.innerHTML = `<p style="color:var(--red); font-size:13px;">Error de conexión.</p>`;
  }
}

// ─────────────────────────────────────────────────────────────
//  DASHBOARD
// ─────────────────────────────────────────────────────────────
async function loadDashboard() {
  const el = document.getElementById("dashboard-content");
  el.innerHTML = `<div class="state-box"><div class="spinner"></div><p>Cargando...</p></div>`;
  if (!S.apiUrl) { el.innerHTML = `<p style="color:var(--text2); font-size:13px; padding:20px;">Configurá la URL del Apps Script primero.</p>`; return; }
  try {
    const data = await apiGet({ action: "getDashboard" });
    const pe   = data.porEstado    || {};
    const pc   = data.porCategoria || {};
    const total = data.total       || 0;

    const maxCat = Math.max(...Object.values(pc), 1);
    const catHtml = Object.entries(pc)
      .sort((a,b) => b[1] - a[1])
      .map(([cat, n]) => `
        <div class="bar-row">
          <div class="bar-label"><span>${cat}</span><span style="font-weight:600">${n}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round(n/maxCat*100)}%"></div></div>
        </div>`).join("");

    el.innerHTML = `
      <div class="metrics-grid">
        <div class="metric-card"><p class="metric-label">Total</p><p class="metric-value">${total.toLocaleString()}</p></div>
        <div class="metric-card"><p class="metric-label">Activos</p><p class="metric-value" style="color:var(--green)">${(pe["Activo"]||0).toLocaleString()}</p></div>
        <div class="metric-card"><p class="metric-label">Sin asignar</p><p class="metric-value" style="color:var(--yellow)">${(pe["Sin asignar"]||0).toLocaleString()}</p></div>
        <div class="metric-card"><p class="metric-label">Dañados</p><p class="metric-value" style="color:var(--red)">${(pe["Dañado"]||0).toLocaleString()}</p></div>
      </div>
      ${pe["En reparación"] ? `<div class="metrics-grid"><div class="metric-card" style="grid-column:span 2"><p class="metric-label">En reparación</p><p class="metric-value" style="color:var(--blue)">${pe["En reparación"].toLocaleString()}</p></div></div>` : ""}
      <div class="card">
        <p style="font-size:13px; font-weight:600; margin-bottom:12px;">Por categoría</p>
        ${catHtml}
      </div>`;
  } catch(e) {
    el.innerHTML = `<p style="color:var(--red); padding:20px; font-size:13px;">Error al cargar datos.</p>`;
  }
}

// ─────────────────────────────────────────────────────────────
//  CONFIGURACIÓN
// ─────────────────────────────────────────────────────────────
function guardarConfig() {
  const url = document.getElementById("config-url").value.trim();
  if (!url.startsWith("https://")) { alert("URL inválida. Debe empezar con https://"); return; }
  S.apiUrl = url;
  localStorage.setItem("inv_api_url", url);
  showToast("URL guardada correctamente");
}

// ─────────────────────────────────────────────────────────────
//  API HELPERS
// ─────────────────────────────────────────────────────────────
async function apiGet(params) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${S.apiUrl}?${qs}`);
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

async function apiPost(body) {
  const res = await fetch(S.apiUrl, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

// ─────────────────────────────────────────────────────────────
//  TOAST
// ─────────────────────────────────────────────────────────────
function showToast(msg) {
  let t = document.getElementById("toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "toast";
    t.style.cssText = "position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#1a202c;color:#fff;padding:10px 18px;border-radius:20px;font-size:13px;z-index:999;opacity:0;transition:opacity .2s;pointer-events:none;white-space:nowrap;";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.opacity = "1";
  setTimeout(() => { t.style.opacity = "0"; }, 2500);
}

// ─────────────────────────────────────────────────────────────
//  URL PARAMS (escaneo directo via QR)
// ─────────────────────────────────────────────────────────────
function checkUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (id) abrirFicha(id.toUpperCase());
}

// ─────────────────────────────────────────────────────────────
//  CIERRE DE MODALES
// ─────────────────────────────────────────────────────────────
document.getElementById("action-modal").addEventListener("click", function(e) {
  if (e.target === this) closeActionModal();
});
document.getElementById("pin-modal").addEventListener("click", function(e) {
  if (e.target === this) closePinModal();
});

// ─────────────────────────────────────────────────────────────
//  INIT
// ─────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  if (S.apiUrl) document.getElementById("config-url").value = S.apiUrl;
  updateAuthUI();
  showScreen("scan", false);
  checkUrlParams();
});
