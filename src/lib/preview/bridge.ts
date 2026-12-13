export interface BridgeErrorMessage {
  source: "architect-preview-bridge";
  type: "error" | "console_error";
  message: string;
  stack?: string;
}

export interface BridgeInspectMessage {
  source: "architect-preview-bridge";
  type: "inspect_select";
  componentName: string;
  tagName: string;
  snippet: string;
}

export type PreviewBridgeEvent = BridgeErrorMessage | BridgeInspectMessage;

const BRIDGE_SCRIPT = `<script>
(function() {
  var inspectEnabled = false;
  var hoveredEl = null;
  var badgeEl = null;

  function post(payload) {
    try {
      window.parent.postMessage(Object.assign({ source: "architect-preview-bridge" }, payload), "*");
    } catch (e) {}
  }

  window.addEventListener("error", function(ev) {
    post({
      type: "error",
      message: ev.message || "Runtime error in preview",
      stack: ev.filename ? (ev.filename + ":" + ev.lineno) : undefined
    });
  });

  window.addEventListener("unhandledrejection", function(ev) {
    var reason = ev.reason && ev.reason.message ? ev.reason.message : String(ev.reason || "Unhandled promise rejection");
    post({ type: "error", message: reason });
  });

  var origError = console.error;
  console.error = function() {
    var args = Array.prototype.slice.call(arguments).map(function(a) { return String(a); }).join(" ");
    post({ type: "console_error", message: args });
    if (origError) return origError.apply(console, arguments);
  };

  function ensureBadge() {
    if (badgeEl) return badgeEl;
    badgeEl = document.createElement("div");
    badgeEl.style.position = "fixed";
    badgeEl.style.zIndex = "99999";
    badgeEl.style.pointerEvents = "none";
    badgeEl.style.background = "#0E7C66";
    badgeEl.style.color = "#FFFFFF";
    badgeEl.style.fontSize = "11px";
    badgeEl.style.fontFamily = "Inter, system-ui, sans-serif";
    badgeEl.style.padding = "2px 6px";
    badgeEl.style.borderRadius = "4px";
    badgeEl.style.display = "none";
    document.body.appendChild(badgeEl);
    return badgeEl;
  }

  function clearHighlight() {
    if (hoveredEl) {
      hoveredEl.style.outline = "";
      hoveredEl = null;
    }
    if (badgeEl) badgeEl.style.display = "none";
  }

  document.addEventListener("mousemove", function(e) {
    if (!inspectEnabled) return;
    var target = e.target && e.target.closest ? e.target.closest("[data-component]") : null;
    if (hoveredEl && hoveredEl !== target) {
      hoveredEl.style.outline = "";
    }
    if (!target) {
      clearHighlight();
      return;
    }
    hoveredEl = target;
    target.style.outline = "2px solid #0E7C66";
    var badge = ensureBadge();
    badge.textContent = target.getAttribute("data-component") || target.tagName.toLowerCase();
    var rect = target.getBoundingClientRect();
    badge.style.left = Math.max(4, rect.left) + "px";
    badge.style.top = Math.max(4, rect.top - 22) + "px";
    badge.style.display = "block";
  }, true);

  document.addEventListener("click", function(e) {
    if (!inspectEnabled) return;
    var target = e.target && e.target.closest ? e.target.closest("[data-component]") : null;
    if (!target) return;
    e.preventDefault();
    e.stopPropagation();
    post({
      type: "inspect_select",
      componentName: target.getAttribute("data-component") || target.tagName.toLowerCase(),
      tagName: target.tagName.toLowerCase(),
      snippet: (target.outerHTML || "").slice(0, 180)
    });
  }, true);

  window.addEventListener("message", function(ev) {
    var data = ev.data;
    if (!data || data.source !== "architect-preview-host") return;
    if (data.type === "set_inspect") {
      inspectEnabled = Boolean(data.enabled);
      if (!inspectEnabled) clearHighlight();
    }
    if (data.type === "trigger_test_error") {
      setTimeout(function() {
        throw new Error("Simulated preview runtime error: Cannot read properties of undefined (reading 'status')");
      }, 0);
    }
  });
})();
</script>`;

export function injectPreviewBridge(html: string): string {
  if (html.includes("architect-preview-bridge")) return html;
  if (html.includes("</body>")) {
    return html.replace("</body>", `${BRIDGE_SCRIPT}\n</body>`);
  }
  return `${html}\n${BRIDGE_SCRIPT}`;
}
