import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PLUGIN_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const APP_URI = "ui://formma/kanban.html";
export const CONFIG_PATH = path.join(PLUGIN_DIR, "config.json");

export function readPluginVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, "plugin.json"), "utf8"));
    return pkg?.version ? String(pkg.version) : "0.1.0";
  } catch {
    return "0.1.0";
  }
}

export const PLUGIN_VERSION = readPluginVersion();

export function isValidWorkspace(ws) {
  if (!ws) return false;
  try {
    return fs.existsSync(ws) && fs.existsSync(path.join(ws, ".devtool", "features"));
  } catch {
    return false;
  }
}

export function readConfig() {
  try {
    const data = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    const raw = data?.workspace ? String(data.workspace).replace(/\\/g, "/") : "";
    const workspace = isValidWorkspace(raw) ? raw : "";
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
    const tmp = `${CONFIG_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ workspace, updatedAt: Date.now() }, null, 2));
    fs.renameSync(tmp, CONFIG_PATH);
  } catch {}
}

export const normWs = (p) => String(p || "").replace(/\\/g, "/").replace(/\/+$/, "");
export const samePath = (a, b) => (process.platform === "win32" ? String(a).toLowerCase() === String(b).toLowerCase() : a === b);

export let activeWorkspace = "";

export function getActiveWorkspace() {
  return activeWorkspace;
}

export function setActiveWorkspace(workspace) {
  activeWorkspace = workspace;
}

export function uriToPath(uri) {
  if (!uri || !uri.startsWith("file://")) return "";
  let p = decodeURIComponent(uri.replace(/^file:\/\//, ""));
  if (/^\/[a-zA-Z]:/.test(p)) p = p.slice(1);
  return p;
}

