/* Conectar el modelo desde el panel: proveedor, URL, modelo y API key.
   Guarda en el .env del servidor local (POST /api/config) y prueba la conexión (POST /api/config/probar).
   La key viaja solo al servidor local, que nunca la devuelve. Se abre sola si falta la key. */
(function () {
  "use strict";

  var PROVEEDORES = [
    { id: "zai", nombre: "Z.ai (GLM)", url: "https://api.z.ai/api/paas/v4", modelo: "glm-5.4",
      nota: "Usa la API general de pago por uso de Z.ai, no el GLM Coding Plan: su política no permite usarlo aquí." },
    { id: "deepseek", nombre: "DeepSeek", url: "https://api.deepseek.com/v1", modelo: "deepseek-chat", nota: "" },
    { id: "openrouter", nombre: "OpenRouter", url: "https://openrouter.ai/api/v1", modelo: "z-ai/glm-4.6",
      nota: "Con OpenRouter eliges entre muchos modelos; el que uses tiene que soportar herramientas (tool calling)." },
    { id: "ollama", nombre: "Ollama en tu PC", url: "http://localhost:11434/v1", modelo: "qwen2.5:14b",
      nota: "No necesita key. Los modelos locales pequeños pueden fallar al usar herramientas." },
    { id: "otro", nombre: "Otro compatible con OpenAI", url: "", modelo: "", nota: "Cualquier proveedor con /chat/completions y tool calling." },
  ];

  var estado = { config: null, autoAbierto: false, ocupado: false };
  function $(id) { return document.getElementById(id); }

  function proveedorDeUrl(url) {
    url = String(url || "").replace(/\/+$/, "");
    for (var i = 0; i < PROVEEDORES.length; i++) if (PROVEEDORES[i].url && PROVEEDORES[i].url === url) return PROVEEDORES[i];
    if (/localhost:11434/.test(url)) return PROVEEDORES[3];
    return PROVEEDORES[4];
  }

  function construir() {
    var sec = $("config");
    if (!sec || sec.dataset.listo) return sec;
    sec.dataset.listo = "1";
    sec.innerHTML =
      '<div class="cf-barra"><strong id="cfTitulo">Conecta tu modelo</strong><span class="espacio"></span>' +
      '<button type="button" id="cfCerrar" class="sec chico" title="Cerrar" aria-label="Cerrar">×</button></div>' +
      '<form id="cfForm" class="cf-form" novalidate>' +
      '<p class="muted cf-intro">Yupana es gratis: usa tu propia cuenta de IA. La key se guarda solo en tu PC, en el archivo .env.</p>' +
      '<label for="cfProveedor">Proveedor</label>' +
      '<select id="cfProveedor">' + PROVEEDORES.map(function (p) { return '<option value="' + p.id + '">' + p.nombre + "</option>"; }).join("") + "</select>" +
      '<p id="cfNota" class="muted cf-nota"></p>' +
      '<label for="cfUrl">URL de la API</label><input type="text" id="cfUrl" autocomplete="off" spellcheck="false" placeholder="https://…/v1">' +
      '<label for="cfModelo">Modelo</label><input type="text" id="cfModelo" autocomplete="off" spellcheck="false" placeholder="glm-5.4">' +
      '<label for="cfKey">API key</label><input type="password" id="cfKey" autocomplete="off" spellcheck="false">' +
      '<div class="cf-botones"><button type="button" id="cfProbar" class="sec">Probar conexión</button><button type="submit" id="cfGuardar">Guardar</button></div>' +
      '<p id="cfResultado" class="cf-resultado" role="status" aria-live="polite"></p>' +
      "</form>";
    $("cfProveedor").addEventListener("change", function () { aplicarProveedor(this.value, true); });
    $("cfCerrar").addEventListener("click", cerrar);
    $("cfProbar").addEventListener("click", function () { enviar("/api/config/probar"); });
    $("cfForm").addEventListener("submit", function (e) { e.preventDefault(); enviar("/api/config"); });
    return sec;
  }

  function aplicarProveedor(id, rellenar) {
    var p = PROVEEDORES.filter(function (x) { return x.id === id; })[0] || PROVEEDORES[4];
    $("cfNota").textContent = p.nota;
    $("cfNota").hidden = !p.nota;
    if (rellenar) { $("cfUrl").value = p.url; $("cfModelo").value = p.modelo; }
    actualizarPlaceholderKey();
  }

  function actualizarPlaceholderKey() {
    var c = estado.config || {};
    var host = "";
    try { host = new URL($("cfUrl").value.trim()).host; } catch (e) { /* URL incompleta */ }
    var local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
    $("cfKey").placeholder = local ? "No hace falta para un modelo en tu PC" : (c.hasKey && host && host === c.provider ? "Ya hay una key guardada; déjalo vacío para mantenerla" : "Pega aquí tu API key");
  }

  function resultado(texto, clase) { var r = $("cfResultado"); r.textContent = texto; r.className = "cf-resultado " + (clase || ""); }

  async function enviar(ruta) {
    if (estado.ocupado) return;
    estado.ocupado = true;
    var guardar = ruta === "/api/config";
    $("cfProbar").disabled = $("cfGuardar").disabled = true;
    resultado(guardar ? "Guardando…" : "Probando con una pregunta corta…", "");
    try {
      var r = await fetch(ruta, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: $("cfUrl").value, model: $("cfModelo").value, apiKey: $("cfKey").value }) });
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok) { resultado(j.error || "No se pudo (HTTP " + r.status + ").", "mal"); return; }
      if (!guardar) { resultado(j.ok ? j.mensaje : j.error, j.ok ? "ok" : "mal"); return; }
      $("cfKey").value = "";
      estado.config = Object.assign({}, estado.config || {}, j);
      actualizarPlaceholderKey();
      resultado("Listo: Yupana usa " + j.model + " de " + j.provider + "." + (j.aviso ? " " + j.aviso : ""), j.aviso ? "mal" : "ok");
      document.dispatchEvent(new CustomEvent("yupana-config-guardada", { detail: j }));
      if (!j.aviso) setTimeout(function () { if ($("cfResultado").className.indexOf("ok") >= 0) cerrar(); }, 2500);
    } catch (e) {
      resultado("El servidor local no responde. Ábrelo con el acceso directo de Yupana y vuelve a intentar.", "mal");
    } finally {
      estado.ocupado = false;
      $("cfProbar").disabled = $("cfGuardar").disabled = false;
    }
  }

  function abrir(config, automatico) {
    if (config) estado.config = config;
    if (automatico) { if (estado.autoAbierto) return; estado.autoAbierto = true; }
    var sec = construir();
    if (!sec) return;
    var c = estado.config || {};
    var p = c.baseUrl ? proveedorDeUrl(c.baseUrl) : PROVEEDORES[0];
    $("cfProveedor").value = p.id;
    aplicarProveedor(p.id, false);
    $("cfUrl").value = c.baseUrl || p.url;
    $("cfModelo").value = c.model || p.modelo;
    $("cfTitulo").textContent = c.hasKey ? "Tu modelo" : "Conecta tu modelo";
    actualizarPlaceholderKey();
    resultado(c.envManda ? "Una variable de entorno de Windows manda sobre el .env: lo que guardes aquí no tendrá efecto hasta borrarla." : "", c.envManda ? "mal" : "");
    sec.hidden = false;
    setTimeout(function () { (c.hasKey ? $("cfModelo") : $("cfKey")).focus(); }, 0);
  }
  function cerrar() { var sec = $("config"); if (sec) sec.hidden = true; }

  document.addEventListener("DOMContentLoaded", function () {
    var b = $("verConfig");
    if (b) b.addEventListener("click", function () { var sec = $("config"); if (sec && !sec.hidden) cerrar(); else abrir(null, false); });
    document.addEventListener("input", function (e) { if (e.target && e.target.id === "cfUrl") actualizarPlaceholderKey(); });
  });

  window.YupanaConfig = { abrir: abrir, cerrar: cerrar, actualizar: function (c) { estado.config = c; }, PROVEEDORES: PROVEEDORES };
})();
