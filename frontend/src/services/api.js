const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://212.57.115.55:3000";

async function request(path, { method = "GET", body, params } = {}) {
  const url = new URL(`${BASE_URL}${path}`);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") return;
      url.searchParams.set(key, String(value));
    });
  }

  const response = await fetch(url.toString(), {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed: ${response.status}`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export const api = {
  startTask() {
    return request("/api/tasks/start", { method: "POST" });
  },
  pauseTask() {
    return request("/api/tasks/pause", { method: "POST" });
  },
  resumeTask() {
    return request("/api/tasks/resume", { method: "POST" });
  },
  stopTask() {
    return request("/api/tasks/stop", { method: "POST" });
  },
  getTaskStatus() {
    return request("/api/tasks/status");
  },
  getSummaryStats() {
    return request("/api/stats/summary");
  },
  getCmsStats() {
    return request("/api/stats/cms");
  },
  getLangStats() {
    return request("/api/stats/lang");
  },
  getForumStats() {
    return request("/api/stats/forum");
  },
  getHttpStatusStats() {
    return request("/api/stats/http-status");
  },
  getCmsOptions() {
    return request("/api/domains/cms-options");
  },
  getDomains(params) {
    return request("/api/domains", { params });
  },
  exportDomains(params) {
    const url = new URL(`${BASE_URL}/api/domains/export`);
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") return;
      url.searchParams.set(key, String(value));
    });
    return url.toString();
  },
  getLogs(params) {
    return request("/api/logs", { params });
  },
};
