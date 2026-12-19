    // ---- ext-apps transport (Antigravity / ZCode MCP Apps bridge) ----
    let subscribed = false;
    function pollSyncNow() {
      if (!boundWorkspace) {
        postRpc("tools/call", { name: "poll_sync", arguments: { since: openedAt } });
      } else {
        postRpc("tools/call", { name: "poll_sync", arguments: { workspace: boundWorkspace, signature: lastSignature } });
      }
    }
    function startPolling() {
      if (pollTimer) return;
      pollTimer = setInterval(pollSyncNow, 2000);
    }
    function startRealtime() {
      postRpc("resources/subscribe", { uri: "ui://formma/kanban.html" });
      if (!pollTimer) pollTimer = setInterval(pollSyncNow, 15000);
      setTimeout(() => {
        if (!subscribed && pollTimer) { clearInterval(pollTimer); pollTimer = setInterval(pollSyncNow, 2000); }
      }, 4000);
    }
    function postRpc(method, params = {}) {
      const id = reqId++;
      window.parent.postMessage({ jsonrpc: "2.0", id, method, params }, "*");
      return id;
    }
    function postNotification(method, params = {}) {
      window.parent.postMessage({ jsonrpc: "2.0", method, params }, "*");
    }
