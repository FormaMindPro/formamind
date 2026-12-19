// Canonical host dialect descriptors for FormaMind dashboard plugins.
// Each adapter picks its dialect id at build time; the generated standalone
// server.mjs pins globalThis.__FORMA_HOST_DIALECT__ to the matching entry.

export const HOST_DIALECTS = Object.freeze({
  gemini: Object.freeze({
    id: "gemini",
    hostInfoName: "Antigravity",
    workspaceEnv: [],
    dataDirEnv: "",
    validateWorkspace: true,
    atomicConfigWrite: true,
    hostOutranksExplicit: false,
    openKanbanHint: "",
    openKanbanDescription: "Open the FormaMind Kanban board in the right side pane",
    openKanbanMeta: {
      ui: { resourceUri: "ui://formma/kanban.html" },
      "com.google.antigravity/ui": {
        entrypoints: [{ type: "aux_pane", title: "FormaMind" }]
      }
    },
    appToolMeta: false,
    resourcesSubscribe: true,
    defaultVersion: "0.3.3-dev",
    manifestFile: "plugin.json",
    uiTransport: "ext-apps",
    cssScope: ""
  }),
  zcode: Object.freeze({
    id: "zcode",
    hostInfoName: "ZCode",
    workspaceEnv: ["ZCODE_WORKSPACE_ROOT", "ZCODE_PROJECT_DIR"],
    dataDirEnv: "ZCODE_PLUGIN_DATA",
    validateWorkspace: false,
    atomicConfigWrite: true,
    hostOutranksExplicit: true,
    openKanbanHint: "",
    openKanbanDescription: "Open the FormaMind Kanban board in the right side pane",
    openKanbanMeta: {
      ui: { resourceUri: "ui://formma/kanban.html", surface: "kanban", visibility: ["model", "app"] }
    },
    appToolMeta: true,
    resourcesSubscribe: true,
    defaultVersion: "0.2.7-dev",
    manifestFile: ".zcode-plugin/plugin.json",
    uiTransport: "ext-apps",
    cssScope: ""
  }),
  dsh: Object.freeze({
    id: "dsh",
    hostInfoName: "DSH",
    workspaceEnv: ["FORMA_WORKSPACE_ROOT"],
    dataDirEnv: "",
    validateWorkspace: false,
    atomicConfigWrite: true,
    hostOutranksExplicit: true,
    openKanbanHint: "The FormaMind panel does not auto-open in this host. Open the FormaMind tab in the DSH sidebar to view it.",
    openKanbanDescription: "Return the FormaMind Kanban board data and a hint to open the FormaMind tab in the DSH sidebar (the panel does not auto-open in this host)",
    openKanbanMeta: null,
    appToolMeta: false,
    resourcesSubscribe: true,
    defaultVersion: "0.2.0",
    manifestFile: "package.json",
    uiTransport: "dsh-http",
    cssScope: ".formamind-app"
  })
});

export function getHostDialect(id) {
  const key = String(id || (typeof globalThis !== "undefined" && globalThis.__FORMA_HOST_DIALECT__?.id) || "gemini");
  return HOST_DIALECTS[key] || HOST_DIALECTS.gemini;
}
