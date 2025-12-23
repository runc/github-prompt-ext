const ext = globalThis.browser ?? globalThis.chrome;

ext.runtime.onInstalled.addListener(() => {
  ext.storage.sync.get(null, (items) => {
    if (items && Object.keys(items).length > 0) return;
    ext.storage.sync.set({
      enabled: true,
      highlightColor: "#ffd54f",
      outlineWidth: 2,
      ballY: 0.4,
      activeTemplateId: "video_30s",
      promptTemplates: {
        video_30s: "",
        video_60s: "",
        dynamic: ""
      }
    });
  });
});
