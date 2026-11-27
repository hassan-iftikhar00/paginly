/*!
 * Paginly chat widget. Install with one line:
 *   <script src="https://YOUR-HOST/widget.js" data-key="wk_..." async></script>
 * Optional attributes: data-position="left", data-nudge="Questions? Ask us".
 * Page API: window.Paginly.open() / close() / toggle() / ask("question")
 */
(function () {
  "use strict";
  if (window.Paginly && window.Paginly.__loaded) return;

  var script =
    document.currentScript || document.querySelector('script[data-key][src*="widget.js"]');
  if (!script) return;

  var key = script.getAttribute("data-key");
  if (!key) {
    console.warn("[Paginly] Missing data-key on the widget script tag.");
    return;
  }
  var origin = new URL(script.src, location.href).origin;
  var side = script.getAttribute("data-position") === "left" ? "left" : "right";
  var nudgeText = script.getAttribute("data-nudge") || "Questions? Ask us";

  var api = { __loaded: true, open: noop, close: noop, toggle: noop, ask: noop };
  window.Paginly = api;
  function noop() {}

  fetch(origin + "/api/config?key=" + encodeURIComponent(key))
    .then(function (r) {
      if (!r.ok) throw new Error("config " + r.status);
      return r.json();
    })
    .then(init)
    .catch(function (e) {
      console.warn("[Paginly] Widget not shown:", e && e.message ? e.message : e);
    });

  function readableOn(hex) {
    var c = [1, 3, 5].map(function (i) {
      var v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    var L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return 1.05 / (L + 0.05) >= (L + 0.05) / 0.0618 ? "#ffffff" : "#0b1f1d";
  }

  function init(cfg) {
    var brand = /^#[0-9a-fA-F]{6}$/.test(cfg.brandColor) ? cfg.brandColor : "#0f766e";
    var fg = readableOn(brand);
    var name = String(cfg.name || "us");

    var host = document.createElement("div");
    host.setAttribute("data-paginly", "");
    var root = host.attachShadow({ mode: "open" });

    root.innerHTML =
      "<style>" +
      ":host{all:initial}" +
      "*{box-sizing:border-box}" +
      ".wrap{position:fixed;bottom:20px;" + side + ":20px;z-index:2147483000;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}" +
      ".launcher{display:grid;place-items:center;width:60px;height:60px;border:0;border-radius:50%;cursor:pointer;background:" + brand + ";color:" + fg + ";box-shadow:0 8px 24px rgba(8,63,59,.28),0 2px 6px rgba(8,63,59,.2);transition:transform .25s cubic-bezier(.16,1,.3,1),box-shadow .25s}" +
      ".launcher:hover{transform:translateY(-2px) scale(1.04)}" +
      ".launcher:focus-visible{outline:3px solid " + brand + ";outline-offset:3px}" +
      ".launcher svg{width:28px;height:28px;grid-area:1/1;transition:transform .3s cubic-bezier(.16,1,.3,1),opacity .2s}" +
      ".launcher .x{opacity:0;transform:rotate(-60deg) scale(.6)}" +
      ".open .launcher .chat{opacity:0;transform:rotate(60deg) scale(.6)}" +
      ".open .launcher .x{opacity:1;transform:none}" +
      ".nudge{position:absolute;bottom:72px;" + side + ":0;white-space:nowrap;background:#fff;color:#0e2422;font-size:14.5px;font-weight:600;padding:10px 14px;border-radius:14px;box-shadow:0 6px 22px rgba(8,63,59,.18),0 1px 3px rgba(8,63,59,.12);border:0;cursor:pointer;opacity:0;transform:translateY(6px);pointer-events:none;transition:opacity .3s,transform .4s cubic-bezier(.16,1,.3,1)}" +
      ".nudge.show{opacity:1;transform:none;pointer-events:auto}" +
      ".panel{position:absolute;bottom:76px;" + side + ":0;width:384px;height:min(640px,calc(100dvh - 120px));border-radius:20px;overflow:hidden;background:#fff;box-shadow:0 18px 50px rgba(8,63,59,.28),0 3px 10px rgba(8,63,59,.16);opacity:0;visibility:hidden;transform:translateY(14px) scale(.97);transform-origin:bottom " + side + ";transition:opacity .25s ease,transform .35s cubic-bezier(.16,1,.3,1),visibility 0s linear .35s}" +
      ".open .panel{opacity:1;visibility:visible;transform:none;transition:opacity .25s ease,transform .35s cubic-bezier(.16,1,.3,1),visibility 0s}" +
      "iframe{display:block;width:100%;height:100%;border:0}" +
      "@media (max-width:520px){" +
      ".panel{position:fixed;inset:0;width:100%;height:100dvh;border-radius:0;bottom:auto}" +
      ".open .launcher{opacity:0;pointer-events:none}" +
      ".wrap{bottom:16px;" + side + ":16px}" +
      "}" +
      "@media (prefers-reduced-motion:reduce){.panel,.launcher,.launcher svg,.nudge{transition:none}}" +
      "</style>" +
      '<div class="wrap" id="wrap">' +
      '<button class="nudge" id="nudge" type="button"></button>' +
      '<div class="panel" id="panel" role="dialog" aria-label="Chat with ' + escapeHtml(name) + '" aria-hidden="true"></div>' +
      '<button class="launcher" id="launcher" type="button" aria-expanded="false" aria-label="Open chat with ' + escapeHtml(name) + '">' +
      '<svg class="chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.5-4.6A8 8 0 1121 12z"/><path d="M8.5 11.5h7M8.5 14.5h4"/></svg>' +
      '<svg class="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
      "</button></div>";

    var wrap = root.getElementById("wrap");
    var launcher = root.getElementById("launcher");
    var panel = root.getElementById("panel");
    var nudge = root.getElementById("nudge");
    nudge.textContent = nudgeText;

    var iframe = null;
    var ready = false;
    var queue = [];
    var isOpen = false;

    function post(msg) {
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage(Object.assign({ source: "paginly" }, msg), origin);
      }
    }
    function ensureIframe() {
      if (iframe) return;
      iframe = document.createElement("iframe");
      iframe.src = origin + "/embed/" + encodeURIComponent(key);
      iframe.title = "Chat with " + name;
      panel.appendChild(iframe);
    }
    function hideNudge() {
      nudge.classList.remove("show");
      try { sessionStorage.setItem("paginly_nudge", "1"); } catch (e) {}
    }
    function open() {
      if (isOpen) return;
      ensureIframe();
      isOpen = true;
      wrap.classList.add("open");
      panel.setAttribute("aria-hidden", "false");
      launcher.setAttribute("aria-expanded", "true");
      launcher.setAttribute("aria-label", "Close chat");
      hideNudge();
      if (ready) post({ type: "focus" });
    }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      wrap.classList.remove("open");
      panel.setAttribute("aria-hidden", "true");
      launcher.setAttribute("aria-expanded", "false");
      launcher.setAttribute("aria-label", "Open chat with " + name);
      launcher.focus({ preventScroll: true });
    }
    function toggle() { isOpen ? close() : open(); }
    function ask(text) {
      open();
      var msg = { type: "ask", text: String(text || "").slice(0, 500) };
      if (ready) post(msg); else queue.push(msg);
    }

    launcher.addEventListener("click", toggle);
    nudge.addEventListener("click", open);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen) close();
    });
    window.addEventListener("message", function (e) {
      if (e.origin !== origin || !iframe || e.source !== iframe.contentWindow) return;
      var d = e.data;
      if (!d || d.source !== "paginly") return;
      if (d.type === "ready") {
        ready = true;
        while (queue.length) post(queue.shift());
        if (isOpen) post({ type: "focus" });
      }
      if (d.type === "close") close();
    });

    api.open = open;
    api.close = close;
    api.toggle = toggle;
    api.ask = ask;

    function mount() {
      document.body.appendChild(host);
      document.dispatchEvent(new CustomEvent("paginly:ready"));
      var seen = false;
      try { seen = sessionStorage.getItem("paginly_nudge") === "1"; } catch (e) {}
      if (!seen) {
        setTimeout(function () { if (!isOpen) nudge.classList.add("show"); }, 3000);
        setTimeout(function () { nudge.classList.remove("show"); }, 11000);
      }
    }
    if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
})();
