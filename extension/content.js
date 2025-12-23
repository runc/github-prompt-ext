const ext = globalThis.browser ?? globalThis.chrome;

const STYLE_ID = "native-ext-starter-style";
const BALL_HOST_ID = "native-ext-starter-ball-host";
const PANEL_HOST_ID = "native-ext-starter-panel-host";
const BALL_DEFAULT_Y = 0.4; // viewport ratio

const PROMPT_TEMPLATE_META = [
  { id: "video_30s", label: "短视频介绍（30s）" },
  { id: "video_60s", label: "短视频（60s）" },
  { id: "dynamic", label: "动态" }
];

const PROMPT_TEMPLATE_FILES = {
  video_30s: "prompts/video_30s.txt",
  video_60s: "prompts/video_60s.txt",
  dynamic: "prompts/dynamic.txt"
};

const DEFAULT_PROMPT_TEMPLATES = {
  video_30s: "",
  video_60s: "",
  dynamic: ""
};

let latestConfig = null;
let panelState = {
  open: false,
  activeTemplateId: "video_30s",
  promptTemplates: { ...DEFAULT_PROMPT_TEMPLATES }
};

function ensureStyle({ highlightColor, outlineWidth }) {
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.documentElement.appendChild(style);
  }

  // NOTE: Link highlight is intentionally disabled for now.
  // Re-enable by restoring the CSS rule below and calling `ensureStyle()` in `applyConfig()`.
  //
  // const width = Number.isFinite(Number(outlineWidth)) ? Number(outlineWidth) : 2;
  // style.textContent = `
  //   a[href] {
  //     outline: ${Math.max(1, width)}px solid ${highlightColor || "#ffd54f"};
  //     outline-offset: 2px;
  //     border-radius: 2px;
  //   }
  // `;
  style.textContent = "";
}

function removeStyle() {
  document.getElementById(STYLE_ID)?.remove();
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function ensureBallHost() {
  let host = document.getElementById(BALL_HOST_ID);
  if (host) return host;

  host = document.createElement("div");
  host.id = BALL_HOST_ID;
  host.style.cssText = [
    "position:fixed",
    "inset:auto 16px auto auto",
    "z-index:2147483647",
    "pointer-events:auto"
  ].join(";");

  document.documentElement.appendChild(host);
  return host;
}

function removeBall() {
  document.getElementById(BALL_HOST_ID)?.remove();
}

function ensurePanelHost() {
  let host = document.getElementById(PANEL_HOST_ID);
  if (host) return host;

  host = document.createElement("div");
  host.id = PANEL_HOST_ID;
  host.style.cssText = [
    "position:fixed",
    "inset:0",
    "z-index:2147483647",
    "pointer-events:none"
  ].join(";");

  document.documentElement.appendChild(host);
  return host;
}

function removePanel() {
  document.getElementById(PANEL_HOST_ID)?.remove();
}

function setPanelOpen(open) {
  panelState.open = Boolean(open);
  const host = document.getElementById(PANEL_HOST_ID);
  if (!host) return;
  host.style.pointerEvents = panelState.open ? "auto" : "none";
  host.toggleAttribute("data-open", panelState.open);
}

function getSync(defaults) {
  return new Promise((resolve) => {
    ext.storage.sync.get(defaults, (items) => resolve(items || defaults));
  });
}

function setSync(items) {
  return new Promise((resolve) => {
    ext.storage.sync.set(items, () => resolve());
  });
}

async function loadTemplateDefault(templateId) {
  const relPath = PROMPT_TEMPLATE_FILES?.[templateId];
  if (!relPath) return "";
  try {
    const url = ext.runtime.getURL(relPath);
    const res = await fetch(url, { cache: "no-cache" });
    if (!res.ok) return "";
    return await res.text();
  } catch {
    return "";
  }
}

async function ensureTemplateTextLoaded(templateId) {
  const existing = panelState.promptTemplates?.[templateId];
  if (typeof existing === "string" && existing.trim().length > 0) return existing;

  const fallback = await loadTemplateDefault(templateId);
  if (typeof fallback === "string" && fallback.length > 0) {
    panelState.promptTemplates = panelState.promptTemplates || { ...DEFAULT_PROMPT_TEMPLATES };
    panelState.promptTemplates[templateId] = fallback;
    await setSync({ promptTemplates: panelState.promptTemplates });
  }
  return fallback || existing || "";
}

function updatePanelAccent(root, highlightColor) {
  root?.querySelector(".panel")?.style.setProperty("--accent", highlightColor || "#ffd54f");
}

function renderPromptPanelShell(config) {
  const host = ensurePanelHost();

  if (!host.shadowRoot) {
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { all: initial; }
        *, *::before, *::after { box-sizing: border-box; }

        .panel {
          --accent: ${config?.highlightColor || "#ffd54f"};
          pointer-events: none;
          position: fixed;
          inset: 0;
          display: grid;
          place-items: center;
        }

        :host([data-open]) .panel { pointer-events: auto; }

        .backdrop {
          position: absolute;
          inset: 0;
          background: rgba(0,0,0,0.42);
          backdrop-filter: blur(6px);
          opacity: 0;
          transition: opacity 160ms ease;
        }

        :host([data-open]) .backdrop { opacity: 1; }

        .card {
          position: relative;
          width: min(520px, calc(100vw - 32px));
          max-height: min(560px, calc(100vh - 32px));
          display: grid;
          grid-template-rows: auto auto 1fr auto;
          gap: 12px;
          padding: 16px;
          border-radius: 16px;
          box-sizing: border-box;
          background: color-mix(in oklab, Canvas 94%, rgba(255,255,255,0.7) 6%);
          border: 1px solid color-mix(in oklab, var(--accent) 28%, rgba(255,255,255,0.75) 72%);
          box-shadow:
            0 24px 60px rgba(0,0,0,0.35),
            0 2px 10px rgba(0,0,0,0.16);
          transform: translateY(6px) scale(0.985);
          opacity: 0;
          transition: opacity 160ms ease, transform 160ms ease;
          overflow: hidden;
        }

        :host([data-open]) .card {
          opacity: 1;
          transform: translateY(0px) scale(1);
        }

        @media (prefers-reduced-motion: reduce) {
          .backdrop, .card { transition: none; }
        }

        .header {
          display: flex;
          align-items: start;
          justify-content: space-between;
          gap: 12px;
        }

        .titleWrap { display: grid; gap: 4px; }
        .title {
          margin: 0;
          font: 700 14px/1.2 system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
          color: color-mix(in oklab, CanvasText 88%, white 12%);
          letter-spacing: 0.01em;
        }
        .subtitle {
          margin: 0;
          font: 500 12px/1.3 system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
          color: color-mix(in oklab, CanvasText 55%, white 45%);
        }

        .iconBtn {
          appearance: none;
          border: 0;
          background: transparent;
          padding: 8px;
          border-radius: 10px;
          cursor: pointer;
          color: color-mix(in oklab, CanvasText 70%, white 30%);
        }
        .iconBtn:hover {
          background: color-mix(in oklab, var(--accent) 14%, transparent 86%);
          color: color-mix(in oklab, CanvasText 90%, white 10%);
        }

        .row {
          display: grid;
          grid-template-columns: 1fr;
          gap: 8px;
          min-width: 0;
        }

        label {
          font: 600 12px/1.1 system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
          color: color-mix(in oklab, CanvasText 72%, white 28%);
        }

        select, textarea, button {
          font: 500 13px/1.4 system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
          box-sizing: border-box;
        }

        select {
          width: 100%;
          padding: 10px 12px;
          border-radius: 12px;
          border: 1px solid color-mix(in oklab, CanvasText 18%, transparent 82%);
          background: color-mix(in oklab, Canvas 96%, rgba(255,255,255,0.7) 4%);
          color: color-mix(in oklab, CanvasText 88%, white 12%);
          outline: none;
        }
        select:focus {
          border-color: color-mix(in oklab, var(--accent) 58%, rgba(0,0,0,0.1) 42%);
          box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 22%, transparent 78%);
        }

        textarea {
          width: 100%;
          height: 240px;
          resize: vertical;
          padding: 12px;
          border-radius: 12px;
          border: 1px solid color-mix(in oklab, CanvasText 18%, transparent 82%);
          background: color-mix(in oklab, Canvas 96%, rgba(255,255,255,0.7) 4%);
          color: color-mix(in oklab, CanvasText 88%, white 12%);
          outline: none;
        }
        textarea:focus {
          border-color: color-mix(in oklab, var(--accent) 58%, rgba(0,0,0,0.1) 42%);
          box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 22%, transparent 78%);
        }

        .footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .status {
          font: 500 12px/1.2 system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
          color: color-mix(in oklab, CanvasText 58%, white 42%);
          min-height: 14px;
        }

        .actions {
          display: flex;
          gap: 8px;
          justify-content: end;
        }

        button {
          appearance: none;
          border: 1px solid color-mix(in oklab, CanvasText 16%, transparent 84%);
          border-radius: 12px;
          padding: 10px 12px;
          background: color-mix(in oklab, Canvas 96%, rgba(255,255,255,0.7) 4%);
          color: color-mix(in oklab, CanvasText 88%, white 12%);
          cursor: pointer;
          outline: none;
        }

        button.primary {
          border-color: color-mix(in oklab, var(--accent) 42%, rgba(0,0,0,0.08) 58%);
          background: color-mix(in oklab, var(--accent) 24%, Canvas 76%);
        }

        button:hover {
          border-color: color-mix(in oklab, CanvasText 26%, transparent 74%);
          filter: saturate(1.05);
        }

        button:active { transform: translateY(0.5px); }
      </style>

      <div class="panel" role="dialog" aria-modal="true" aria-label="Prompt 模板">
        <div class="backdrop" part="backdrop"></div>
        <div class="card" part="card">
          <div class="header">
            <div class="titleWrap">
              <h2 class="title">Prompt 模板</h2>
              <p class="subtitle">选择模板并编辑提示词（内容稍后补充）</p>
            </div>
            <button class="iconBtn" type="button" id="closeBtn" aria-label="关闭">✕</button>
          </div>

          <div class="row">
            <label for="templateSelect">模板</label>
            <select id="templateSelect"></select>
          </div>

          <div class="row">
            <label for="promptText">提示词</label>
            <textarea id="promptText" placeholder="此处填写该模板的提示词内容…"></textarea>
          </div>

          <div class="footer">
            <div class="status" id="status" aria-live="polite"></div>
            <div class="actions">
              <button type="button" id="copyBtn">复制</button>
              <button class="primary" type="button" id="saveBtn">保存</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const backdrop = root.querySelector(".backdrop");
    const closeBtn = root.getElementById("closeBtn");
    const templateSelect = root.getElementById("templateSelect");
    const promptText = root.getElementById("promptText");
    const saveBtn = root.getElementById("saveBtn");
    const copyBtn = root.getElementById("copyBtn");
    const statusEl = root.getElementById("status");

    let statusTimer = 0;
    let autosaveTimer = 0;

    function setStatus(text) {
      statusEl.textContent = text || "";
      if (!text) return;
      window.clearTimeout(statusTimer);
      statusTimer = window.setTimeout(() => {
        statusEl.textContent = "";
      }, 1200);
    }

    function fillSelect() {
      templateSelect.innerHTML = PROMPT_TEMPLATE_META.map(
        (t) => `<option value="${t.id}">${t.label}</option>`
      ).join("");
    }

    function syncUIFromState() {
      templateSelect.value = panelState.activeTemplateId;
      promptText.value = panelState.promptTemplates?.[panelState.activeTemplateId] ?? "";
    }

    function updateStateFromTextarea() {
      const id = templateSelect.value;
      panelState.activeTemplateId = id;
      panelState.promptTemplates = panelState.promptTemplates || { ...DEFAULT_PROMPT_TEMPLATES };
      panelState.promptTemplates[id] = promptText.value;
    }

    async function saveNow() {
      updateStateFromTextarea();
      await setSync({
        activeTemplateId: panelState.activeTemplateId,
        promptTemplates: panelState.promptTemplates
      });
      setStatus("已保存");
    }

    async function copyNow() {
      updateStateFromTextarea();
      const text = panelState.promptTemplates?.[panelState.activeTemplateId] ?? "";
      try {
        await navigator.clipboard.writeText(text);
        setStatus("已复制");
      } catch {
        setStatus("复制失败（请手动选择复制）");
        promptText.focus();
        promptText.select();
      }
    }

    function closePanel() {
      setPanelOpen(false);
    }

    function onEscape(event) {
      if (!panelState.open) return;
      if (event.key !== "Escape") return;
      event.preventDefault();
      closePanel();
    }

    fillSelect();
    syncUIFromState();

    backdrop.addEventListener("click", closePanel);
    closeBtn.addEventListener("click", closePanel);
    window.addEventListener("keydown", onEscape, true);

    templateSelect.addEventListener("change", async () => {
      panelState.activeTemplateId = templateSelect.value;
      await setSync({ activeTemplateId: panelState.activeTemplateId });
      promptText.value = await ensureTemplateTextLoaded(panelState.activeTemplateId);
    });

    promptText.addEventListener("input", () => {
      updateStateFromTextarea();
      setStatus("已修改（自动保存中）");
      window.clearTimeout(autosaveTimer);
      autosaveTimer = window.setTimeout(() => {
        void setSync({ promptTemplates: panelState.promptTemplates }).then(() => {
          if (panelState.open) setStatus("已自动保存");
        });
      }, 600);
    });

    saveBtn.addEventListener("click", () => {
      void saveNow();
    });

    copyBtn.addEventListener("click", () => {
      void copyNow();
    });
  } else {
    updatePanelAccent(host.shadowRoot, config?.highlightColor);
  }

  updatePanelAccent(host.shadowRoot, config?.highlightColor);
  return host.shadowRoot;
}

async function openPromptPanel(config) {
  const root = renderPromptPanelShell(config);

  const { activeTemplateId, promptTemplates } = await getSync({
    activeTemplateId: "video_30s",
    promptTemplates: DEFAULT_PROMPT_TEMPLATES
  });

  panelState.activeTemplateId = PROMPT_TEMPLATE_META.some((t) => t.id === activeTemplateId)
    ? activeTemplateId
    : "video_30s";
  panelState.promptTemplates = { ...DEFAULT_PROMPT_TEMPLATES, ...(promptTemplates || {}) };

  root.getElementById("templateSelect").value = panelState.activeTemplateId;
  root.getElementById("promptText").value = await ensureTemplateTextLoaded(
    panelState.activeTemplateId
  );

  setPanelOpen(true);
  root.getElementById("promptText")?.focus();
}

function closePromptPanel() {
  setPanelOpen(false);
}

function renderBall({ highlightColor, ballY }) {
  const host = ensureBallHost();

  const yRatio =
    typeof ballY === "number" && Number.isFinite(ballY) ? ballY : BALL_DEFAULT_Y;

  const topPx = Math.round(clamp(window.innerHeight * yRatio, 12, window.innerHeight - 66));
  host.style.top = `${topPx}px`;

  if (host.shadowRoot) {
    host.shadowRoot.querySelector(".ball")?.style.setProperty(
      "--accent",
      highlightColor || "#ffd54f"
    );
    return;
  }

  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      :host { all: initial; }
      .wrap { pointer-events: none; }
      .ball {
        pointer-events: auto;
        -webkit-tap-highlight-color: transparent;
        touch-action: none;
        user-select: none;
        cursor: grab;

        width: 56px;
        height: 56px;
        border-radius: 999px;

        display: grid;
        place-items: center;

        font: 600 14px/1 system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
        letter-spacing: 0.08em;
        text-indent: 0.08em;
        color: color-mix(in oklab, CanvasText 88%, white 12%);

        --accent: ${highlightColor || "#ffd54f"};
        background:
          radial-gradient(120% 120% at 30% 20%, color-mix(in oklab, var(--accent) 55%, white 45%) 0%, rgba(255,255,255,0) 55%),
          radial-gradient(120% 120% at 70% 80%, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0) 60%),
          color-mix(in oklab, Canvas 78%, var(--accent) 22%);

        border: 1px solid color-mix(in oklab, var(--accent) 35%, white 65%);
        box-shadow:
          0 10px 26px rgba(0,0,0,0.25),
          0 2px 6px rgba(0,0,0,0.14),
          inset 0 1px 0 rgba(255,255,255,0.35);

        backdrop-filter: blur(10px);
        transform: translateZ(0);
        transition: transform 160ms ease, box-shadow 160ms ease, filter 160ms ease;
      }

      @media (prefers-reduced-motion: reduce) {
        .ball { transition: none; }
      }

      .ball:hover {
        transform: translateY(-1px);
        box-shadow:
          0 14px 32px rgba(0,0,0,0.26),
          0 3px 8px rgba(0,0,0,0.16),
          inset 0 1px 0 rgba(255,255,255,0.4);
        filter: saturate(1.05);
      }

      .ball:active {
        cursor: grabbing;
        transform: translateY(0px) scale(0.98);
      }

      .ring {
        position: absolute;
        inset: -7px;
        border-radius: 999px;
        pointer-events: none;
        background:
          radial-gradient(60% 60% at 50% 50%, rgba(255,255,255,0.0) 55%, rgba(255,255,255,0.22) 75%, rgba(255,255,255,0.0) 100%),
          conic-gradient(
            from 210deg,
            color-mix(in oklab, var(--accent) 70%, white 30%),
            rgba(255,255,255,0.0) 35%,
            color-mix(in oklab, var(--accent) 45%, white 55%),
            rgba(255,255,255,0.0) 75%,
            color-mix(in oklab, var(--accent) 60%, white 40%)
          );
        opacity: 0.75;
        filter: blur(0.2px);
      }

      .container {
        position: relative;
        pointer-events: none;
      }
    </style>
    <div class="wrap">
      <div class="container">
        <div class="ring"></div>
        <button class="ball" type="button" aria-label="Prompt（拖拽移动）">生成</button>
      </div>
    </div>
  `;

  const ball = root.querySelector(".ball");
  let dragging = false;
  let moved = false;
  let suppressClick = false;
  let startY = 0;
  let startTop = 0;
  let raf = 0;

  function setTop(nextTop) {
    const clamped = clamp(nextTop, 12, window.innerHeight - 66);
    host.style.top = `${Math.round(clamped)}px`;
  }

  function topToRatio() {
    const top = Number.parseFloat(host.style.top || "0");
    if (!Number.isFinite(top) || window.innerHeight <= 0) return BALL_DEFAULT_Y;
    return clamp(top / window.innerHeight, 0, 1);
  }

  ball.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 && event.pointerType !== "touch") return;
    dragging = true;
    moved = false;
    startY = event.clientY;
    startTop = host.getBoundingClientRect().top;
    ball.setPointerCapture(event.pointerId);
  });

  ball.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const dy = event.clientY - startY;
    if (!moved && Math.abs(dy) > 4) moved = true;

    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => setTop(startTop + dy));
  });

  ball.addEventListener("pointerup", (event) => {
    if (!dragging) return;
    dragging = false;
    suppressClick = moved;
    try {
      ball.releasePointerCapture(event.pointerId);
    } catch {}

    if (moved) {
      ext.storage.sync.set({ ballY: topToRatio() });
    }
  });

  ball.addEventListener("pointercancel", () => {
    dragging = false;
  });

  ball.addEventListener("click", () => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (panelState.open) {
      closePromptPanel();
      return;
    }
    void openPromptPanel(latestConfig);
  });

  window.addEventListener(
    "resize",
    () => {
      ext.storage.sync.get({ ballY: BALL_DEFAULT_Y }, ({ ballY: nextBallY }) => {
        const nextTop = clamp(
          window.innerHeight * (typeof nextBallY === "number" ? nextBallY : BALL_DEFAULT_Y),
          12,
          window.innerHeight - 66
        );
        host.style.top = `${Math.round(nextTop)}px`;
      });
    },
    { passive: true }
  );
}

function applyConfig(config) {
  latestConfig = config;
  if (config?.enabled) {
    // ensureStyle(config); // disabled for now
    renderBall(config);
  } else {
    // removeStyle(); // disabled for now
    removeBall();
    closePromptPanel();
    removePanel();
  }
}

ext.storage.sync.get(
  {
    enabled: true,
    highlightColor: "#ffd54f",
    outlineWidth: 2,
    ballY: BALL_DEFAULT_Y,
    activeTemplateId: "video_30s",
    promptTemplates: DEFAULT_PROMPT_TEMPLATES
  },
  applyConfig
);

ext.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "sync") return;
  const next = {};
  for (const [key, change] of Object.entries(changes)) next[key] = change.newValue;
  ext.storage.sync.get(
    {
      enabled: true,
      highlightColor: "#ffd54f",
      outlineWidth: 2,
      ballY: BALL_DEFAULT_Y,
      activeTemplateId: "video_30s",
      promptTemplates: DEFAULT_PROMPT_TEMPLATES
    },
    (config) => applyConfig({ ...config, ...next })
  );
});
