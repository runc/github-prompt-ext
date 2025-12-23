const ext = globalThis.browser ?? globalThis.chrome;

const DEFAULTS = { highlightColor: "#ffd54f", outlineWidth: 2 };

const form = document.getElementById("form");
const highlightColorEl = document.getElementById("highlightColor");
const outlineWidthEl = document.getElementById("outlineWidth");
const resetEl = document.getElementById("reset");
const statusEl = document.getElementById("status");

function setStatus(text) {
  statusEl.textContent = text;
  if (!text) return;
  window.clearTimeout(setStatus._t);
  setStatus._t = window.setTimeout(() => setStatus(""), 1200);
}

function load() {
  ext.storage.sync.get(DEFAULTS, (config) => {
    highlightColorEl.value = config.highlightColor ?? DEFAULTS.highlightColor;
    outlineWidthEl.value = String(config.outlineWidth ?? DEFAULTS.outlineWidth);
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const outlineWidth = Math.max(
    1,
    Math.min(10, Number.parseInt(outlineWidthEl.value || "2", 10))
  );

  ext.storage.sync.set(
    {
      highlightColor: highlightColorEl.value || DEFAULTS.highlightColor,
      outlineWidth
    },
    () => setStatus("已保存")
  );
});

resetEl.addEventListener("click", () => {
  ext.storage.sync.set(DEFAULTS, () => {
    load();
    setStatus("已重置");
  });
});

load();

