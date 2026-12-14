import { API_BASE_URL } from "../config.js";

// Refresh token: localStorage (shared by all tabs). Access token: memory only.
export const REFRESH_KEY = "ek_refresh_token";
// Keys written by older versions of the frontend. They hold tokens, profiles with
// file links or cached lists, so they are removed on start.
const LEGACY_KEYS = [
  "authToken",
  "user",
  "users_cache",
  "faculties_cache",
  "departments_cache",
  "directions_cache",
  "groups_cache",
  "practices_cache",
  "reports_cache",
];
const LOCK_NAME = "ek-token-refresh";
const CHANNEL_NAME = "ek-auth";

export class ApiError extends Error {
  constructor(message, { status = 0, data = null, retryAfter = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.retryAfter = retryAfter;
  }

  get isNetworkError() {
    return this.status === 0;
  }

  // {field: ["message", ...]} without "detail" and "non_field_errors"
  get fieldErrors() {
    const data = this.data;
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    const result = {};
    for (const [key, value] of Object.entries(data)) {
      if (["detail", "non_field_errors", "error", "code", "messages", "valid"].includes(key)) continue;
      const list = flattenMessages(value);
      if (list.length) result[key] = list;
    }
    return result;
  }

  // Messages that do not belong to one field.
  get generalMessages() {
    const data = this.data;
    if (Array.isArray(data) || typeof data === "string") return flattenMessages(data);
    if (!data || typeof data !== "object") return [];
    return [
      ...flattenMessages(data.detail),
      ...flattenMessages(data.non_field_errors),
      ...flattenMessages(data.error),
    ];
  }
}

export function flattenMessages(value) {
  if (value === null || value === undefined) return [];
  if (typeof value === "string") return value.trim() ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(flattenMessages);
  if (typeof value === "object") return Object.values(value).flatMap(flattenMessages);
  return [String(value)];
}

function firstMessage(data, status) {
  const error = new ApiError("", { data });
  const general = error.generalMessages;
  if (general.length) return general[0];
  const fields = Object.values(error.fieldErrors);
  if (fields.length) return fields[0][0];
  return `HTTP ${status}`;
}

function parseRetryAfter(value) {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds;
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, Math.round((date - Date.now()) / 1000));
}

function buildQuery(params) {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.append(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

function safeStorage(storage) {
  return {
    get(key) {
      try {
        return storage?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        storage?.setItem(key, value);
      } catch {
        /* storage is full or blocked */
      }
    },
    remove(key) {
      try {
        storage?.removeItem(key);
      } catch {
        /* ignore */
      }
    },
  };
}

export class ApiClient {
  constructor({
    baseUrl = API_BASE_URL,
    fetchImpl,
    storage = typeof window !== "undefined" ? window.localStorage : null,
    locks = typeof navigator !== "undefined" ? navigator.locks : undefined,
    channel,
  } = {}) {
    this.baseUrl = baseUrl;
    this.fetchImpl = fetchImpl || ((...args) => globalThis.fetch(...args));
    this.storage = safeStorage(storage);
    this.locks = locks;
    this.accessToken = null;
    this.refreshPromise = null;
    this.listeners = new Set();

    LEGACY_KEYS.forEach((key) => this.storage.remove(key));

    this.channel =
      channel !== undefined
        ? channel
        : typeof BroadcastChannel !== "undefined"
          ? new BroadcastChannel(CHANNEL_NAME)
          : null;
    if (this.channel) {
      this.channel.onmessage = (event) => {
        const message = event?.data || {};
        if (message.type === "tokens" && message.access) {
          this.accessToken = message.access;
        } else if (message.type === "logout") {
          this.accessToken = null;
          this.emit({ type: "logout", reason: "other-tab" });
        }
      };
    }

    if (typeof window !== "undefined" && storage === window.localStorage) {
      window.addEventListener("storage", (event) => {
        if (event.key === REFRESH_KEY && !event.newValue) {
          this.accessToken = null;
          this.emit({ type: "logout", reason: "other-tab" });
        }
      });
    }
  }

  // ---------------------------------------------------------------- events
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event) {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        /* a listener must not break the client */
      }
    });
  }

  // ---------------------------------------------------------------- tokens
  getRefreshToken() {
    return this.storage.get(REFRESH_KEY);
  }

  hasSession() {
    return Boolean(this.getRefreshToken());
  }

  setTokens({ access, refresh }) {
    if (access) this.accessToken = access;
    if (refresh) this.storage.set(REFRESH_KEY, refresh);
    this.channel?.postMessage({ type: "tokens", access: this.accessToken });
  }

  clearTokens({ broadcast = true } = {}) {
    this.accessToken = null;
    this.storage.remove(REFRESH_KEY);
    if (broadcast) this.channel?.postMessage({ type: "logout" });
  }

  withLock(fn) {
    if (this.locks?.request) return this.locks.request(LOCK_NAME, fn);
    return fn();
  }

  // One refresh at a time in this tab (shared promise) and in all tabs (Web Locks).
  refresh(failedAccessToken = null) {
    if (!this.refreshPromise) {
      this.refreshPromise = Promise.resolve()
        .then(() => this.withLock(() => this.doRefresh(failedAccessToken)))
        .finally(() => {
          this.refreshPromise = null;
        });
    }
    return this.refreshPromise;
  }

  async doRefresh(failedAccessToken) {
    // Another tab already refreshed and shared its new access token.
    if (this.accessToken && this.accessToken !== failedAccessToken) {
      return this.accessToken;
    }

    let refreshToken = this.getRefreshToken();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (!refreshToken) break;
      let response;
      try {
        response = await this.fetchImpl(`${this.baseUrl}/users/token/refresh/`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ refresh: refreshToken }),
          credentials: "omit",
        });
      } catch {
        throw new ApiError("Network error", { status: 0 });
      }

      if (response.ok) {
        const data = await response.json().catch(() => ({}));
        if (!data.access) break;
        this.setTokens({ access: data.access, refresh: data.refresh });
        return data.access;
      }

      if (response.status === 401 || response.status === 400) {
        // The token may have been rotated by another tab a moment ago: try the new one once.
        const latest = this.getRefreshToken();
        if (latest && latest !== refreshToken) {
          refreshToken = latest;
          continue;
        }
        break;
      }

      const data = await response.json().catch(() => null);
      throw new ApiError(firstMessage(data, response.status), {
        status: response.status,
        data,
        retryAfter: parseRetryAfter(response.headers?.get?.("Retry-After")),
      });
    }

    this.clearTokens();
    this.emit({ type: "logout", reason: "expired" });
    throw new ApiError("Session expired", { status: 401 });
  }

  // ---------------------------------------------------------------- requests
  async request(path, { method = "GET", body, query, signal, auth = true, retry = true } = {}) {
    const url = `${this.baseUrl}${path}${buildQuery(query)}`;
    const headers = { Accept: "application/json" };
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";

    if (auth && !this.accessToken && this.hasSession()) {
      await this.refresh(null);
    }
    const usedToken = auth ? this.accessToken : null;
    if (usedToken) headers.Authorization = `Bearer ${usedToken}`;

    let response;
    try {
      response = await this.fetchImpl(url, {
        method,
        headers,
        body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        signal,
        credentials: "omit",
      });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new ApiError("Network error", { status: 0 });
    }

    if (response.status === 401 && auth && retry && this.hasSession()) {
      await this.refresh(usedToken);
      return this.request(path, { method, body, query, signal, auth, retry: false });
    }

    return this.handleResponse(response);
  }

  async handleResponse(response) {
    if (response.status === 204) return null;
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!response.ok) {
      throw new ApiError(firstMessage(data, response.status), {
        status: response.status,
        data,
        retryAfter: parseRetryAfter(response.headers?.get?.("Retry-After")),
      });
    }
    return data;
  }

  // multipart upload with progress (XMLHttpRequest gives upload progress, fetch does not)
  async upload(path, formData, { onProgress, signal, retry = true } = {}) {
    if (!this.accessToken && this.hasSession()) await this.refresh(null);
    const usedToken = this.accessToken;

    const result = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${this.baseUrl}${path}`);
      xhr.setRequestHeader("Accept", "application/json");
      if (usedToken) xhr.setRequestHeader("Authorization", `Bearer ${usedToken}`);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
      };
      xhr.onload = () =>
        resolve({
          status: xhr.status,
          text: xhr.responseText,
          // getAllResponseHeaders() lists only the headers CORS allows (no console error)
          retryAfter:
            (xhr.getAllResponseHeaders() || "")
              .split(/\r?\n/)
              .find((line) => line.toLowerCase().startsWith("retry-after:"))
              ?.split(":")[1]
              ?.trim() || null,
        });
      xhr.onerror = () => reject(new ApiError("Network error", { status: 0 }));
      xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"));
      if (signal) {
        if (signal.aborted) {
          xhr.abort();
          return;
        }
        signal.addEventListener("abort", () => xhr.abort(), { once: true });
      }
      xhr.send(formData);
    });

    if (result.status === 401 && retry && this.hasSession()) {
      await this.refresh(usedToken);
      return this.upload(path, formData, { onProgress, signal, retry: false });
    }

    let data = null;
    try {
      data = result.text ? JSON.parse(result.text) : null;
    } catch {
      data = result.text;
    }
    if (result.status < 200 || result.status >= 300) {
      throw new ApiError(firstMessage(data, result.status), {
        status: result.status,
        data,
        retryAfter: parseRetryAfter(result.retryAfter),
      });
    }
    return data;
  }

  // File links from the API are already absolute and signed. Relative paths are joined to the API.
  getImageUrl(path) {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    return `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  }

  // ---------------------------------------------------------------- auth
  async login(username, password) {
    this.clearTokens({ broadcast: false });
    const data = await this.request("/users/login/", {
      method: "POST",
      body: { username, password },
      auth: false,
    });
    const access = data?.access_token || data?.access;
    if (!access || !data?.refresh) {
      throw new ApiError("The server did not return tokens.", { status: 500, data });
    }
    this.setTokens({ access, refresh: data.refresh });
    return data;
  }

  async logout() {
    const refresh = this.getRefreshToken();
    try {
      if (refresh && this.accessToken) {
        await this.request("/users/logout/", { method: "POST", body: { refresh }, retry: false });
      }
    } catch {
      /* the tokens are cleared below anyway */
    } finally {
      this.clearTokens();
    }
    return { success: true };
  }

  getCurrentUser(options) {
    return this.request("/users/", options);
  }

  // ---------------------------------------------------------------- users
  getUsers(options) {
    return this.request("/users/users/", options);
  }

  getUserById(id, options) {
    return this.request(`/users/users/${id}/`, options);
  }

  createUser(data) {
    return this.request("/users/users/", { method: "POST", body: data });
  }

  updateUser(id, data) {
    return this.request(`/users/users/${id}/`, { method: "PATCH", body: data });
  }

  deleteUser(id) {
    return this.request(`/users/users/${id}/`, { method: "DELETE" });
  }

  // ---------------------------------------------------------------- university
  // Without ?limit= the API answers with a plain array of all rows (used everywhere here).
  getFaculties(options) {
    return this.request("/university/faculties/", options);
  }
  getFaculty(id, options) {
    return this.request(`/university/faculties/${id}/`, options);
  }
  createFaculty(data) {
    return this.request("/university/faculties/", { method: "POST", body: data });
  }
  updateFaculty(id, data) {
    return this.request(`/university/faculties/${id}/`, { method: "PATCH", body: data });
  }
  deleteFaculty(id) {
    return this.request(`/university/faculties/${id}/`, { method: "DELETE" });
  }

  getDepartments(options) {
    return this.request("/university/departments/", options);
  }
  getDepartment(id, options) {
    return this.request(`/university/departments/${id}/`, options);
  }
  createDepartment(data) {
    return this.request("/university/departments/", { method: "POST", body: data });
  }
  updateDepartment(id, data) {
    return this.request(`/university/departments/${id}/`, { method: "PATCH", body: data });
  }
  deleteDepartment(id) {
    return this.request(`/university/departments/${id}/`, { method: "DELETE" });
  }

  getDirections(options) {
    return this.request("/university/directions/", options);
  }
  getDirection(id, options) {
    return this.request(`/university/directions/${id}/`, options);
  }
  createDirection(data) {
    return this.request("/university/directions/", { method: "POST", body: data });
  }
  updateDirection(id, data) {
    return this.request(`/university/directions/${id}/`, { method: "PATCH", body: data });
  }
  deleteDirection(id) {
    return this.request(`/university/directions/${id}/`, { method: "DELETE" });
  }

  getGroups(options) {
    return this.request("/university/groups/", options);
  }
  getGroup(id, options) {
    return this.request(`/university/groups/${id}/`, options);
  }
  createGroup(data) {
    return this.request("/university/groups/", { method: "POST", body: data });
  }
  updateGroup(id, data) {
    return this.request(`/university/groups/${id}/`, { method: "PATCH", body: data });
  }
  deleteGroup(id) {
    return this.request(`/university/groups/${id}/`, { method: "DELETE" });
  }

  // ---------------------------------------------------------------- practice days
  getPracticeDays(options) {
    return this.request("/practice/practice_days/", options);
  }
  getPracticeDay(id, options) {
    return this.request(`/practice/practice_days/${id}/`, options);
  }
  createPracticeDay(data) {
    return this.request("/practice/practice_days/", { method: "POST", body: data });
  }
  updatePracticeDay(id, data) {
    return this.request(`/practice/practice_days/${id}/`, { method: "PATCH", body: data });
  }
  deletePracticeDay(id) {
    return this.request(`/practice/practice_days/${id}/`, { method: "DELETE" });
  }

  // ---------------------------------------------------------------- daily reports
  // Own reports (student) or all (admin, rector, vice rector). Empty for other roles.
  getMyReports(options) {
    return this.request("/practice/reports/", options);
  }
  getMyReport(id, options) {
    return this.request(`/practice/reports/${id}/`, options);
  }
  // A report cannot be edited or deleted after it is sent.
  createReport(formData, { onProgress, signal } = {}) {
    return this.upload("/practice/reports/", formData, { onProgress, signal });
  }

  // ---------------------------------------------------------------- final reports
  getFinalReports(filters, options = {}) {
    return this.request("/practice/final_reports/", { ...options, query: filters });
  }
  getFinalReport(id, options) {
    return this.request(`/practice/final_reports/${id}/`, options);
  }
  createFinalReport(data) {
    return this.request("/practice/final_reports/", { method: "POST", body: data });
  }
  regenerateFinalReport(id, data = {}) {
    return this.request(`/practice/final_reports/${id}/regenerate/`, { method: "POST", body: data });
  }
  signFinalReport(id, password) {
    return this.request(`/practice/final_reports/${id}/sign/`, { method: "POST", body: { password } });
  }
  approveFinalReport(id, password, comment = "") {
    return this.request(`/practice/final_reports/${id}/approve/`, {
      method: "POST",
      body: { password, comment },
    });
  }
  rejectFinalReport(id, comment) {
    return this.request(`/practice/final_reports/${id}/reject/`, { method: "POST", body: { comment } });
  }

  // ---------------------------------------------------------------- dashboard
  // Read only. The server limits the numbers by role. params: {date_from, date_to} (both optional).
  getDashboard(params, options = {}) {
    return this.request("/practice/dashboard/", { ...options, query: params });
  }

  // Public QR check (no auth). 400/404 answers also carry {"valid": false}.
  async verifySignature(token, options = {}) {
    try {
      return await this.request("/practice/final_reports/verify/", {
        ...options,
        query: { token },
        auth: false,
      });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 400 || error.status === 404) && error.data) {
        return { valid: false, ...error.data, notFound: error.status === 404 };
      }
      throw error;
    }
  }
}

const api = new ApiClient();
export default api;
