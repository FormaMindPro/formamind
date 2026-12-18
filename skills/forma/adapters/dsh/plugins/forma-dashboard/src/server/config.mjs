import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PLUGIN_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const APP_URI = "ui://formma/kanban.html";

// DeepSeek Harness host workspace: the directory of the session that launched
// this server. The host registration sets cwd to the project root and exposes
// FORMA_WORKSPACE_ROOT; both name the project this panel belongs to, so the
// server never needs the session to "announce" itself first.
// Precedence: explicit env (set by host manifest) > cwd. There is no fallback
// to a shared stale config.
const normWsEarly = (p) => String(p || "").replace(/\\/g, "/").replace(/\/+$/, "");
function hostWorkspaceFromEnv() {
  const fromEnv = normWsEarly(process.env.FORMA_WORKSPACE_ROOT || "");
  const explicitEmpty = process.env.FORMA_WORKSPACE_ROOT !== undefined && !fromEnv;
  if (explicitEmpty) return ""; // tests/host explicitly cleared the workspace
  if (fromEnv) return fromEnv;
  return normWsEarly(process.cwd());
}

export const HOST_WORKSPACE = hostWorkspaceFromEnv();

// Plugin-owned writable data dir: FORMA_PLUGIN_DATA when the host sets it,
// otherwise the ".data" folder under the package root (server.mjs directory).
// config.json lives there (per-installation), never in the plugin install cache.
const DATA_DIR = process.env.FORMA_PLUGIN_DATA || path.join(PLUGIN_DIR, ".data");
export const CONFIG_PATH = path.join(DATA_DIR, "config.json");

export function readConfig() {
  try {
    const data = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    return {
      workspace: data?.workspace ? String(data.workspace).replace(/\\/g, "/") : "",
      updatedAt: Number(data?.updatedAt || 0)
    };
  } catch {
    return { workspace: "", updatedAt: 0 };
  }
}

export function writeConfigWorkspace(workspace) {
  try {
    fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
    fs.writeFileSync(CONFIG_PATH, JSON.stringify({ workspace, updatedAt: Date.now() }, null, 2));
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

