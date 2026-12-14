import { describe, it, expect, vi } from "vitest";
import { ApiClient, ApiError, REFRESH_KEY } from "../services/api.js";

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

const json = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (name) => headers[name] ?? null },
  text: async () => (body === undefined ? "" : JSON.stringify(body)),
  json: async () => body,
});

function makeClient(routes, storageInit = {}) {
  const storage = memoryStorage(storageInit);
  const calls = [];
  const fetchImpl = vi.fn(async (url, init = {}) => {
    const path = url.replace("http://api", "");
    calls.push({ path, init, auth: init.headers?.Authorization || null });
    const handler = routes[`${init.method || "GET"} ${path.split("?")[0]}`];
    if (!handler) throw new Error(`no route ${init.method} ${path}`);
    return handler({ path, init, body: init.body ? JSON.parse(init.body) : undefined });
  });
  const client = new ApiClient({ baseUrl: "http://api", fetchImpl, storage, locks: null, channel: null });
  return { client, storage, calls, fetchImpl };
}

describe("ApiClient auth", () => {
  it("login keeps access in memory and refresh in storage", async () => {
    const { client, storage } = makeClient({
      "POST /users/login/": () => json(200, { access_token: "A1", refresh: "R1", role: "student" }),
    });
    await client.login("u", "p");
    expect(client.accessToken).toBe("A1");
    expect(storage.data[REFRESH_KEY]).toBe("R1");
    expect(Object.values(storage.data)).not.toContain("A1");
  });

  it("removes old keys with tokens and cached lists", () => {
    const { storage } = makeClient({}, { authToken: "x", user: "{}", users_cache: "[]", other: "keep" });
    expect(storage.data).toEqual({ other: "keep" });
  });

  it("refreshes on 401, saves the rotated refresh token and retries once", async () => {
    let usersCalls = 0;
    const { client, storage, calls } = makeClient(
      {
        "GET /users/": ({ init }) => {
          usersCalls += 1;
          return init.headers.Authorization === "Bearer A2" ? json(200, { id: 1 }) : json(401, { detail: "expired" });
        },
        "POST /users/token/refresh/": ({ body }) =>
          body.refresh === "R1" ? json(200, { access: "A2", refresh: "R2" }) : json(401, {}),
      },
      { [REFRESH_KEY]: "R1" },
    );
    client.accessToken = "A1";
    const me = await client.getCurrentUser();
    expect(me).toEqual({ id: 1 });
    expect(usersCalls).toBe(2);
    expect(storage.data[REFRESH_KEY]).toBe("R2");
    expect(calls.filter((c) => c.path === "/users/token/refresh/")).toHaveLength(1);
  });

  it("parallel 401s share ONE refresh request", async () => {
    let refreshCalls = 0;
    const { client } = makeClient(
      {
        "GET /users/users/": ({ init }) => (init.headers.Authorization === "Bearer A2" ? json(200, []) : json(401, {})),
        "GET /university/faculties/": ({ init }) =>
          init.headers.Authorization === "Bearer A2" ? json(200, []) : json(401, {}),
        "GET /practice/practice_days/": ({ init }) =>
          init.headers.Authorization === "Bearer A2" ? json(200, []) : json(401, {}),
        "POST /users/token/refresh/": async () => {
          refreshCalls += 1;
          await new Promise((r) => setTimeout(r, 10));
          return json(200, { access: "A2", refresh: "R2" });
        },
      },
      { [REFRESH_KEY]: "R1" },
    );
    client.accessToken = "A1";
    await Promise.all([client.getUsers(), client.getFaculties(), client.getPracticeDays()]);
    expect(refreshCalls).toBe(1);
  });

  it("tries the newer refresh token once if another tab rotated it", async () => {
    const { client, storage } = makeClient(
      {
        "GET /users/": ({ init }) => (init.headers.Authorization === "Bearer A3" ? json(200, { id: 1 }) : json(401, {})),
        "POST /users/token/refresh/": ({ body }) => {
          if (body.refresh === "R1") {
            storage.data[REFRESH_KEY] = "R2"; // another tab rotated meanwhile
            return json(401, { detail: "Token is blacklisted" });
          }
          return json(200, { access: "A3", refresh: "R3" });
        },
      },
      { [REFRESH_KEY]: "R1" },
    );
    client.accessToken = "A1";
    await expect(client.getCurrentUser()).resolves.toEqual({ id: 1 });
    expect(storage.data[REFRESH_KEY]).toBe("R3");
  });

  it("logs out when the refresh token is dead", async () => {
    const { client, storage } = makeClient(
      {
        "GET /users/": () => json(401, {}),
        "POST /users/token/refresh/": () => json(401, { detail: "Token is invalid or expired" }),
      },
      { [REFRESH_KEY]: "R1" },
    );
    const events = [];
    client.subscribe((e) => events.push(e));
    client.accessToken = "A1";
    await expect(client.getCurrentUser()).rejects.toMatchObject({ status: 401 });
    expect(storage.data[REFRESH_KEY]).toBeUndefined();
    expect(client.accessToken).toBeNull();
    expect(events).toContainEqual({ type: "logout", reason: "expired" });
  });

  it("after a page reload gets an access token before the first request", async () => {
    const { client, calls } = makeClient(
      {
        "POST /users/token/refresh/": () => json(200, { access: "A9", refresh: "R9" }),
        "GET /users/": () => json(200, { id: 5 }),
      },
      { [REFRESH_KEY]: "R1" },
    );
    await client.getCurrentUser();
    expect(calls.map((c) => c.path)).toEqual(["/users/token/refresh/", "/users/"]);
    expect(calls[1].auth).toBe("Bearer A9");
  });

  it("logout sends the refresh token and clears everything", async () => {
    const { client, storage, calls } = makeClient(
      { "POST /users/logout/": () => json(205) },
      { [REFRESH_KEY]: "R1" },
    );
    client.accessToken = "A1";
    await client.logout();
    expect(calls[0].path).toBe("/users/logout/");
    expect(JSON.parse(calls[0].init.body)).toEqual({ refresh: "R1" });
    expect(storage.data[REFRESH_KEY]).toBeUndefined();
  });

  it("logout clears tokens even if the server fails", async () => {
    const { client, storage } = makeClient(
      { "POST /users/logout/": () => json(500, {}) },
      { [REFRESH_KEY]: "R1" },
    );
    client.accessToken = "A1";
    await client.logout();
    expect(storage.data[REFRESH_KEY]).toBeUndefined();
  });
});

describe("ApiClient requests", () => {
  it("edits use PATCH", async () => {
    const { client, calls } = makeClient({ "PATCH /users/users/7/": () => json(200, {}) }, { [REFRESH_KEY]: "R" });
    client.accessToken = "A";
    await client.updateUser(7, { first_name: "X" });
    expect(calls[0].init.method).toBe("PATCH");
  });

  it("final report filters become query parameters", async () => {
    const { client, calls } = makeClient(
      { "GET /practice/final_reports/": () => json(200, []) },
      { [REFRESH_KEY]: "R" },
    );
    client.accessToken = "A";
    await client.getFinalReports({ status: "pending", student: 3, empty: "" });
    expect(calls[0].path).toBe("/practice/final_reports/?status=pending&student=3");
  });

  it("verify is public (no Authorization header)", async () => {
    const { client, calls } = makeClient({
      "GET /practice/final_reports/verify/": () => json(200, { valid: true }),
    });
    client.accessToken = "A";
    await client.verifySignature("tok");
    expect(calls[0].auth).toBeNull();
    expect(calls[0].path).toBe("/practice/final_reports/verify/?token=tok");
  });

  it("errors carry status, field errors and Retry-After", async () => {
    const { client } = makeClient({
      "POST /users/login/": () => json(429, { detail: "Too many failed attempts. Try again later." }, { "Retry-After": "120" }),
    });
    const error = await client.login("a", "b").catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(429);
    expect(error.retryAfter).toBe(120);
    expect(error.generalMessages).toEqual(["Too many failed attempts. Try again later."]);
  });

  it("network failure is a status 0 error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const client = new ApiClient({ baseUrl: "http://api", fetchImpl, storage: memoryStorage(), locks: null, channel: null });
    const error = await client.verifySignature("x").catch((e) => e);
    expect(error.isNetworkError).toBe(true);
  });
});

describe("ApiError", () => {
  it("splits field and general messages", () => {
    const error = new ApiError("x", {
      status: 400,
      data: { detail: "D", non_field_errors: ["N"], error: "E", text: ["This field is required."], code: "c" },
    });
    expect(error.generalMessages).toEqual(["D", "N", "E"]);
    expect(error.fieldErrors).toEqual({ text: ["This field is required."] });
  });
});
