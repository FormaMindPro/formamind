import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getHostDialect } from "./host-dialect.mjs";

export const HOST_DIALECT = (typeof globalThis !== "undefined" && globalThis.__FORMA_HOST_DIALECT__) || getHostDialect("gemini");
export const PLUGIN_DIR = (typeof globalThis !== "undefined" && globalThis.__FORMA_PLUGIN_DIR__)
  || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const APP_URI = "ui://formma/kanban.html";

export function readPluginVersion() {
  const manifest = HOST_DIALECT.manifestFile || "plugin.json";
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, manifest), "utf8"));
    return pkg?.version ? String(pkg.version) : (HOST_DIALECT.defaultVersion || "0.1.0");
  } catch {
    return HOST_DIALECT.defaultVersion || "0.1.0";
  }
}

export const PLUGIN_VERSION = readPluginVersion();

export const normWs = (p) => String(p || "").replace(/\\/g, "/").replace(/\/+$/, "");

function hostWorkspaceFromEnv() {
  const envKeys = Array.isArray(HOST_DIALECT.workspaceEnv) ? HOST_DIALECT.workspaceEnv : [];
  if (!envKeys.length) return "";
  let fromEnv = "";
  let anyDefined = false;
  for (const key of envKeys) {
    if (process.env[key] !== undefined) anyDefined = true;
    const val = normWs(process.env[key] || "");
    if (val && !fromEnv) fromEnv = val;
  }
  if (anyDefined && !fromEnv) return "";
  if (fromEnv) return fromEnv;
  return normWs(process.cwd());
}

export const HOST_WORKSPACE = hostWorkspaceFromEnv();

export function isValidWorkspace(ws) {
  if (!ws) return false;
  try {
    return fs.existsSync(ws) && fs.existsSync(path.join(ws, ".devtool", "features"));
  } catch {
    return false;
  }
}

const DATA_DIR = (HOST_DIALECT.dataDirEnv && process.env[HOST_DIALECT.dataDirEnv]) || PLUGIN_DIR;
export const CONFIG_PATH = path.join(DATA_DIR, "config.json");

export function readConfig() {
  try {
    const data = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    const raw = data?.workspace ? String(data.workspace).replace(/\\/g, "/") : "";
    const workspace = HOST_DIALECT.validateWorkspace ? (isValidWorkspace(raw) ? raw : "") : raw;
    return {
      workspace,
      updatedAt: Number(data?.updatedAt || 0)
    };
  } catch {
    return { workspace: "", updatedAt: 0 };
  }
}

export function writeConfigWorkspace(workspace) {
  try {
    const body = JSON.stringify({ workspace, updatedAt: Date.now() }, null, 2);
    if (HOST_DIALECT.atomicConfigWrite) {
      const tmp = `${CONFIG_PATH}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmp, body);
      fs.renameSync(tmp, CONFIG_PATH);
    } else {
      fs.writeFileSync(CONFIG_PATH, body);
    }
  } catch {}
}

export const samePath = (a, b) => (process.platform === "win32" ? String(a).toLowerCase() === String(b).toLowerCase() : a === b);

export let activeWorkspace = "";

export function getActiveWorkspace() {
  return activeWorkspace;
}

export function setActiveWorkspace(workspace) {
  activeWorkspace = normWs(workspace);
}

export function uriToPath(uri) {
  if (!uri) return "";
  try {
    if (String(uri).startsWith("file://")) return normWs(fileURLToPath(uri));
  } catch {}
  return normWs(uri);
}
