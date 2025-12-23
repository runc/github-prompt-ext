const ext = globalThis.browser ?? globalThis.chrome;

const enabledEl = document.getElementById("enabled");
const openOptionsEl = document.getElementById("openOptions");

ext.storage.sync.get({ enabled: true }, ({ enabled }) => {
  enabledEl.checked = Boolean(enabled);
});

enabledEl.addEventListener("change", () => {
  ext.storage.sync.set({ enabled: enabledEl.checked });
});

openOptionsEl.addEventListener("click", (event) => {
  event.preventDefault();
  ext.runtime.openOptionsPage();
  window.close();
});

