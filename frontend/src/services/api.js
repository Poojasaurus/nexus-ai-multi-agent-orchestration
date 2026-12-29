const STORAGE_KEY_API = "nexus_custom_api_base_v1";

function getStoredApiBase() {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramApi = (params.get("backend") || params.get("api") || "").trim().replace(/\/$/, "");
    if (paramApi && /^https?:\/\//i.test(paramApi)) {
      localStorage.setItem(STORAGE_KEY_API, paramApi);
      return paramApi;
    }
    return (localStorage.getItem(STORAGE_KEY_API) || "").trim().replace(/\/$/, "");
  } catch {
    return "";
  }
}

export function getEffectiveApiBase() {
  const envBase = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/$/, "");
  return getStoredApiBase() || envBase;
}

export function setCustomApiBase(url) {
  const cleaned = String(url || "").trim().replace(/\/$/, "");
  if (!cleaned) {
    localStorage.removeItem(STORAGE_KEY_API);
  } else {
    localStorage.setItem(STORAGE_KEY_API, cleaned);
  }
}

function apiUrl(path) {
  const base = getEffectiveApiBase();
  return `${base}${path}`;
}

async function requestJson(path, options = {}) {
  const res = await fetch(apiUrl(path), options);
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      message = data.detail || message;
    } catch {
      // ignore non-json
    }
    throw new Error(message);
  }
  return res.json();
}

export const api = {
  getApiBase: getEffectiveApiBase,
  setApiBase: setCustomApiBase,
  getTaskPdfUrl: (taskId) => apiUrl(`/api/tasks/${encodeURIComponent(taskId)}/pdf`),

  getHealth: () => requestJson("/api/health"),

  createTask: (payload) =>
    requestJson("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  listTasks: ({ search = "", status = "", limit = 50 } = {}) => {
    const params = new URLSearchParams({ search, status, limit: String(limit) });
    return requestJson(`/api/tasks?${params.toString()}`);
  },

  getTaskDetail: (taskId) => requestJson(`/api/tasks/${encodeURIComponent(taskId)}`),

  cancelTask: (taskId) =>
    requestJson(`/api/tasks/${encodeURIComponent(taskId)}/cancel`, { method: "POST" }),

  decideApproval: (taskId, decision) =>
    requestJson(`/api/tasks/${encodeURIComponent(taskId)}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    }),

  clearTasks: () => requestJson("/api/tasks", { method: "DELETE" }),

  getAgentsStatus: () => requestJson("/api/agents/status"),

  listMemories: ({ q = "", category = "", userId = "default_user" } = {}) => {
    const params = new URLSearchParams({ q, user_id: userId });
    if (category) params.set("category", category);
    return requestJson(`/api/memory?${params.toString()}`);
  },

  addMemory: (payload) =>
    requestJson("/api/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  deleteMemory: (memoryId, userId = "default_user") =>
    requestJson(`/api/memory/${encodeURIComponent(memoryId)}?user_id=${encodeURIComponent(userId)}`, {
      method: "DELETE",
    }),

  clearMemories: (userId = "default_user") =>
    requestJson(`/api/memory?user_id=${encodeURIComponent(userId)}`, { method: "DELETE" }),

  getAnalytics: () => requestJson("/api/analytics"),

  getSettings: () => requestJson("/api/settings"),

  updateSettings: (payload) =>
    requestJson("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  subscribeTaskEvents: (taskId, onEvent) => {
    const es = new EventSource(apiUrl(`/api/tasks/${encodeURIComponent(taskId)}/stream`));
    es.onmessage = (evt) => {
      try {
        onEvent(JSON.parse(evt.data));
      } catch {
        // ignore keepalive parse errors
      }
    };
    return () => es.close();
  },
};
